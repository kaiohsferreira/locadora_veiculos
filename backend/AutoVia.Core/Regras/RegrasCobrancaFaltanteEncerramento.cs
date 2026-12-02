using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Linq;

namespace AutoVia.Core.Regras;

/// <summary>Reconciliacao pura da cobranca que falta no encerramento (O11), sob trava e com os pagamentos relidos.</summary>
public static class RegrasCobrancaFaltanteEncerramento
{
    /// <summary>
    /// Decide antes de qualquer mutacao. Com a apuracao ligada a um pagamento (idPagamentoApuracao, lido sob trava), so esse pagamento
    /// conta: nao se casa por valor, tipo ou status. Sem ligacao, vale a regra de legado (DecidirSemLigacao), a mesma do servico.
    /// Valor relido diferente do total, pagamento inexistente ou fora de aberto/PAGO e conflito.
    /// </summary>
    public static ResultadoReconciliacaoCobrancaFaltante Decidir(int idLocacao, bool lancarFaltante,
        decimal total, bool retida, int? idPagamentoApuracao, IReadOnlyCollection<Pagamento> pagamentos)
    {
        if (!lancarFaltante || total <= 0m)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(false, false, null, false);
        }

        List<Pagamento> extras = pagamentos.Where(x => x.IdLocacao == idLocacao && x.IdVenda == null
            && x.DisabledAt == null && x.Tipo == TipoPagamento.COBRANCA_EXTRA).ToList();

        if (HaAbertaDeOutroValor(extras, total))
        {
            return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
        }

        if (!idPagamentoApuracao.HasValue)
        {
            return DecidirSemLigacao(total, retida, extras);
        }

        Pagamento? vinculado = extras.FirstOrDefault(x => x.IdPagamento == idPagamentoApuracao.Value);

        if (vinculado == null || vinculado.Valor != total)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
        }

        if (vinculado.Status == StatusPagamento.PAGO)
        {
            return retida
                ? new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false)
                : new ResultadoReconciliacaoCobrancaFaltante(false, false, vinculado.IdPagamento, false);
        }

        if (RegrasDevolucao.AlvoRetencaoEmAberto(vinculado.Status))
        {
            return new ResultadoReconciliacaoCobrancaFaltante(false, false, vinculado.IdPagamento, retida);
        }

        return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
    }

    /// <summary>Regra unica "cobranca extra em aberto de outro valor": recusa 409 no servico e na reconciliacao. Recebe so as cobrancas da locacao.</summary>
    public static bool HaAbertaDeOutroValor(IEnumerable<Pagamento> pagamentosDaLocacao, decimal total)
    {
        bool haOutra = pagamentosDaLocacao.Any(x => x.Tipo == TipoPagamento.COBRANCA_EXTRA
            && RegrasDevolucao.AlvoRetencaoEmAberto(x.Status) && x.Valor != total);

        return haOutra;
    }

    /// <summary>
    /// Cobrancas extras da locacao de valor igual ao total, em aberto ou pagas. Regra unica do ramo SEM ligacao (O-11): o servico e o
    /// repositorio usam esta mesma lista.
    /// </summary>
    public static List<Pagamento> IguaisPorValor(IEnumerable<Pagamento> pagamentosDaLocacao, decimal total)
    {
        List<Pagamento> iguais = pagamentosDaLocacao.Where(x => x.Tipo == TipoPagamento.COBRANCA_EXTRA
            && (RegrasDevolucao.AlvoRetencaoEmAberto(x.Status) || x.Status == StatusPagamento.PAGO)
            && x.Valor == total).ToList();

        return iguais;
    }

    /// <summary>
    /// Regra de legado (O-11) para apuracao SEM ligacao: nenhuma igual, cria; exatamente uma, e a da apuracao (paga com retencao e
    /// conflito; paga sem retencao reaproveita sem alterar; em aberto reaproveita e quita so com retencao); mais de uma, conflito.
    /// </summary>
    public static ResultadoReconciliacaoCobrancaFaltante DecidirSemLigacao(decimal total, bool retida, IEnumerable<Pagamento> pagamentosDaLocacao)
    {
        List<Pagamento> iguais = IguaisPorValor(pagamentosDaLocacao, total);

        if (iguais.Count == 0)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(false, true, null, false);
        }

        if (iguais.Count > 1)
        {
            return new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false);
        }

        Pagamento unico = iguais[0];

        if (unico.Status == StatusPagamento.PAGO)
        {
            return retida
                ? new ResultadoReconciliacaoCobrancaFaltante(true, false, null, false)
                : new ResultadoReconciliacaoCobrancaFaltante(false, false, unico.IdPagamento, false);
        }

        return new ResultadoReconciliacaoCobrancaFaltante(false, false, unico.IdPagamento, retida);
    }
}

/// <summary>Plano imutavel; IdExistente identifica a linha a reutilizar, sem criar outra cobranca.</summary>
public sealed record ResultadoReconciliacaoCobrancaFaltante(bool Conflito, bool Criar, int? IdExistente, bool QuitarExistente);
