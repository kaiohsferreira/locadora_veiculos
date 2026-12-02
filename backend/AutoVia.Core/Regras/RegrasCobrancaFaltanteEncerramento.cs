using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Linq;

namespace AutoVia.Core.Regras;

/// <summary>Reconciliacao pura da intencao antiga de lancar uma extra com a leitura final sob trava (O11).</summary>
public static class RegrasCobrancaFaltanteEncerramento
{
    /// <summary>Decide antes de qualquer mutacao; pagamentos de outra origem ou desativados nao participam.</summary>
    public static ResultadoReconciliacaoCobrancaFaltante Decidir(int idLocacao, bool lancarFaltante,
        decimal total, bool retida, IReadOnlyCollection<Pagamento> pagamentos)
    {
        if (!lancarFaltante || total <= 0m)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(false, false, null, false);
        }

        List<Pagamento> extras = pagamentos.Where(x => x.IdLocacao == idLocacao && x.IdVenda == null
            && x.DisabledAt == null && x.Tipo == TipoPagamento.COBRANCA_EXTRA).ToList();
        List<Pagamento> candidatos = extras.Where(x => x.Valor == total
            && (RegrasDevolucao.AlvoRetencaoEmAberto(x.Status) || x.Status == StatusPagamento.PAGO)).ToList();
        bool abertaIncompativel = extras.Any(x => RegrasDevolucao.AlvoRetencaoEmAberto(x.Status) && x.Valor != total);

        if (candidatos.Count > 1 || abertaIncompativel)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
        }

        if (candidatos.Count == 0)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(false, true, null, false);
        }

        Pagamento unico = candidatos[0];

        if (retida && unico.Status == StatusPagamento.PAGO)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
        }

        return new ResultadoReconciliacaoCobrancaFaltante(false, false, unico.IdPagamento, retida);
    }
}

/// <summary>Plano imutavel; IdExistente identifica a linha a reutilizar, sem criar outra cobranca.</summary>
public sealed record ResultadoReconciliacaoCobrancaFaltante(bool Conflito, bool Criar, int? IdExistente, bool QuitarExistente);
