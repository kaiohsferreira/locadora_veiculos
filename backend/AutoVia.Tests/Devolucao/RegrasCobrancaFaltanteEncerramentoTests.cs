using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using System;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Devolucao;

/// <summary>Exercita o mesmo algoritmo usado pelo repositorio na leitura final, sem fake de persistencia.</summary>
public sealed class RegrasCobrancaFaltanteEncerramentoTests
{
    private const int IdLocacao = 71;
    private const int IdConcorrente = 905;
    private const decimal Total = 300m;

    [Theory]
    [InlineData(StatusPagamento.PENDENTE, false)]
    [InlineData(StatusPagamento.ATRASADO, false)]
    [InlineData(StatusPagamento.PENDENTE, true)]
    [InlineData(StatusPagamento.ATRASADO, true)]
    public void IntencaoAntigaComLinhaInseridaDuranteEspera_ReutilizaIdCorreto(StatusPagamento status, bool retida)
    {
        EncerramentoRegistro registro = Registro(retida);
        List<Pagamento> leituraInicial = new List<Pagamento>();
        ResultadoReconciliacaoCobrancaFaltante inicial = Decidir(registro, leituraInicial);
        Assert.True(inicial.Criar);

        List<Pagamento> leituraFinal = new List<Pagamento>
        {
            Linha(903, StatusPagamento.PENDENTE, Total, TipoPagamento.DIARIA),
            Linha(904, StatusPagamento.PENDENTE, Total, TipoPagamento.CAUCAO),
            Linha(IdConcorrente, status)
        };
        ResultadoReconciliacaoCobrancaFaltante final = Decidir(registro, leituraFinal);

        Assert.True(registro.LancarCobrancaFaltante);
        Assert.False(final.Conflito);
        Assert.False(final.Criar);
        Assert.Equal(IdConcorrente, final.IdExistente);
        Assert.Equal(retida, final.QuitarExistente);
        Assert.Equal(status, leituraFinal[2].Status);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void SemLinhaNaLeituraFinal_PermiteUmaCriacao(bool retida)
    {
        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(retida), new List<Pagamento>());

        Assert.False(resultado.Conflito);
        Assert.True(resultado.Criar);
        Assert.Null(resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
    }

    [Theory]
    [InlineData(StatusPagamento.PENDENTE)]
    [InlineData(StatusPagamento.ATRASADO)]
    [InlineData(StatusPagamento.PAGO)]
    public void DuasCandidatas_RecusaSemSelecionarOuCriar(StatusPagamento segundoStatus)
    {
        List<Pagamento> pagamentos = new List<Pagamento>
        {
            Linha(1, StatusPagamento.PENDENTE), Linha(2, segundoStatus)
        };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(false), pagamentos);

        ConferirConflito(resultado);
    }

    [Theory]
    [InlineData(StatusPagamento.PENDENTE, false)]
    [InlineData(StatusPagamento.ATRASADO, false)]
    [InlineData(StatusPagamento.PENDENTE, true)]
    [InlineData(StatusPagamento.ATRASADO, true)]
    public void AbertaDeOutroValor_RecusaMesmoQuandoExisteCompativel(StatusPagamento status, bool comCompativel)
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(1, status, Total + 1m) };

        if (comCompativel)
        {
            pagamentos.Add(Linha(2, StatusPagamento.PENDENTE));
        }

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(true), pagamentos);

        ConferirConflito(resultado);
    }

    [Fact]
    public void PagaSemRetencao_ReutilizaSemSolicitarQualquerAlteracao()
    {
        Pagamento paga = Linha(IdConcorrente, StatusPagamento.PAGO);
        DateTime atualizada = new DateTime(2026, 11, 25, 10, 0, 0);
        paga.UpdatedAt = atualizada;
        paga.DataPagamento = new DateOnly(2026, 11, 25);
        List<Pagamento> pagamentos = new List<Pagamento> { paga };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(false), pagamentos);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.False(resultado.QuitarExistente);
        Assert.Equal(IdConcorrente, resultado.IdExistente);
        Assert.Equal(StatusPagamento.PAGO, paga.Status);
        Assert.Equal(atualizada, paga.UpdatedAt);
        Assert.Equal(new DateOnly(2026, 11, 25), paga.DataPagamento);
    }

    [Fact]
    public void PagaDepoisDaRetencao_RecusaSemNovaQuitacao()
    {
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(IdConcorrente, StatusPagamento.PAGO) };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(true), pagamentos);

        ConferirConflito(resultado);
        Assert.Equal(StatusPagamento.PAGO, pagamentos[0].Status);
    }

    [Fact]
    public void DesativadasOutrasOrigensCanceladasEPagasDeOutroValor_NaoSaoCandidatas()
    {
        Pagamento desativada = Linha(1, StatusPagamento.PENDENTE);
        desativada.DisabledAt = new DateTime(2026, 11, 25);
        Pagamento outraLocacao = Linha(2, StatusPagamento.PENDENTE);
        outraLocacao.IdLocacao = IdLocacao + 1;
        Pagamento venda = Linha(3, StatusPagamento.PENDENTE);
        venda.IdLocacao = null;
        venda.IdVenda = 45;
        List<Pagamento> pagamentos = new List<Pagamento>
        {
            desativada, outraLocacao, venda, Linha(4, StatusPagamento.CANCELADO),
            Linha(5, StatusPagamento.PAGO, Total + 1m)
        };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(Registro(false), pagamentos);

        Assert.False(resultado.Conflito);
        Assert.True(resultado.Criar);
        Assert.Null(resultado.IdExistente);
    }

    [Theory]
    [InlineData(false, 300)]
    [InlineData(true, 0)]
    [InlineData(true, -1)]
    public void ForaDaIntencaoDeFaltantePositiva_NaoAlteraDecisaoExistente(bool lancar, decimal total)
    {
        EncerramentoRegistro registro = Registro(true);
        registro.LancarCobrancaFaltante = lancar;
        registro.ValorCobrancaFaltante = total;
        List<Pagamento> pagamentos = new List<Pagamento> { Linha(1, StatusPagamento.PAGO), Linha(2, StatusPagamento.PENDENTE) };

        ResultadoReconciliacaoCobrancaFaltante resultado = Decidir(registro, pagamentos);

        Assert.False(resultado.Conflito);
        Assert.False(resultado.Criar);
        Assert.Null(resultado.IdExistente);
        Assert.False(resultado.QuitarExistente);
    }

    private static EncerramentoRegistro Registro(bool retida)
    {
        EncerramentoRegistro registro = new EncerramentoRegistro
        {
            IdLocacao = IdLocacao,
            LancarCobrancaFaltante = true,
            ValorCobrancaFaltante = Total,
            CobrancaFaltanteRetida = retida
        };
        return registro;
    }

    private static ResultadoReconciliacaoCobrancaFaltante Decidir(EncerramentoRegistro registro, List<Pagamento> pagamentos)
    {
        ResultadoReconciliacaoCobrancaFaltante resultado = RegrasCobrancaFaltanteEncerramento.Decidir(registro.IdLocacao,
            registro.LancarCobrancaFaltante, registro.ValorCobrancaFaltante, registro.CobrancaFaltanteRetida, pagamentos);
        return resultado;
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
