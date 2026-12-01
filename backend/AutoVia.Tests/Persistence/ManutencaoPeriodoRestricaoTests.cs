using AutoVia.Helpers;
using AutoVia.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Reconhece a recusa do banco pela CHECK do periodo da manutencao (C5, 30/11/2026): SQLSTATE 23514 com o nome
    /// ck_manutencao_periodo, direto na InnerException do DbUpdateException. Sem banco: a excecao do Npgsql e montada com o
    /// codigo e o nome da restricao. A prova de que o banco recusa de verdade e do roteiro no PostgreSQL.
    /// </summary>
    public class ManutencaoPeriodoRestricaoTests
    {
        private const string MensagemDeTeste = "falha de teste";
        private const string EstadoDeViolacaoDeCheck = "23514";
        private const string EstadoSemViolacao = "23505";
        private const string OutraRestricao = "ck_outra_restricao";

        /// <summary>Erro do Npgsql com o codigo de estado e o nome da restricao (demais campos vazios).</summary>
        private static PostgresException CriarErroDoPostgres(string estado, string restricao)
        {
            return new PostgresException(MensagemDeTeste, "ERROR", "ERROR", estado, string.Empty, string.Empty, 0, 0, string.Empty, string.Empty, string.Empty, string.Empty, string.Empty, string.Empty, restricao, string.Empty, string.Empty, string.Empty);
        }

        [Fact]
        public void EhViolacaoDoPeriodo_CheckDoPeriodoComONomeDaRestricao_EVerdadeiro()
        {
            DbUpdateException erro = new DbUpdateException(MensagemDeTeste, CriarErroDoPostgres(EstadoDeViolacaoDeCheck, ConstantsValues.RestricaoPeriodoManutencao));

            Assert.True(ManutencaoRepository.EhViolacaoDoPeriodo(erro));
        }

        [Fact]
        public void EhViolacaoDoPeriodo_MesmoCodigoDeOutraRestricao_EFalso()
        {
            DbUpdateException erro = new DbUpdateException(MensagemDeTeste, CriarErroDoPostgres(EstadoDeViolacaoDeCheck, OutraRestricao));

            Assert.False(ManutencaoRepository.EhViolacaoDoPeriodo(erro));
        }

        [Fact]
        public void EhViolacaoDoPeriodo_MesmoNomeComOutroCodigo_EFalso()
        {
            DbUpdateException erro = new DbUpdateException(MensagemDeTeste, CriarErroDoPostgres(EstadoSemViolacao, ConstantsValues.RestricaoPeriodoManutencao));

            Assert.False(ManutencaoRepository.EhViolacaoDoPeriodo(erro));
        }

        [Fact]
        public void EhViolacaoDoPeriodo_ErroQueNaoEDoPostgres_EFalso()
        {
            DbUpdateException erro = new DbUpdateException(MensagemDeTeste, new InvalidOperationException(MensagemDeTeste));

            Assert.False(ManutencaoRepository.EhViolacaoDoPeriodo(erro));
        }
    }
}
