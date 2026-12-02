using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System.Security.Cryptography;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Cliente bloqueado pela plataforma (coluna Ativo): o login por senha confere a senha SEMPRE e so depois o estado, e recusa
    /// com a mesma mensagem de senha errada, sem log de erro; EmitirSessaoCliente (login pelo Google e vinculo) recusa tambem.
    /// </summary>
    public class ClienteBloqueadoAcessoTests
    {
        private const string Cpf = "52998224725";
        private const string Senha = "SenhaCliente#2026";

        private static readonly string ChaveDeTeste = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        /// <summary>Hasher que conta as verificacoes de senha: prova que a senha foi conferida mesmo com o cliente bloqueado.</summary>
        private sealed class EspiaoSenhaHasher : ISenhaHasher
        {
            public int Verificacoes { get; private set; }

            public string Hash(string senha)
            {
                return "HASH:" + senha;
            }

            public bool Verify(string senha, string senhaHash)
            {
                Verificacoes++;

                return senhaHash == "HASH:" + senha;
            }

            public void SimularVerificacao(string senha)
            {
            }
        }

        private static AutenticacaoService CriarServico(FakeAutenticacaoRepository repositorio, ISenhaHasher hasher, FakeLogService log)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = "AutoVia.Api",
                Audiencia = "AutoVia.Web",
                ExpiracaoMinutos = 120,
                Chave = ChaveDeTeste
            };

            TokenService tokens = new TokenService(opcoes, log);

            return new AutenticacaoService(repositorio, hasher, tokens, log);
        }

        private static Cliente CriarCliente(bool ativo)
        {
            Cliente cliente = new Cliente
            {
                Nome = "Maria Cliente",
                Cpf = Cpf,
                SenhaHash = "HASH:" + Senha,
                StatusCadastro = StatusCadastroCliente.APROVADO,
                Ativo = ativo
            };

            return cliente;
        }

        [Fact]
        public async Task LoginPorSenha_ClienteBloqueadoComSenhaCerta_RecusaComAMesmaMensagemDeSenhaErrada()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(CriarCliente(false));
            FakeLogService log = new FakeLogService();
            EspiaoSenhaHasher hasher = new EspiaoSenhaHasher();
            AutenticacaoService servico = CriarServico(repositorio, hasher, log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(
                () => servico.LoginAsync(new LoginVO { Perfil = PerfilUsuario.CLIENTE, Cpf = Cpf, Senha = Senha }));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
            Assert.Equal(1, hasher.Verificacoes);
            Assert.Empty(log.Erros);
        }

        [Fact]
        public async Task LoginPorSenha_ClienteAtivoComSenhaCerta_EntraComToken()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(CriarCliente(true));
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new EspiaoSenhaHasher(), log);

            ReturnLoginVO retorno = await servico.LoginAsync(new LoginVO { Perfil = PerfilUsuario.CLIENTE, Cpf = Cpf, Senha = Senha });

            Assert.False(string.IsNullOrWhiteSpace(retorno.Token));
        }

        [Fact]
        public void EmitirSessaoCliente_ClienteBloqueado_RecusaComAMesmaMensagem()
        {
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(new FakeAutenticacaoRepository(), new EspiaoSenhaHasher(), log);

            UnauthorizedException excecao = Assert.Throws<UnauthorizedException>(() => servico.EmitirSessaoCliente(CriarCliente(false), false));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public void EmitirSessaoCliente_ClienteAtivo_EmiteToken()
        {
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(new FakeAutenticacaoRepository(), new EspiaoSenhaHasher(), log);

            ReturnLoginVO retorno = servico.EmitirSessaoCliente(CriarCliente(true), false);

            Assert.False(string.IsNullOrWhiteSpace(retorno.Token));
        }
    }
}
