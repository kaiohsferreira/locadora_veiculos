using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using System.Globalization;
using System.Text.RegularExpressions;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras da baixa automatica por aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1). Sem banco,
    /// sem log, sem relogio e sem tipo da integracao: o Core nao enxerga AutoVia.Integrations, entao quem chama traduz o status
    /// do provedor para ProvedorAprovou. A ordem dos casos de Decidir e a do acerto A4 do contrato (pagamento-webhook v1).
    /// </summary>
    public static class RegrasBaixaAutomaticaPix
    {
        /// <summary>
        /// Classifica a referencia do provedor. CAUCAO-RES-n: CAUCAO, sem id. PAG-{id} com ate 9 digitos e, opcionalmente, um
        /// dos sufixos: validade de 14 digitos (-yyyyMMddHHmmss) ou -C{identificador} (PIX recuperado, C2): PIX_NOSSO, com o id
        /// extraido. Qualquer outra coisa, inclusive vazia, nula, acima de 64 caracteres ou com quebra de linha no fim: OUTRA,
        /// com id zero.
        /// </summary>
        public static ReferenciaDoAviso ClassificarReferencia(string? referencia, out int idPagamento)
        {
            idPagamento = 0;

            if (string.IsNullOrEmpty(referencia))
            {
                return ReferenciaDoAviso.OUTRA;
            }

            if (referencia.StartsWith(ConstantsValues.CaucaoPrefixoReferencia, StringComparison.Ordinal))
            {
                return ReferenciaDoAviso.CAUCAO;
            }

            if (referencia.Length > ConstantsValues.TamanhoMaximoReferenciaPix)
            {
                return ReferenciaDoAviso.OUTRA;
            }

            Match casamento = Regex.Match(referencia, ConstantsValues.PadraoReferenciaPixNosso);

            if (!casamento.Success)
            {
                return ReferenciaDoAviso.OUTRA;
            }

            idPagamento = int.Parse(casamento.Groups[1].Value, CultureInfo.InvariantCulture);

            return ReferenciaDoAviso.PIX_NOSSO;
        }

        /// <summary>
        /// Decide o que o aviso faz com a cobranca, na ordem do contrato (acerto A4). A primeira condicao que vale responde:
        /// 1) cobranca ausente ou desativada: NAO_E_NOSSO (a origem ativa e garantida pelo EXISTS do SQL da trava, A5);
        /// 2) tipo CAUCAO: CAUCAO; 3) provedor nao aprovou (inclui OUTRO): ESTADO_DO_PROVEDOR;
        /// 4) id_transacao gravado diferente do aviso (ordinal, nulo tambem diverge): IDENTIFICADOR_DIVERGENTE;
        /// 5) referencia que nao e PAG-{id} desta cobranca: NAO_E_NOSSO; 6) valor diferente (decimal): VALOR_DIVERGENTE;
        /// 7) PAGO: JA_PAGO (aviso repetido, nada muda); 8) CANCELADO: ESTADO_DA_COBRANCA;
        /// 9) PENDENTE ou ATRASADO, com tudo conferido: BAIXAR. O conjunto que baixa nao muda; muda so a classificacao do log.
        /// </summary>
        public static DecisaoBaixaAviso Decidir(Pagamento? cobranca, AvisoPagamentoPixRegistro aviso)
        {
            if (cobranca == null || cobranca.DisabledAt != null)
            {
                return DecisaoBaixaAviso.NAO_E_NOSSO;
            }

            if (cobranca.Tipo == TipoPagamento.CAUCAO)
            {
                return DecisaoBaixaAviso.CAUCAO;
            }

            if (!aviso.ProvedorAprovou)
            {
                return DecisaoBaixaAviso.ESTADO_DO_PROVEDOR;
            }

            if (!string.Equals(cobranca.IdTransacao, aviso.IdTransacao, StringComparison.Ordinal))
            {
                return DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE;
            }

            ReferenciaDoAviso referencia = ClassificarReferencia(aviso.Referencia, out int idReferencia);

            if (referencia != ReferenciaDoAviso.PIX_NOSSO || idReferencia != cobranca.IdPagamento)
            {
                return DecisaoBaixaAviso.NAO_E_NOSSO;
            }

            if (aviso.Valor != cobranca.Valor)
            {
                return DecisaoBaixaAviso.VALOR_DIVERGENTE;
            }

            if (cobranca.Status == StatusPagamento.PAGO)
            {
                return DecisaoBaixaAviso.JA_PAGO;
            }

            if (cobranca.Status == StatusPagamento.CANCELADO)
            {
                return DecisaoBaixaAviso.ESTADO_DA_COBRANCA;
            }

            if (cobranca.Status != StatusPagamento.PENDENTE && cobranca.Status != StatusPagamento.ATRASADO)
            {
                return DecisaoBaixaAviso.ESTADO_DA_COBRANCA;
            }

            return DecisaoBaixaAviso.BAIXAR;
        }
    }
}
