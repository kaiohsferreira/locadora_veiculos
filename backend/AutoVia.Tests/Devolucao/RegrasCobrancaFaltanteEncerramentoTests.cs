using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using System;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Devolucao;

/// <summary>Regra pura da cobranca que falta: casa pelo identificador da apuracao, nunca por valor, tipo ou status.</summary>
public sealed class RegrasCobrancaFaltanteEncerramentoTests
{
    private const int IdLocacao = 71;
    private const int IdVinculado = 905;
    private const decimal Total = 300m;

    [Theory]
    [InlineData(StatusPagamento.PENDENTE, false)]
    [InlineData(StatusPagamento.ATRASADO, false)]
    [InlineData(StatusPagamento.PENDENTE, true)]
    [InlineData(StatusPagamento.ATRASADO, true)]
    public void VinculadoEmAberto_ReutilizaOIdentificadorECotaSoQuandoRetida(StatusPagamento status, bool retida)
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(903, StatusPagamento.PENDENTE, Total, TipoPagamento.DIARIA), Linha(IdVinculado, status) };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(pagamentos, IdVinculado, retida);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.Equal(IdVinculado, resultado.IdExistente);
        Assert.Equal(retida, resultado.QuitarExistente);
    }

    [Fact]
    public void VinculadoPagoSemRetencao_ReutilizaSemAlterar()
    {
        Pagamento paga = Linha(IdVinculado, StatusPagamento.PAGO);

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(new List<Pagamento> { paga }, IdVinculado, false);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.False(resultado.QuitarExistente);
        Assert.Equal(IdVinculado, resultado.IdExistente);
        Assert.Equal(StatusPagamento.PAGO, paga.Status);
    }

    [Fact]
    public void VinculadoPagoComRetencao_RecusaSemNovaQuitacao()
    {
        ConferirConflito(Decidir(new List<Pagamento> { Linha(IdVinculado, StatusPagamento.PAGO) }, IdVinculado, true));
    }

    [Fact]
    public void VinculadoComValorRelidoDiferente_RecusaSemAgirSobreOValorAntigo()
    {
        ConferirConflito(Decidir(new List<Pagamento> { Linha(IdVinculado, StatusPagamento.PENDENTE, Total - 200m) }, IdVinculado, false));
    }

    [Fact]
    public void VinculadoInexistenteOuCancelado_Recusa()
    {
        ConferirConflito(Decidir(new List<Pagamento>(), IdVinculado, false));
        ConferirConflito(Decidir(new List<Pagamento> { Linha(IdVinculado, StatusPagamento.CANCELADO) }, IdVinculado, false));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void SemVinculo_CriaUmaCobranca(bool retida)
    {
        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(new List<Pagamento>(), null, retida);

        Assert.False(resultado.Conflito);
        Assert.True(resultado.Criar);
        Assert.Null(resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
    }

    [Fact]
    public void SemVinculoUmaPagaDeMesmoValorSemRetencaoReaproveitaSemAlterar()
    {
        Pagamento paga = Linha(1, StatusPagamento.PAGO);

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(new List<Pagamento> { paga }, null, false);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.Equal(1, resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
        Assert.Equal(StatusPagamento.PAGO, paga.Status);
    }

    [Fact]
    public void SemVinculoUmaPagaDeMesmoValorComRetencaoRecusa()
    {
        ConferirConflito(Decidir(new List<Pagamento> { Linha(1, StatusPagamento.PAGO) }, null, true));
    }

    [Theory]
    [InlineData(StatusPagamento.PENDENTE)]
    [InlineData(StatusPagamento.ATRASADO)]
    public void SemVinculoUmaEmAbertoDeMesmoValorReaproveitaETemQuitacaoSoComRetencao(StatusPagamento status)
    {
        ResultadoReconciliacaoCobrancaFaltante semRetencao = Decidir(new List<Pagamento> { Linha(1, status) }, null, false);
        ResultadoReconciliacaoCobrancaFaltante comRetencao = Decidir(new List<Pagamento> { Linha(1, status) }, null, true);

        Assert.False(semRetencao.Criar);
        Assert.Equal(1, semRetencao.IdExistente);
        Assert.False(semRetencao.QuitarExistente);
        Assert.Equal(1, comRetencao.IdExistente);
        Assert.True(comRetencao.QuitarExistente);
    }

    [Fact]
    public void SemVinculoDuasDeMesmoValorRecusa()
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(1, StatusPagamento.PAGO), Linha(2, StatusPagamento.PENDENTE) };

        ConferirConflito(Decidir(pagamentos, null, false));
    }

    [Fact]
    public void ComVinculoPagaSemLigacaoDoMesmoValorNaoSubstituiALigada()
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(1, StatusPagamento.PAGO), Linha(2, StatusPagamento.PENDENTE) };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(pagamentos, 2, true);

        Assert.Equal(2, resultado.IdExistente);
        Assert.True(resultado.QuitarExistente);
    }

    [Theory]
    [InlineData(StatusPagamento.PENDENTE)]
    [InlineData(StatusPagamento.ATRASADO)]
    public void SemVinculo_AbertaDeOutroValor_Recusa(StatusPagamento status)
    {
        ConferirConflito(Decidir(new List<Pagamento> { Linha(1, status, Total + 1m) }, null, true));
    }

    [Fact]
    public void HaAbertaDeOutroValor_SoConsideraCobrancaExtraAbertaDeOutroValor()
    {
        Assert.True(RegrasCobrancaFaltanteEncerramento.HaAbertaDeOutroValor(new List<Pagamento> { Linha(1, StatusPagamento.PENDENTE, Total + 1m) }, Total));
        Assert.False(RegrasCobrancaFaltanteEncerramento.HaAbertaDeOutroValor(new List<Pagamento> { Linha(1, StatusPagamento.PENDENTE) }, Total));
        Assert.False(RegrasCobrancaFaltanteEncerramento.HaAbertaDeOutroValor(new List<Pagamento> { Linha(1, StatusPagamento.PAGO, Total + 1m) }, Total));
        Assert.False(RegrasCobrancaFaltanteEncerramento.HaAbertaDeOutroValor(new List<Pagamento> { Linha(1, StatusPagamento.PENDENTE, Total + 1m, TipoPagamento.DIARIA) }, Total));
    }

    [Theory]
    [InlineData(false, 300)]
    [InlineData(true, 0)]
    [InlineData(true, -1)]
    public void SemIntencaoDeFaltantePositiva_NaoDecideNada(bool lancar, decimal total)
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(1, StatusPagamento.PAGO), Linha(2, StatusPagamento.PENDENTE) };

        ResultadoReconciliacaoCobrancaFaltante resultado = RegrasCobrancaFaltanteEncerramento.Decidir(IdLocacao, lancar, total, false, IdVinculado, pagamentos);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.Null(resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
    }

    private static ResultadoReconciliacaoCobrancaFaltante Decidir(List<Pagamento> pagamentos, int? idVinculado, bool retida)
    {
        return RegrasCobrancaFaltanteEncerramento.Decidir(IdLocacao, true, Total, retida, idVinculado, pagamentos);
    }

    private static Pagamento Linha(int id, StatusPagamento status, decimal valor = Total, TipoPagamento tipo = TipoPagamento.COBRANCA_EXTRA)
    {
        Pagamento pagamento = new Pagamento { IdPagamento = id, IdLocacao = IdLocacao, Tipo = tipo, Valor = valor, Status = status };
        return pagamento;
    }

    private static void ConferirConflito(ResultadoReconciliacaoCobrancaFaltante resultado)
    {
        Assert.True(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.Null(resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
    }
}
