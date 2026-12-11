using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IVendaRepository em memória, com as regras do VendaRepository real: a efetivação lê o mesmo estado (venda do veículo,
    /// locação em andamento, status da proposta e do veículo, nota fiscal), pergunta a RegrasVenda e grava venda, veículo,
    /// proposta aceita e as outras recusadas. As negociações seguem a mesma regra de etapa. O fake filtra pela locadora do
    /// veículo, como o filtro "Empresa" do banco: sem IdEmpresaDoContexto definido, não enxerga nada (fail-closed).
    /// </summary>
    public class FakeVendaRepository : IVendaRepository
    {
        private readonly List<Venda> _vendas = new List<Venda>();
        private int _proximaVenda = 1;

        public List<PropostaCompra> Propostas { get; } = new List<PropostaCompra>();

        public List<Locacao> Locacoes { get; } = new List<Locacao>();

        public List<Veiculo> Veiculos { get; } = new List<Veiculo>();

        public List<Cliente> Clientes { get; } = new List<Cliente>();

        public List<Funcionario> Funcionarios { get; } = new List<Funcionario>();

        public IReadOnlyList<Venda> Vendas => _vendas;

        /// <summary>Locadora do contexto. Nulo (padrão) não enxerga nada, como o filtro do banco sem contexto; o teste define a locadora.</summary>
        public int? IdEmpresaDoContexto { get; set; }

        /// <summary>Quando true, a próxima efetivação lança o 409 de venda alterada ao mesmo tempo (simula a recusa do banco por conflito de gravação).</summary>
        public bool SimularVendaAoMesmoTempo { get; set; }

        /// <summary>Quantas vezes o serviço chegou ao repositório. Os 403 da venda devem deixar este número em zero.</summary>
        public int ChamadasAoRepositorio { get; private set; }

        /// <summary>
        /// Simula a visão da equipe da plataforma (B3). Quando true, o fake não filtra por locadora (o corte por locadora fica na
        /// prova de SQL, sem simular aqui) e preenche a locadora do veículo nas negociações, como o repositório real faz só na visão.
        /// </summary>
        public bool VisaoDaPlataformaSimulada { get; set; }

        /// <summary>Ids de veículo pedidos para a capa, na ordem das chamadas (o serviço deve pedir só os ids da página, sem repetir).</summary>
        public List<int> IdsDeCapaPedidos { get; } = new List<int>();

        public Venda AdicionarVenda(Venda venda)
        {
            venda.IdVenda = _proximaVenda++;
            _vendas.Add(venda);

            return venda;
        }

        public Task<Venda> EfetivarAsync(EfetivacaoVendaPedido pedido)
        {
            Registrar();
            PropostaCompra? proposta = Propostas.FirstOrDefault(x => x.IdPropostaCompra == pedido.IdPropostaCompra && x.DisabledAt == null && DaLocadora(x.IdVeiculo));

            if (proposta == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
            }

            if (SimularVendaAoMesmoTempo)
            {
                SimularVendaAoMesmoTempo = false;
                throw new BusinessException(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo);
            }

            Veiculo? veiculo = Veiculos.FirstOrDefault(x => x.IdVeiculo == proposta.IdVeiculo && x.DisabledAt == null && DaLocadora(x.IdVeiculo));

            if (veiculo == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroVeiculoNaoEncontrado);
            }

            bool jaVendido = _vendas.Any(x => x.IdVeiculo == veiculo.IdVeiculo && x.DisabledAt == null);
            bool locacaoEmAndamento = Locacoes.Any(x => x.IdVeiculo == veiculo.IdVeiculo && x.DisabledAt == null && RegrasVenda.LocacaoEmAndamento(x.Status));
            bool notaDuplicada = pedido.NumeroNotaFiscal != null && _vendas.Any(x => x.NumeroNotaFiscal == pedido.NumeroNotaFiscal && x.DisabledAt == null);

            string? motivo = RegrasVenda.MotivoRecusaEfetivacao(jaVendido, locacaoEmAndamento, proposta.Status, veiculo.Status, notaDuplicada);

            if (motivo != null)
            {
                throw new BusinessException(motivo);
            }

            Venda venda = AdicionarVenda(new Venda
            {
                IdVeiculo = veiculo.IdVeiculo,
                IdCliente = proposta.IdCliente,
                IdFuncionario = pedido.IdFuncionario,
                DataVenda = pedido.DataVenda,
                ValorVenda = proposta.ValorVenda,
                FormaPagamento = pedido.FormaPagamento,
                NumeroNotaFiscal = pedido.NumeroNotaFiscal,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE
            });

            veiculo.Status = StatusVeiculo.VENDIDO;
            proposta.Status = StatusPropostaCompra.ACEITA;

            foreach (PropostaCompra outra in Propostas.Where(x => x.IdVeiculo == veiculo.IdVeiculo && x != proposta && x.Status == StatusPropostaCompra.ENVIADA))
            {
                outra.Status = StatusPropostaCompra.RECUSADA;
            }

            return Task.FromResult(venda);
        }

        public Task<Venda?> FindByIdAsync(int idVenda)
        {
            Registrar();
            Venda? venda = _vendas.FirstOrDefault(x => x.IdVenda == idVenda && x.DisabledAt == null && DaLocadora(x.IdVeiculo));

            if (venda != null)
            {
                venda.Veiculo = Veiculos.Single(x => x.IdVeiculo == venda.IdVeiculo);
                venda.Cliente = Clientes.Single(x => x.IdCliente == venda.IdCliente);
                venda.Funcionario = Funcionarios.Single(x => x.IdFuncionario == venda.IdFuncionario);
            }

            return Task.FromResult(venda);
        }

        public Task<bool> UpdateDocumentacaoAsync(int idVenda, StatusDocumentacaoVenda esperado, StatusDocumentacaoVenda novo)
        {
            Registrar();
            Venda? venda = _vendas.FirstOrDefault(x => x.IdVenda == idVenda && x.DisabledAt == null && DaLocadora(x.IdVeiculo));

            if (venda == null || venda.StatusDocumentacao != esperado)
            {
                return Task.FromResult(false);
            }

            venda.StatusDocumentacao = novo;

            return Task.FromResult(true);
        }

        public Task<List<NegociacaoVendaRegistro>> FindNegociacoesAsync(EtapaNegociacaoVenda? etapa, int deslocamento, int quantidade)
        {
            Registrar();
            List<NegociacaoVendaRegistro> pagina = Negociacoes(etapa)
                .OrderByDescending(x => x.DataProposta)
                .ThenByDescending(x => x.IdPropostaCompra)
                .Skip(deslocamento)
                .Take(quantidade)
                .ToList();

            return Task.FromResult(pagina);
        }

        public Task<int> CountNegociacoesAsync(EtapaNegociacaoVenda? etapa)
        {
            Registrar();

            return Task.FromResult(Negociacoes(etapa).Count());
        }

        public Task<ResumoNegociacoesRegistro> ResumoAsync(DateOnly inicioDoMes)
        {
            Registrar();
            List<PropostaCompra> abertas = Propostas.Where(x => x.Status == StatusPropostaCompra.ENVIADA && x.DisabledAt == null && DaLocadora(x.IdVeiculo)).ToList();
            int veiculosAVenda = Veiculos.Count(x => x.DisabledAt == null && x.Status == StatusVeiculo.DISPONIVEL && x.ValorVenda != null && DaLocadora(x.IdVeiculo));

            return Task.FromResult(new ResumoNegociacoesRegistro(
                abertas.Count,
                abertas.Sum(x => x.ValorVenda),
                _vendas.Count(x => x.StatusDocumentacao == StatusDocumentacaoVenda.EM_TRANSFERENCIA && x.DisabledAt == null && DaLocadora(x.IdVeiculo)),
                _vendas.Count(x => x.DataVenda >= inicioDoMes && x.DisabledAt == null && DaLocadora(x.IdVeiculo)),
                Negociacoes(null).Count(),
                Negociacoes(EtapaNegociacaoVenda.PROPOSTA_ENVIADA).Count(),
                Negociacoes(EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE).Count(),
                Negociacoes(EtapaNegociacaoVenda.EM_TRANSFERENCIA).Count(),
                Negociacoes(EtapaNegociacaoVenda.CONCLUIDA).Count(),
                veiculosAVenda));
        }

        public Task<List<Veiculo>> FindVeiculosComCapaAsync(IReadOnlyCollection<int> idsVeiculos)
        {
            Registrar();
            IdsDeCapaPedidos.AddRange(idsVeiculos);
            List<Veiculo> veiculos = Veiculos
                .Where(x => idsVeiculos.Contains(x.IdVeiculo) && x.DisabledAt == null && DaLocadora(x.IdVeiculo))
                .ToList();

            return Task.FromResult(veiculos);
        }

        /// <summary>Conta uma chamada ao repositório (o serviço não pode chegar aqui numa recusa de autorização).</summary>
        private void Registrar()
        {
            ChamadasAoRepositorio++;
        }

        /// <summary>Filtro "Empresa" do fake: sem IdEmpresaDoContexto, nada passa; com ele, so o veiculo da locadora do contexto.</summary>
        private bool DaLocadora(int idVeiculo)
        {
            if (VisaoDaPlataformaSimulada)
            {
                return true;
            }

            if (!IdEmpresaDoContexto.HasValue)
            {
                return false;
            }

            Veiculo? veiculo = Veiculos.FirstOrDefault(x => x.IdVeiculo == idVeiculo);

            return veiculo != null && veiculo.IdEmpresa == IdEmpresaDoContexto.Value;
        }

        private IEnumerable<NegociacaoVendaRegistro> Negociacoes(EtapaNegociacaoVenda? etapa)
        {
            foreach (PropostaCompra proposta in Propostas.Where(x => x.DisabledAt == null && (x.Status == StatusPropostaCompra.ENVIADA || x.Status == StatusPropostaCompra.ACEITA) && DaLocadora(x.IdVeiculo)))
            {
                Venda? venda = proposta.Status == StatusPropostaCompra.ACEITA
                    ? _vendas.FirstOrDefault(x => x.IdVeiculo == proposta.IdVeiculo && x.DisabledAt == null)
                    : null;

                if (etapa.HasValue && RegrasVenda.Etapa(venda?.StatusDocumentacao) != etapa.Value)
                {
                    continue;
                }

                Veiculo veiculo = Veiculos.Single(x => x.IdVeiculo == proposta.IdVeiculo);
                Cliente cliente = Clientes.Single(x => x.IdCliente == proposta.IdCliente);
                string? vendedor = venda == null ? null : Funcionarios.Single(x => x.IdFuncionario == venda.IdFuncionario).Nome;
                int? idLocadora = VisaoDaPlataformaSimulada ? veiculo.IdEmpresa : (int?)null;
                string? nomeLocadora = VisaoDaPlataformaSimulada && veiculo.Empresa != null ? veiculo.Empresa.NomeFantasia : null;

                yield return new NegociacaoVendaRegistro(
                    proposta.IdPropostaCompra, proposta.CreatedAt, veiculo.IdVeiculo, veiculo.Placa, veiculo.Marca, veiculo.Modelo,
                    (int)veiculo.AnoFabricacao, (int)veiculo.AnoModelo, veiculo.Cor, cliente.Nome, cliente.Cpf,
                    proposta.ValorVenda, proposta.ValorEntrada, proposta.NumeroParcelas, proposta.ValorParcela,
                    venda?.IdVenda, vendedor, venda?.FormaPagamento, venda?.NumeroNotaFiscal, venda?.StatusDocumentacao, venda?.DataVenda,
                    idLocadora, nomeLocadora);
            }
        }
    }
}
