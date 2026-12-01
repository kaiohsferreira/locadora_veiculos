using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Armazenamento;
using AutoVia.Integrations.Interfaces;
using AutoVia.Communication.CustomExceptions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Foto da categoria nas respostas de leitura. Excecao a "registrar e relancar" (mesma da capa do veiculo, decisao de 16/11/2026,
    /// estendida a categoria): falha do armazenamento (IntegrationException) registra um registro sem a excecao original e devolve os
    /// itens com foto com erroFotoCategoria; cancelamento e excecao nao prevista sobem (com registro, exceto o cancelamento).
    /// </summary>
    public sealed class FotoCategoriaService : IFotoCategoriaService
    {
        private readonly IArmazenamentoGateway _armazenamentoGateway;
        private readonly ILogService _logService;

        public FotoCategoriaService(IArmazenamentoGateway armazenamentoGateway, ILogService logService)
        {
            _armazenamentoGateway = armazenamentoGateway;
            _logService = logService;
        }

        /// <summary>
        /// Zera os dois campos de cada item; monta a chave de cada categoria com foto; assina em lote (uma chamada) e aplica:
        /// URL assinada, ou erro quando o armazenamento falhou para aquele item.
        /// </summary>
        public async Task PreencherAsync(IReadOnlyCollection<Categoria> categorias, IReadOnlyCollection<ReturnCategoriaVO> itens, CancellationToken cancellationToken = default)
        {
            try
            {
                foreach (ReturnCategoriaVO item in itens)
                {
                    item.FotoCategoria = null;
                    item.ErroFotoCategoria = null;
                }

                Dictionary<int, string> chavesPorCategoria = MontarChavesPorCategoria(categorias);
                if (chavesPorCategoria.Count == 0)
                {
                    return;
                }

                List<string> chaves = chavesPorCategoria.Values.Distinct(StringComparer.Ordinal).ToList();
                Dictionary<string, FotoCategoriaVO> assinadas = await AssinarAsync(chaves, cancellationToken);

                foreach (ReturnCategoriaVO item in itens)
                {
                    if (!chavesPorCategoria.TryGetValue(item.IdCategoria, out string? chave))
                    {
                        continue;
                    }

                    if (assinadas.TryGetValue(chave, out FotoCategoriaVO? foto))
                    {
                        item.FotoCategoria = foto;
                    }
                    else
                    {
                        item.ErroFotoCategoria = ConstantsMessage.ErroFotoCapaIndisponivel;
                    }
                }
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroMontarFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>Uma chave por categoria com foto (a chave da categoria desativada tambem entra: a lista da plataforma mostra as desativadas).</summary>
        private static Dictionary<int, string> MontarChavesPorCategoria(IReadOnlyCollection<Categoria> categorias)
        {
            Dictionary<int, string> chaves = new Dictionary<int, string>();

            foreach (Categoria categoria in categorias)
            {
                if (!string.IsNullOrWhiteSpace(categoria.ChaveFoto))
                {
                    chaves[categoria.IdCategoria] = categoria.ChaveFoto;
                }
            }

            return chaves;
        }

        /// <summary>
        /// Uma assinatura em lote. Falha do armazenamento (IntegrationException) registra uma vez e devolve vazio: todos os itens com
        /// foto levam o erro. Chave ausente no lote registra uma vez e so aquela categoria fica sem foto assinada.
        /// </summary>
        private async Task<Dictionary<string, FotoCategoriaVO>> AssinarAsync(List<string> chaves, CancellationToken cancellationToken)
        {
            Dictionary<string, FotoCategoriaVO> fotos = new Dictionary<string, FotoCategoriaVO>(StringComparer.Ordinal);

            IReadOnlyDictionary<string, ArquivoArmazenado> assinadas;
            try
            {
                assinadas = await _armazenamentoGateway.AssinarUrlsAsync(chaves, cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (IntegrationException ex)
            {
                _logService.Write(new Exception(ex.GetType().Name), ConstantsMessage.ErroMontarFotoCategoria, GetType().ToString());
                return fotos;
            }

            bool chaveAusente = false;
            foreach (string chave in chaves)
            {
                if (assinadas.TryGetValue(chave, out ArquivoArmazenado? arquivo) && arquivo != null)
                {
                    fotos[chave] = MontarFoto(arquivo);
                }
                else
                {
                    chaveAusente = true;
                }
            }

            if (chaveAusente)
            {
                _logService.Write(ConstantsMessage.ErroCategoriaFotoSemUrlAssinada, ConstantsMessage.ErroMontarFotoCategoria, GetType().ToString());
            }

            return fotos;
        }

        private static FotoCategoriaVO MontarFoto(ArquivoArmazenado arquivo)
        {
            FotoCategoriaVO foto = new FotoCategoriaVO
            {
                Url = arquivo.Url,
                ExpiraEm = RegrasVeiculoFoto.FormatarExpiraEm(arquivo.ExpiraEm)
            };

            return foto;
        }
    }
}
