using AutoVia.Communication.Enums;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Regras puras da venda (RegrasVenda): a lista unica de status de locacao que impedem a venda (RP-11), a ordem dos motivos
    /// de recusa da efetivacao. Sem banco.
    /// </summary>
    public class RegrasVendaTests
    {
        /// <summary>Tabela explicita: qual status de locacao impede a venda (RP-11). Um status novo no enum obriga a incluir aqui.</summary>
        public static IEnumerable<object[]> StatusDeLocacaoEsperado()
        {
            yield return new object[] { StatusLocacao.EM_ANDAMENTO, true };
            yield return new object[] { StatusLocacao.FINALIZADA, false };
            yield return new object[] { StatusLocacao.ATRASADA, true };
            yield return new object[] { StatusLocacao.CANCELADA, false };
        }

        /// <summary>D3 (30/11/2026): a nota gravada apara as bordas, junta os espacos internos repetidos e passa a maiusculas invariantes.</summary>
        [Theory]
        [InlineData(" nf-1 ", "NF-1")]
        [InlineData("nf   1", "NF 1")]
        [InlineData("ab\tcd", "AB CD")]
        [InlineData("nota-42", "NOTA-42")]
        public void NormalizarNotaFiscal_AparaJuntaEPoeEmMaiusculas(string entrada, string esperada)
        {
            Assert.Equal(esperada, RegrasVenda.NormalizarNotaFiscal(entrada));
        }

        /// <summary>D3 (30/11/2026): nota nula, vazia ou so com espacos nao fica gravada (nulo).</summary>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public void NormalizarNotaFiscal_NulaVaziaOuSoComEspacos_DevolveNulo(string? entrada)
        {
            Assert.Null(RegrasVenda.NormalizarNotaFiscal(entrada));
        }

        [Fact]
        public void StatusLocacoesEmAndamento_SaoSoEmAndamentoEAtrasada()
        {
            StatusLocacao[] statusEmAndamento = RegrasVenda.StatusLocacoesEmAndamento();

            Assert.Equal(2, statusEmAndamento.Length);
            Assert.Contains(StatusLocacao.EM_ANDAMENTO, statusEmAndamento);
            Assert.Contains(StatusLocacao.ATRASADA, statusEmAndamento);
        }

        [Fact]
        public void StatusDeLocacaoEsperado_CobreTodoOEnum()
        {
            StatusLocacao[] todos = Enum.GetValues<StatusLocacao>();

            Assert.Equal(todos.Length, StatusDeLocacaoEsperado().Count());
        }

        [Theory]
        [MemberData(nameof(StatusDeLocacaoEsperado))]
        public void LocacaoEmAndamento_TabelaExplicitaDeCadaStatusDeLocacao(StatusLocacao status, bool impede)
        {
            Assert.Equal(impede, RegrasVenda.LocacaoEmAndamento(status));
            Assert.Equal(impede, RegrasVenda.StatusLocacoesEmAndamento().Contains(status));
        }

        [Fact]
        public void MotivoRecusaEfetivacao_CadaParDeMotivosVizinhosRespeitaAOrdem()
        {
            // Veiculo ja vendido vence a RP-11.
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido,
                RegrasVenda.MotivoRecusaEfetivacao(true, true, StatusPropostaCompra.ENVIADA, StatusVeiculo.DISPONIVEL, false));

            // A RP-11 vence a proposta que nao esta enviada.
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoLocado,
                RegrasVenda.MotivoRecusaEfetivacao(false, true, StatusPropostaCompra.RECUSADA, StatusVeiculo.DISPONIVEL, false));

            // A proposta que nao esta enviada vence o veiculo fora de DISPONIVEL.
            Assert.Equal(string.Format(ConstantsMessage.ErroVendaPropostaNaoEnviada, StatusPropostaCompra.RECUSADA),
                RegrasVenda.MotivoRecusaEfetivacao(false, false, StatusPropostaCompra.RECUSADA, StatusVeiculo.RESERVADO, false));

            // O veiculo fora de DISPONIVEL vence a nota fiscal repetida.
            Assert.Equal(string.Format(ConstantsMessage.ErroVendaVeiculoIndisponivel, StatusVeiculo.RESERVADO),
                RegrasVenda.MotivoRecusaEfetivacao(false, false, StatusPropostaCompra.ENVIADA, StatusVeiculo.RESERVADO, true));

            // So a nota fiscal repetida recusa.
            Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada,
                RegrasVenda.MotivoRecusaEfetivacao(false, false, StatusPropostaCompra.ENVIADA, StatusVeiculo.DISPONIVEL, true));

            // Sem nenhum motivo, a venda pode sair.
            Assert.Null(RegrasVenda.MotivoRecusaEfetivacao(false, false, StatusPropostaCompra.ENVIADA, StatusVeiculo.DISPONIVEL, false));
        }
    }
}
