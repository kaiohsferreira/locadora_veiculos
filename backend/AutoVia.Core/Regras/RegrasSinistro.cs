using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras do sinistro (P9-BE-02, RF-42): a apólice só entra quando a vigência cobre a data da ocorrência e a
    /// locação só entra quando estava em curso nessa data. Sem acesso a banco, para os testes cobrirem as bordas.
    /// </summary>
    public static class RegrasSinistro
    {
        /// <summary>A vigência da apólice cobre a data: início e fim contam (de DataInicio a DataFim, inclusive).</summary>
        public static bool ApoliceCobreData(DateOnly dataInicio, DateOnly dataFim, DateOnly dataOcorrencia)
        {
            return dataOcorrencia >= dataInicio && dataOcorrencia <= dataFim;
        }

        /// <summary>
        /// A locação estava em curso na data: não cancelada, retirada até o dia da ocorrência e, quando já devolvida,
        /// devolução no dia da ocorrência ou depois. Sem devolução efetiva, a locação segue em curso (inclusive atrasada).
        /// </summary>
        public static bool LocacaoEmCursoNaData(StatusLocacao status, DateTime dataRetirada, DateTime? dataDevolucaoEfetiva, DateOnly dataOcorrencia)
        {
            if (status == StatusLocacao.CANCELADA)
            {
                return false;
            }

            if (DateOnly.FromDateTime(dataRetirada) > dataOcorrencia)
            {
                return false;
            }

            return !dataDevolucaoEfetiva.HasValue || DateOnly.FromDateTime(dataDevolucaoEfetiva.Value) >= dataOcorrencia;
        }

        /// <summary>Atalho de LocacaoEmCursoNaData para a entidade.</summary>
        public static bool LocacaoEmCursoNaData(Locacao locacao, DateOnly dataOcorrencia)
        {
            return LocacaoEmCursoNaData(locacao.Status, locacao.DataRetirada, locacao.DataDevolucaoEfetiva, dataOcorrencia);
        }

        /// <summary>Referência do sinistro enviada à seguradora: "SIN-" + id (idempotente: o mesmo id devolve o mesmo protocolo).</summary>
        public static string ReferenciaExterna(int idSinistro)
        {
            return Helpers.ConstantsValues.PrefixoReferenciaSinistro + idSinistro;
        }
    }
}
