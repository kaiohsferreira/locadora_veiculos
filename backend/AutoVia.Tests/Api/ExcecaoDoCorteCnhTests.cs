using AutoVia.Api.Extensions;
using Microsoft.AspNetCore.Connections;
using Microsoft.AspNetCore.Http;
using System;
using System.IO;
using System.Threading;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Decisao "e excecao do corte" da leitura da CNH (regra de 01/12/2026), um teste por caso. E do corte: ConnectionAbortedException
    /// na cadeia, ou OperationCanceledException com o token da requisicao, cancelado, na cadeia. IOException simples (e
    /// BadHttpRequestException, que deriva de IOException) NAO e do corte, nem o cancelamento de outra origem.
    /// </summary>
    public sealed class ExcecaoDoCorteCnhTests
    {
        private const string MensagemDeNegocio = "regra de negocio";
        private const string MensagemDaConexao = "The connection was aborted by the application";

        /// <summary>Token de uma origem ja cancelada (diferente de qualquer outro).</summary>
        private static CancellationToken TokenCancelado()
        {
            CancellationTokenSource origem = new CancellationTokenSource();
            origem.Cancel();

            return origem.Token;
        }

        [Fact]
        public void Eh_ConnectionAbortedExceptionDireta_EhDoCorte()
        {
            Assert.True(ExcecaoDoCorteCnh.Eh(new ConnectionAbortedException(MensagemDaConexao), CancellationToken.None));
        }

        [Fact]
        public void Eh_CadeiaDoLogComConnectionAbortedNaInterna_EhDoCorte()
        {
            Exception externa = new TaskCanceledException("The request was aborted", new ConnectionAbortedException(MensagemDaConexao));

            Assert.True(ExcecaoDoCorteCnh.Eh(externa, CancellationToken.None));
        }

        [Fact]
        public void Eh_OperationCanceledComTokenDaRequisicaoCancelado_EhDoCorte()
        {
            CancellationTokenSource origem = new CancellationTokenSource();
            origem.Cancel();

            Assert.True(ExcecaoDoCorteCnh.Eh(new OperationCanceledException(origem.Token), origem.Token));
        }

        [Fact]
        public void Eh_OperationCanceledComTokenDaRequisicaoNaoCancelado_NaoEDoCorte()
        {
            CancellationTokenSource origem = new CancellationTokenSource();

            Assert.False(ExcecaoDoCorteCnh.Eh(new OperationCanceledException(origem.Token), origem.Token));
        }

        [Fact]
        public void Eh_OperationCanceledComOutroTokenCancelado_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new OperationCanceledException(TokenCancelado()), TokenCancelado()));
        }

        [Fact]
        public void Eh_TaskCanceledSemTokenComTokenDaRequisicaoCancelado_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new TaskCanceledException(), TokenCancelado()));
        }

        [Fact]
        public void Eh_TaskCanceledSemTokenComTokenNone_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new TaskCanceledException(), CancellationToken.None));
        }

        [Fact]
        public void Eh_IOExceptionSimples_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new IOException("leitura interrompida"), TokenCancelado()));
        }

        [Fact]
        public void Eh_IOExceptionComConnectionAbortedNaInterna_EhDoCorte()
        {
            Exception externa = new IOException("leitura interrompida", new ConnectionAbortedException(MensagemDaConexao));

            Assert.True(ExcecaoDoCorteCnh.Eh(externa, CancellationToken.None));
        }

        [Fact]
        public void Eh_FileNotFoundException_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new FileNotFoundException(MensagemDeNegocio), TokenCancelado()));
        }

        [Fact]
        public void Eh_BadHttpRequestException_NaoEDoCorte()
        {
            BadHttpRequestException excecao = new BadHttpRequestException(MensagemDeNegocio);

            Assert.IsAssignableFrom<IOException>(excecao);
            Assert.False(ExcecaoDoCorteCnh.Eh(excecao, TokenCancelado()));
        }

        [Fact]
        public void Eh_InvalidOperationException_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new InvalidOperationException(MensagemDeNegocio), TokenCancelado()));
        }

        [Fact]
        public void Eh_ArgumentException_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new ArgumentException(MensagemDeNegocio), TokenCancelado()));
        }

        [Fact]
        public void Eh_Nula_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(null, TokenCancelado()));
        }

        [Fact]
        public void Eh_ExcecaoSemCadeia_NaoEDoCorte()
        {
            Assert.False(ExcecaoDoCorteCnh.Eh(new Exception(MensagemDeNegocio), TokenCancelado()));
        }
    }
}
