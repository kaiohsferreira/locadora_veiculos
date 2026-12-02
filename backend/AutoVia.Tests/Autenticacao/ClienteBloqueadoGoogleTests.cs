using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Google;
using AutoVia.Tests.Fakes;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Login e vinculo do Google com cliente bloqueado pela plataforma: o vinculo recusa com a mensagem generica e nao grava o
    /// GoogleSub; o login direto pela conta ja vinculada recusa pela mesma regra de EmitirSessaoCliente. O controle com o cliente
    /// ativo grava o sub, para que a prova nao passe por acidente.
    /// </summary>
    public class ClienteBloqueadoGoogleTests
    {
        private const string SubGoogle = "google-sub-bloqueado-1";
        private const string EmailGoogle = "bloqueado.google@exemplo.com";
        private const string NomeGoogle = "Cliente Bloqueado";
        private const string CredencialValida = "credencial-bloqueado-valida";
        private const string CpfCliente = "52998224725";
        private const string SenhaCliente = "SenhaCliente#2026";
        private const string ChaveDeTeste = "chave-de-teste-do-bloqueio-google-32-bytes-ou-mais";

        private sealed class Cenario
        {
            public Cenario()
            {
                Titulares = new FakeAutenticacaoRepository();
                Vinculos = new FakeGoogleVinculoRepository(Titulares);
                Google = new FakeGoogleIdentityGateway();
                Log = new FakeLogService();
                Hasher = new FakeSenhaHasher();

                JwtOptions opcoes = new JwtOptions
                {
                    Emissor = "AutoVia.Api",
                    Audiencia = "AutoVia.Web",
                    ExpiracaoMinutos = 120,
                    ExpiracaoLembrarDias = 30,
                    Chave = ChaveDeTeste
                };

                AutenticacaoService autenticacao = new AutenticacaoService(Titulares, Hasher, new TokenService(opcoes, Log), Log);
                Servico = new AutenticacaoGoogleService(Google, Vinculos, Titulares, autenticacao, Hasher, Log);

                GoogleIdentidade identidade = new GoogleIdentidade { Sub = SubGoogle, Email = EmailGoogle, EmailVerificado = true, Nome = NomeGoogle };
                Google.Aceitar(CredencialValida, identidade);
            }

            public FakeAutenticacaoRepository Titulares { get; }

            public FakeGoogleVinculoRepository Vinculos { get; }

            public FakeGoogleIdentityGateway Google { get; }

            public FakeLogService Log { get; }

            public FakeSenhaHasher Hasher { get; }

            public AutenticacaoGoogleService Servico { get; }

            public Cliente SemearCliente(bool ativo, string? googleSub)
            {
                Cliente cliente = new Cliente
                {
                    Nome = NomeGoogle,
                    Cpf = CpfCliente,
                    Email = EmailGoogle,
                    SenhaHash = Hasher.Hash(SenhaCliente),
                    StatusCadastro = StatusCadastroCliente.APROVADO,
                    GoogleSub = googleSub,
                    Ativo = ativo
                };

                Titulares.AdicionarCliente(cliente);

                return cliente;
            }
        }

        [Fact]
        public async Task Vinculo_ClienteBloqueadoComSenhaEEmailCertos_RecusaSemGravarOSub()
        {
            Cenario cenario = new Cenario();
            Cliente cliente = cenario.SemearCliente(false, null);
            GoogleVinculoVO vo = new GoogleVinculoVO { Credencial = CredencialValida, Cpf = CpfCliente, Senha = SenhaCliente };

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => cenario.Servico.VincularAsync(vo));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
            Assert.Equal(0, cenario.Vinculos.Gravacoes);
            Assert.Null(cliente.GoogleSub);
        }

        [Fact]
        public async Task Vinculo_ClienteAtivoComSenhaEEmailCertos_GravaOSub()
        {
            Cenario cenario = new Cenario();
            Cliente cliente = cenario.SemearCliente(true, null);
            GoogleVinculoVO vo = new GoogleVinculoVO { Credencial = CredencialValida, Cpf = CpfCliente, Senha = SenhaCliente };

            ReturnLoginVO retorno = await cenario.Servico.VincularAsync(vo);

            Assert.False(string.IsNullOrWhiteSpace(retorno.Token));
            Assert.Equal(1, cenario.Vinculos.Gravacoes);
            Assert.Equal(SubGoogle, cliente.GoogleSub);
        }

        [Fact]
        public async Task LoginGoogle_ContaJaVinculadaAClienteBloqueado_RecusaComAMesmaMensagem()
        {
            Cenario cenario = new Cenario();
            cenario.SemearCliente(false, SubGoogle);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(
                () => cenario.Servico.LoginAsync(new GoogleLoginVO { Credencial = CredencialValida }));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }
    }
}
