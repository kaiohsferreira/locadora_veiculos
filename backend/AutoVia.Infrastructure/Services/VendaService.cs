using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Regras da venda de seminovo. Efetivação (P6-BE-03, RF-28): a partir de uma proposta enviada, com o funcionário do
    /// contexto como vendedor; a decisão sai de RegrasVenda, dentro da transação do repositório. Documentação (P6-BE-04,
    /// RF-29): o estágio só avança um passo. Listagem de negociações (com a foto de capa do veículo) e totais dos cartões da
    /// gestão de vendas.
    /// </summary>
    public class VendaService : IVendaService
    {
        private readonly IVendaRepository _vendaRepository;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IRelogio _relogio;
        private readonly IMapper _mapper;
        private readonly ILogService _logService;
        private readonly IFotoCapaVeiculoService _fotoCapaVeiculoService;

        public VendaService(IVendaRepository vendaRepository, IContextoEmpresa contextoEmpresa, IRelogio relogio, IMapper mapper, ILogService logService, IFotoCapaVeiculoService fotoCapaVeiculoService)
        {
            _vendaRepository = vendaRepository;
            _contextoEmpresa = contextoEmpresa;
            _relogio = relogio;
            _mapper = mapper;
            _logService = logService;
            _fotoCapaVeiculoService = fotoCapaVeiculoService;
        }

        public async Task<ReturnVendaVO> EfetivarAsync(VendaVO vendaVO)
        {
            try
            {
                string? notaFiscal = RegrasVenda.NormalizarNotaFiscal(vendaVO.NumeroNotaFiscal);

                EfetivacaoVendaPedido pedido = new EfetivacaoVendaPedido(
                    vendaVO.IdPropostaCompra,
                    vendaVO.FormaPagamento!.Value,
                    notaFiscal,
                    _contextoEmpresa.IdFuncionario,
                    DateOnly.FromDateTime(_relogio.Agora));

                Venda venda = await _vendaRepository.EfetivarAsync(pedido);

                return await GetByIdAsync(venda.IdVenda);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnVendaVO> GetByIdAsync(int idVenda)
        {
            try
            {
                Venda venda = await BuscarVendaAsync(idVenda);
                ReturnVendaVO retorno = _mapper.Map<ReturnVendaVO>(venda);

                if (_contextoEmpresa.VisaoPlataforma && venda.Veiculo != null && venda.Veiculo.Empresa != null)
                {
                    retorno.IdLocadora = venda.Veiculo.IdEmpresa;
                    retorno.NomeLocadora = venda.Veiculo.Empresa.NomeFantasia;
                }

                return retorno;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnVendaVO> AlterarDocumentacaoAsync(int idVenda, DocumentacaoVendaVO documentacaoVO)
        {
            try
            {
                Venda venda = await BuscarVendaAsync(idVenda);
                StatusDocumentacaoVenda atual = venda.StatusDocumentacao;
                StatusDocumentacaoVenda novo = documentacaoVO.StatusDocumentacao!.Value;

                if (!RegrasVenda.DocumentacaoPodeIr(atual, novo))
                {
                    throw new BusinessException(string.Format(ConstantsMessage.ErroVendaDocumentacaoTransicao, atual, novo));
                }

                bool gravou = await _vendaRepository.UpdateDocumentacaoAsync(idVenda, atual, novo);

                if (!gravou)
                {
                    // Outra pessoa mudou o estágio entre a leitura e a gravação: a regra vale contra o estágio de agora.
                    Venda agora = await BuscarVendaAsync(idVenda);
                    throw new BusinessException(string.Format(ConstantsMessage.ErroVendaDocumentacaoTransicao, agora.StatusDocumentacao, novo));
                }

                return await GetByIdAsync(idVenda);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAlterarDocumentacaoVenda, GetType().ToString());
                throw;
            }
        }

        public async Task<PaginaVO<ReturnNegociacaoVO>> GetNegociacoesAsync(FiltroNegociacaoVO filtro)
        {
            try
            {
                int total = await _vendaRepository.CountNegociacoesAsync(filtro.Etapa);
                List<NegociacaoVendaRegistro> registros = await _vendaRepository.FindNegociacoesAsync(filtro.Etapa, filtro.Deslocamento, filtro.TamanhoPagina);
                List<ReturnNegociacaoVO> itens = _mapper.Map<List<ReturnNegociacaoVO>>(registros);

                // A capa vem de uma segunda consulta (um veiculo por item). Falha do armazenamento vira erroFotoCapa no item, sem derrubar a lista.
                List<int> idsVeiculos = registros.Select(registro => registro.IdVeiculo).Distinct().ToList();
                List<Veiculo> veiculos = idsVeiculos.Count == 0
                    ? new List<Veiculo>()
                    : await _vendaRepository.FindVeiculosComCapaAsync(idsVeiculos);
                await _fotoCapaVeiculoService.PreencherAsync(veiculos, itens);

                return new PaginaVO<ReturnNegociacaoVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        public async Task<ReturnResumoNegociacoesVO> GetResumoAsync()
        {
            try
            {
                DateOnly hoje = DateOnly.FromDateTime(_relogio.Agora);
                ResumoNegociacoesRegistro resumo = await _vendaRepository.ResumoAsync(new DateOnly(hoje.Year, hoje.Month, 1));

                return _mapper.Map<ReturnResumoNegociacoesVO>(resumo);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Venda ativa da locadora do contexto; NotFoundException se não existir.</summary>
        private async Task<Venda> BuscarVendaAsync(int idVenda)
        {
            Venda? venda = await _vendaRepository.FindByIdAsync(idVenda);

            if (venda == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroVendaNaoEncontrada);
            }

            return venda;
        }
    }
}
