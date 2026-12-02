using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Caching.Memory;
using System.Security.Cryptography;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Sessao do cliente bloqueado: a barreira de SessaoValidaAsync recusa o bloqueado; o resultado (positivo ao bloquear e
    /// negativo ao desbloquear) fica em cache e so cai com Invalidar. Os testes mudam o cliente no repositorio em memoria
    /// (que guarda referencias) sem chamar Invalidar, para provar que o cache esta de fato guardando o resultado.
    /// </summary>
    public class ClienteBloqueadoSessaoTests
    {
        private const string Cpf = "52998224725";
        private const string HashSenha = "v1.PBKDF2-SHA256.600000.salt-a.hash-a";

        private static readonly string ChaveDeTeste = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        private static TokenService CriarTokens(FakeLogService log)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = "AutoVia.Api",
                Audiencia = "AutoVia.Web",
                ExpiracaoMinutos = 120,
                Chave = ChaveDeTeste
            };

            return new TokenService(opcoes, log);
        }

        private static SessaoService CriarServico(FakeAutenticacaoRepository repositorio, FakeLogService log)
        {
            IMemoryCache cache = new MemoryCache(new MemoryCacheOptions());
            SessaoOptions opcoes = new SessaoOptions { CacheSegundos = 60 };

            return new SessaoService(repositorio, CriarTokens(log), cache, opcoes, log);
        }

        private static Cliente CriarCliente(bool ativo)
        {
            return new Cliente { Nome = "Maria Cliente", Cpf = Cpf, SenhaHash = HashSenha, StatusCadastro = StatusCadastroCliente.APROVADO, Ativo = ativo };
        }

        [Fact]
        public async Task ClienteBloqueado_NaoValida()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Cliente bloqueado = CriarCliente(false);
            repositorio.AdicionarCliente(bloqueado);
            FakeLogService log = new FakeLogService();
            SessaoService servico = CriarServico(repositorio, log);
            string versao = CriarTokens(log).CalcularVersaoSessao(HashSenha);

            bool valida = await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, bloqueado.IdCliente, versao);

            Assert.False(valida);
        }

        [Fact]
        public async Task Bloquear_SemInvalidar_ResultadoPositivoContinuaNoCache_ComInvalidar_Cai()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Cliente cliente = CriarCliente(true);
            repositorio.AdicionarCliente(cliente);
            FakeLogService log = new FakeLogService();
            SessaoService servico = CriarServico(repositorio, log);
            string versao = CriarTokens(log).CalcularVersaoSessao(HashSenha);

            Assert.True(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));

            cliente.Ativo = false;

            Assert.True(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));

            servico.Invalidar(PerfilUsuario.CLIENTE, cliente.IdCliente);

            Assert.False(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));
        }

        [Fact]
        public async Task Desbloquear_SemInvalidar_ResultadoNegativoContinuaNoCache_ComInvalidar_Volta()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Cliente cliente = CriarCliente(false);
            repositorio.AdicionarCliente(cliente);
            FakeLogService log = new FakeLogService();
            SessaoService servico = CriarServico(repositorio, log);
            string versao = CriarTokens(log).CalcularVersaoSessao(HashSenha);

            Assert.False(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));

            cliente.Ativo = true;

            Assert.False(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));

            servico.Invalidar(PerfilUsuario.CLIENTE, cliente.IdCliente);

            Assert.True(await servico.SessaoValidaAsync(PerfilUsuario.CLIENTE, cliente.IdCliente, versao));
        }
    }
}
