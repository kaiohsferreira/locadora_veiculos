using AutoVia.Communication.Regras;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using System.Collections.Generic;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Apoios comuns dos servicos de compras da plataforma (alugueis e vendas): monta a pagina com o periodo que valeu e o aviso
    /// de corte, rotula a locadora do registro, descreve os filtros aplicados e registra o 404 com o id pedido. Sem acesso a
    /// dados: o registro so leva operador, id, filtros fixos e contagens.
    /// </summary>
    public static class PlataformaComprasPagina
    {
        /// <summary>
        /// Monta a pagina com o periodo aplicado (nulo quando a lista nao tem limite de data) e o aviso de corte: o total passa do que
        /// as paginas maximas mostram para o tamanho pedido (paginas maximas vezes o tamanho da pagina).
        /// </summary>
        public static ReturnPlataformaPaginaVO<T> CriarPagina<T>(List<T> itens, int total, int pagina, int tamanhoPagina, PeriodoPlataforma? periodo)
        {
            int limiteDeLinhas = ConstantsValues.PaginasMaximasCompras * tamanhoPagina;

            ReturnPlataformaPaginaVO<T> resposta = new ReturnPlataformaPaginaVO<T>
            {
                Itens = itens,
                Total = total,
                Pagina = pagina,
                TamanhoPagina = tamanhoPagina,
                LimiteAtingido = total > limiteDeLinhas,
                De = periodo?.De,
                Ate = periodo?.Ate,
                DeStr = periodo != null ? StaticMethods.FormateDateToPTBR(periodo.De) : string.Empty,
                AteStr = periodo != null ? StaticMethods.FormateDateToPTBR(periodo.Ate) : string.Empty
            };

            return resposta;
        }

        /// <summary>Registro informativo do 404: operador e o id pedido, sem nenhum outro dado.</summary>
        public static void RegistrarNaoEncontrada(ILogService logService, IContextoEmpresa contextoEmpresa, string mensagem, int id, string origem)
        {
            logService.WriteInfo(string.Format(mensagem, contextoEmpresa.IdFuncionario, id), origem);
        }

        /// <summary>Rotulo da locadora no registro: o id filtrado, ou TODAS quando o filtro nao informa locadora.</summary>
        public static string RotuloLocadora(int? idLocadora)
        {
            if (idLocadora.HasValue)
            {
                return idLocadora.Value.ToString();
            }

            return ConstantsValues.LocadoraTodasNoRegistro;
        }

        /// <summary>Nomes fixos dos filtros aplicados, separados por virgula no registro; NENHUM quando a lista esta vazia.</summary>
        public static string DescreverFiltros(List<string> filtrosAplicados)
        {
            if (filtrosAplicados.Count == 0)
            {
                return ConstantsValues.FiltroRegistroNenhum;
            }

            return string.Join(ConstantsValues.SeparadorFiltrosRegistro, filtrosAplicados);
        }
    }
}
