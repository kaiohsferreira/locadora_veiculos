using AutoMapper;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.Profiles;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System.Security.Cryptography;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Versao da sessao do cliente (auth-sessao-v4, versao_da_sessao_do_cliente_01_12_2026): a forma com versao 0 e igual a de um
    /// parametro (compatibilidade na publicacao); versoes diferentes dao valores diferentes; o valor nunca e vazio. A versao nunca
    /// sai em VO e o cadastro nao a escolhe.
    /// </summary>
    public class VersaoSessaoClienteTests
    {
        private const string SenhaHash = "v1.PBKDF2-SHA256.600000.salt-a.hash-a";
        private const string NomePropriedadeVersao = "VersaoSessao";

        private static readonly string ChaveDeTeste = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        private static TokenService CriarTokens()
        {
            JwtOptions opcoes = new JwtOptions { Emissor = "AutoVia.Api", Audiencia = "AutoVia.Web", ExpiracaoMinutos = 120, Chave = ChaveDeTeste };

            return new TokenService(opcoes, new FakeLogService());
        }

        [Fact]
        public void CalcularVersaoSessao_VersaoZero_IgualAFormaDeUmParametro()
        {
            TokenService tokens = CriarTokens();

            Assert.Equal(tokens.CalcularVersaoSessao(SenhaHash), tokens.CalcularVersaoSessao(SenhaHash, 0));
        }

        [Fact]
        public void CalcularVersaoSessao_VersoesDiferentes_DaoValoresDiferentes()
        {
            TokenService tokens = CriarTokens();

            string zero = tokens.CalcularVersaoSessao(SenhaHash, 0);
            string um = tokens.CalcularVersaoSessao(SenhaHash, 1);
            string dois = tokens.CalcularVersaoSessao(SenhaHash, 2);

            Assert.NotEqual(zero, um);
            Assert.NotEqual(um, dois);
            Assert.NotEqual(zero, dois);
        }

        [Fact]
        public void CalcularVersaoSessao_NuncaVazio_EMesmaVersaoDaMesmaSenhaEVersao()
        {
            TokenService tokens = CriarTokens();

            Assert.False(string.IsNullOrWhiteSpace(tokens.CalcularVersaoSessao(SenhaHash, 0)));
            Assert.False(string.IsNullOrWhiteSpace(tokens.CalcularVersaoSessao(SenhaHash, 5)));
            Assert.Equal(tokens.CalcularVersaoSessao(SenhaHash, 5), tokens.CalcularVersaoSessao(SenhaHash, 5));
        }

        /// <summary>Nenhum VO de cliente, de login ou da plataforma tem a propriedade VersaoSessao (ela nao sai na resposta nem entra no cadastro).</summary>
        [Fact]
        public void VOsDeClienteELoginNaoTemVersaoSessao()
        {
            System.Reflection.Assembly assembly = typeof(ReturnPlataformaClienteVO).Assembly;

            List<string> comVersao = assembly.GetTypes()
                .Where(tipo => tipo.Namespace != null
                    && (tipo.Namespace.StartsWith("AutoVia.Communication.ViewObjects.Clientes", StringComparison.Ordinal)
                        || tipo.Namespace == "AutoVia.Communication.ViewObjects.Autenticacao"
                        || tipo.Namespace == "AutoVia.Communication.ViewObjects.Plataforma"))
                .Where(tipo => tipo.GetProperties().Any(propriedade => propriedade.Name == NomePropriedadeVersao))
                .Select(tipo => tipo.FullName ?? tipo.Name)
                .ToList();

            Assert.Empty(comVersao);
            Assert.DoesNotContain(typeof(ClienteVO).GetProperties(), propriedade => propriedade.Name == NomePropriedadeVersao);
            Assert.DoesNotContain(typeof(ReturnLoginVO).GetProperties(), propriedade => propriedade.Name == NomePropriedadeVersao);
        }

        /// <summary>O cadastro (VO de entrada para entidade) ignora a versao: o mapa do cliente esta valido com VersaoSessao como Ignore.</summary>
        [Fact]
        public void ClienteProfile_IgnoraAVersaoNaEntrada()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<ClienteProfile>(), NullLoggerFactory.Instance);

            configuracao.AssertConfigurationIsValid();
            Assert.Equal(0, new Cliente().VersaoSessao);
        }
    }
}
