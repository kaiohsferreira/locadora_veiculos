using AutoVia.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System;
using Xunit;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Reconhece a recusa do PostgreSQL por conflito de gravacao (40001, falha de serializacao, 40P01, deadlock, e 55P03, espera
    /// de trava esgotada, D2 de 30/11/2026), direta ou
    /// em qualquer nivel de InnerException (1, 2 e 3 niveis de embrulho, como o provedor faz sem estrategia de repeticao), e
    /// nao confunde com outros erros do banco nem com cadeia que nao contem PostgresException. Sem banco: a excecao do Npgsql e
    /// montada com o codigo de estado. A prova de que o banco recusa de verdade e do roteiro no PostgreSQL.
    /// </summary>
    public class ConflitoDeGravacaoTests
    {
        private const string MensagemDeTeste = "falha de teste";
        private const string EstadoSemConflito = "23505";
        private const string EstadoDeSerializacao = "40001";
        private const string EstadoDeDeadlock = "40P01";
        private const string EstadoDeEsperaDeTravaEsgotada = "55P03";

        /// <summary>D2 (30/11/2026): a espera da trava da efetivacao estourada (lock_timeout, 55P03) tambem e conflito de gravacao, direto e em niveis.</summary>
        [Theory]
        [InlineData(EstadoDeEsperaDeTravaEsgotada, 0)]
        [InlineData(EstadoDeEsperaDeTravaEsgotada, 1)]
        [InlineData(EstadoDeEsperaDeTravaEsgotada, 2)]
        [InlineData(EstadoDeEsperaDeTravaEsgotada, 3)]
        public void EhConflitoDeGravacao_EsperaDeTravaEsgotada_EVerdadeiroEmQualquerNivel(string estado, int niveis)
        {
            Exception cadeia = EmbrulharEmNiveis(CriarErroDoPostgres(estado), niveis);

            Assert.True(VendaRepository.EhConflitoDeGravacao(cadeia));
        }

        private static PostgresException CriarErroDoPostgres(string estado)
        {
            return new PostgresException(MensagemDeTeste, "ERROR", "ERROR", estado);
        }

        /// <summary>Embrulha a excecao em InvalidOperationException, uma vez por nivel pedido (o provedor faz o mesmo).</summary>
        private static Exception EmbrulharEmNiveis(Exception interna, int niveis)
        {
            Exception atual = interna;

            for (int nivel = 0; nivel < niveis; nivel++)
            {
                atual = new InvalidOperationException(MensagemDeTeste, atual);
            }

            return atual;
        }

        [Theory]
        [InlineData(EstadoDeSerializacao)]
        [InlineData(EstadoDeDeadlock)]
        public void EhConflitoDeGravacao_EstadoDeConflitoDireto_EVerdadeiro(string estado)
        {
            PostgresException erro = CriarErroDoPostgres(estado);

            Assert.True(VendaRepository.EhConflitoDeGravacao(erro));
        }

        [Theory]
        [InlineData(EstadoDeSerializacao, 1)]
        [InlineData(EstadoDeSerializacao, 2)]
        [InlineData(EstadoDeSerializacao, 3)]
        [InlineData(EstadoDeDeadlock, 1)]
        [InlineData(EstadoDeDeadlock, 2)]
        [InlineData(EstadoDeDeadlock, 3)]
        public void EhConflitoDeGravacao_EstadoDeConflitoEmNiveisDeInnerException_EVerdadeiro(string estado, int niveis)
        {
            Exception cadeia = EmbrulharEmNiveis(CriarErroDoPostgres(estado), niveis);

            Assert.True(VendaRepository.EhConflitoDeGravacao(cadeia));
        }

        [Fact]
        public void EhConflitoDeGravacao_DbUpdateExceptionComPostgresDentro_EVerdadeiro()
        {
            Assert.True(VendaRepository.EhConflitoDeGravacao(new DbUpdateException(MensagemDeTeste, CriarErroDoPostgres(EstadoDeSerializacao))));
        }

        [Theory]
        [InlineData(0)]
        [InlineData(1)]
        [InlineData(2)]
        [InlineData(3)]
        public void EhConflitoDeGravacao_OutroEstadoDoPostgres_EFalsoEmQualquerNivel(int niveis)
        {
            Exception cadeia = EmbrulharEmNiveis(CriarErroDoPostgres(EstadoSemConflito), niveis);

            Assert.False(VendaRepository.EhConflitoDeGravacao(cadeia));
        }

        [Fact]
        public void EhConflitoDeGravacao_ExcecaoQueNaoEhDoPostgres_EFalso()
        {
            Assert.False(VendaRepository.EhConflitoDeGravacao(new InvalidOperationException(MensagemDeTeste)));
            Assert.False(VendaRepository.EhConflitoDeGravacao(new DbUpdateException(MensagemDeTeste, new InvalidOperationException(MensagemDeTeste))));
        }

        [Theory]
        [InlineData(1)]
        [InlineData(3)]
        public void EhConflitoDeGravacao_CadeiaSemPostgresException_EFalsoMesmoComVariosNiveis(int niveis)
        {
            Exception cadeia = EmbrulharEmNiveis(new ArgumentException(MensagemDeTeste), niveis);

            Assert.False(VendaRepository.EhConflitoDeGravacao(cadeia));
        }
    }
}
