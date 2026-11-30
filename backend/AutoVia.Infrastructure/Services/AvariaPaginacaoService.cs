using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Utils;
using AutoVia.Communication.ViewObjects.Avarias;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Armazenamento;
using AutoVia.Integrations.Interfaces;
using FluentValidation;
using FluentValidation.Results;
using System.Globalization;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>Leitura paginada, sem alteracao do fluxo legado de registro e recuperacao de fotos.</summary>
    public sealed class AvariaPaginacaoService : IAvariaPaginacaoService
    {
        private readonly IAvariaPaginacaoRepository _avariaRepository;
        private readonly IArmazenamentoGateway _armazenamentoGateway;
        private readonly ILogService _logService;

        public AvariaPaginacaoService(IAvariaPaginacaoRepository avariaRepository, IArmazenamentoGateway armazenamentoGateway, ILogService logService)
        {
            _avariaRepository = avariaRepository;
            _armazenamentoGateway = armazenamentoGateway;
            _logService = logService;
        }

        public async Task<PaginaVO<ReturnAvariaVO>> ListarAsync(int idVistoria, FiltroPaginacaoVO filtro, CancellationToken cancellationToken = default)
        {
            try
            {
                FiltroPaginacaoVOValidator validator = new FiltroPaginacaoVOValidator();
                ValidationResult validacao = await validator.ValidateAsync(filtro, cancellationToken);
                if (!validacao.IsValid) throw new ValidationException(validacao.Errors);
                if (idVistoria <= 0) throw new NotFoundException(ConstantsMessage.ErroAvariaVistoriaNaoEncontrada);
                Vistoria? vistoria = await _avariaRepository.FindVistoriaAtivaAsync(idVistoria, cancellationToken);
                if (vistoria == null) throw new NotFoundException(ConstantsMessage.ErroAvariaVistoriaNaoEncontrada);

                (List<Avaria> avarias, int total) = await _avariaRepository.FindPaginaAtivasByVistoriaAsync(idVistoria, filtro.Deslocamento, filtro.TamanhoPagina, cancellationToken);
                List<ReturnAvariaVO> itens = new List<ReturnAvariaVO>();
                int semArquivoNaEntrada = 0;
                foreach (Avaria avaria in avarias)
                {
                    string chave = string.Format(CultureInfo.InvariantCulture, ConstantsValues.FormatoChaveFotoAvariaPaginacao, idVistoria, avaria.IdAvaria);
                    ArquivoArmazenado? foto = await _armazenamentoGateway.ObterUrlAsync(chave, cancellationToken);
                    ReturnAvariaVO item = new ReturnAvariaVO
                    {
                        IdAvaria = avaria.IdAvaria,
                        IdVistoria = avaria.IdVistoria,
                        Descricao = avaria.Descricao,
                        Gravidade = avaria.Gravidade,
                        ValorEstimado = avaria.ValorEstimado,
                        Angulo = avaria.Angulo,
                        PosX = avaria.PosX,
                        PosY = avaria.PosY,
                        Foto = foto == null ? null : new FotoAvariaVO
                        {
                            Url = foto.Url,
                            ExpiraEm = foto.ExpiraEm.ToUniversalTime().ToString(ConstantsValues.FormatoExpiracaoUrlFoto, CultureInfo.InvariantCulture)
                        }
                    };
                    if (foto == null && vistoria.Tipo == TipoVistoria.ENTRADA)
                    {
                        item.ErroFoto = ConstantsMessage.ErroAvariaFotoSemArquivo;
                        semArquivoNaEntrada++;
                    }
                    itens.Add(item);
                }
                if (semArquivoNaEntrada > 0)
                {
                    string mensagem = string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroAvariaListaFotosSemArquivo, semArquivoNaEntrada);
                    _logService.Write(new InvalidOperationException(mensagem), ConstantsMessage.ErroConsultarAvaria, GetType().ToString());
                }
                return new PaginaVO<ReturnAvariaVO>(itens, total, filtro.Pagina, filtro.TamanhoPagina);
            }
            catch (Exception ex)
            {
                _logService.Write(new Exception(ex.GetType().Name), ConstantsMessage.ErroConsultarAvaria, GetType().ToString());
                throw;
            }
        }
    }
}