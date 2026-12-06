using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.IdentityModel.JsonWebTokens;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Testes do fluxo de login: credenciais validas, normalizacao do CPF, regra de Ativo do
    /// funcionario, mesma mensagem em toda recusa, simulacao quando o CPF nao existe e falha
    /// do banco relancada sem virar 401. Senha e hash nunca aparecem no log.
    /// </summary>
    public class AutenticacaoServiceTests
    {
        private const string CpfCliente = "52998224725";
        private const string CpfCliente_Mascarado = "529.982.247-25";
        private const string SenhaCliente = "SenhaCliente#2026";
        private const string CpfFuncionario = "11144477735";
        private const string SenhaFuncionario = "SenhaFunc#2026";
        private const string PadraoIsoSemFuso = @"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$";

        private static readonly string ChaveDeTeste = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        private static string GerarHash(string senha)
        {
            return new SenhaHasher(new FakeLogService()).Hash(senha);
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

        private static LoginVO Login(PerfilUsuario? perfil, string cpf, string senha)
        {
            return new LoginVO { Perfil = perfil, Cpf = cpf, Senha = senha };
        }

        /// <summary>Claim sv (versao da sessao) de um token emitido pelo servico de teste.</summary>
        private static string VersaoSessaoDoToken(string token)
        {
            JsonWebToken jwt = new JsonWebTokenHandler().ReadJsonWebToken(token);

            return jwt.Claims.FirstOrDefault(claim => claim.Type == ConstantsValues.ClaimVersaoSessao)?.Value ?? string.Empty;
        }

        /// <summary>Versao da sessao que o token do cliente deve levar: a da versao_sessao atual do cliente, com a mesma chave do servico de teste.</summary>
        private static string VersaoEsperadaDoCliente(string senhaHash, int versaoSessao)
        {
            JwtOptions opcoes = new JwtOptions { Emissor = "AutoVia.Api", Audiencia = "AutoVia.Web", ExpiracaoMinutos = 120, Chave = ChaveDeTeste };

            return new TokenService(opcoes, new FakeLogService()).CalcularVersaoSessao(senhaHash, versaoSessao);
        }

        /// <summary>O token do cliente leva a sv da versao atual da conta: no login por senha e na emissao do Google (EmitirSessaoCliente).</summary>
        [Fact]
        public async Task Cliente_TokenLevaASvDaVersaoAtualDaConta_NoLoginEEmSessaoEmitida()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            string hash = GerarHash(SenhaCliente);
            Cliente cliente = new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = hash, StatusCadastro = StatusCadastroCliente.APROVADO, VersaoSessao = 2 };
            repositorio.AdicionarCliente(cliente);
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO login = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));
            ReturnLoginVO emitida = servico.EmitirSessaoCliente(cliente, false);

            Assert.Equal(VersaoEsperadaDoCliente(hash, 2), VersaoSessaoDoToken(login.Token));
            Assert.Equal(VersaoEsperadaDoCliente(hash, 2), VersaoSessaoDoToken(emitida.Token));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(VersaoEsperadaDoCliente(hash, 2)));
        }

        /// <summary>Cliente com versao 0 (todos, antes da coluna ter efeito) recebe a sv da forma antiga: quem tem token segue valendo na publicacao.</summary>
        [Fact]
        public async Task Cliente_VersaoZero_TokenLevaAFormaAntigaDaSv()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            string hash = GerarHash(SenhaCliente);
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = hash, StatusCadastro = StatusCadastroCliente.APROVADO });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO login = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));

            JwtOptions opcoes = new JwtOptions { Emissor = "AutoVia.Api", Audiencia = "AutoVia.Web", ExpiracaoMinutos = 120, Chave = ChaveDeTeste };
            string formaAntiga = new TokenService(opcoes, log).CalcularVersaoSessao(hash);
            Assert.Equal(formaAntiga, VersaoSessaoDoToken(login.Token));
        }

        [Fact]
        public async Task Cliente_CredenciaisValidasComCpfMascarado_DevolveTokenEPerfilDoCliente()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Cliente cliente = new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.PENDENTE };
            repositorio.AdicionarCliente(cliente);
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente_Mascarado, SenhaCliente));

            Assert.False(string.IsNullOrWhiteSpace(retorno.Token));
            Assert.Equal(ConstantsValues.TipoTokenBearer, retorno.TipoToken);
            Assert.Equal(PerfilUsuario.CLIENTE, retorno.Perfil);
            Assert.Equal(cliente.IdCliente, retorno.IdUsuario);
            Assert.Equal("Maria Cliente", retorno.Nome);
            Assert.Null(retorno.Cargo);
            Assert.False(string.IsNullOrWhiteSpace(retorno.ExpiraEmStr));
        }

        [Fact]
        public async Task Login_ExpiraEmSaiSemFusoNoJson()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.PENDENTE });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));

            Assert.Equal(DateTimeKind.Unspecified, retorno.ExpiraEm.Kind);
            JsonSerializerOptions opcoes = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
            using JsonDocument documento = JsonDocument.Parse(JsonSerializer.Serialize(retorno, opcoes));
            string expiraEmJson = documento.RootElement.GetProperty("expiraEm").GetString()!;
            Assert.Matches(PadraoIsoSemFuso, expiraEmJson);
        }

        [Fact]
        public async Task Cliente_CadastroRecusado_AindaEntraSemStatusCadastro()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Joao", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.RECUSADO });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));

            Assert.False(string.IsNullOrWhiteSpace(retorno.Token));
            Assert.Equal(PerfilUsuario.CLIENTE, retorno.Perfil);
        }

        [Fact]
        public void ReturnLoginVO_NaoTemStatusCadastro()
        {
            PropertyInfo? statusCadastro = typeof(ReturnLoginVO).GetProperty("StatusCadastro");

            Assert.Null(statusCadastro);
        }

        [Fact]
        public async Task Funcionario_Ativo_DevolveCargoEIdDoFuncionario()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Funcionario funcionario = new Funcionario { Nome = "Ana Funcionaria", Cpf = CpfFuncionario, Matricula = "F-001", Cargo = CargoFuncionario.VENDEDOR, Ativo = true, SenhaHash = GerarHash(SenhaFuncionario) };
            repositorio.AdicionarFuncionario(funcionario);
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario));

            Assert.Equal(PerfilUsuario.FUNCIONARIO, retorno.Perfil);
            Assert.Equal(funcionario.IdFuncionario, retorno.IdUsuario);
            Assert.Equal(CargoFuncionario.VENDEDOR, retorno.Cargo);
        }

        [Fact]
        public async Task Funcionario_EmpresaAtiva_DevolveEmpresaNaRespostaETokenComEmp()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Empresa operadora = EmpresaSemeada(repositorio, ativa: true, operadora: true, desativada: false);
            Funcionario funcionario = new Funcionario { Nome = "Ana Funcionaria", Cpf = CpfFuncionario, Matricula = "F-001", Cargo = CargoFuncionario.ADMINISTRADOR, Ativo = true, SenhaHash = GerarHash(SenhaFuncionario), IdEmpresa = operadora.IdEmpresa };
            repositorio.AdicionarFuncionario(funcionario);
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario));

            Assert.Equal(operadora.IdEmpresa, retorno.IdEmpresa);
            Assert.Equal("AutoVia", retorno.EmpresaNomeFantasia);
            Assert.True(retorno.EmpresaOperadora);
            JsonWebToken jwt = new JsonWebTokenHandler().ReadJsonWebToken(retorno.Token);
            Assert.Equal(operadora.IdEmpresa.ToString(), jwt.Claims.FirstOrDefault(claim => claim.Type == ConstantsValues.ClaimEmpresa)?.Value);
        }

        [Fact]
        public async Task Funcionario_EmpresaInativa_ComSenhaCorreta_RecusaComAMesmaMensagem()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Empresa empresa = EmpresaSemeada(repositorio, ativa: false, operadora: false, desativada: false);
            repositorio.AdicionarFuncionario(new Funcionario { Nome = "Ana", Cpf = CpfFuncionario, Matricula = "F-003", Cargo = CargoFuncionario.ADMINISTRADOR, Ativo = true, SenhaHash = GerarHash(SenhaFuncionario), IdEmpresa = empresa.IdEmpresa });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task Funcionario_EmpresaDesativada_ComSenhaCorreta_RecusaComAMesmaMensagem()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Empresa empresa = EmpresaSemeada(repositorio, ativa: true, operadora: false, desativada: true);
            repositorio.AdicionarFuncionario(new Funcionario { Nome = "Ana", Cpf = CpfFuncionario, Matricula = "F-004", Cargo = CargoFuncionario.ADMINISTRADOR, Ativo = true, SenhaHash = GerarHash(SenhaFuncionario), IdEmpresa = empresa.IdEmpresa });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task Cliente_NaoDevolveEmpresaNaResposta()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, StatusCadastro = StatusCadastroCliente.APROVADO, SenhaHash = GerarHash(SenhaCliente) });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));

            Assert.Null(retorno.IdEmpresa);
            Assert.Null(retorno.EmpresaNomeFantasia);
            Assert.Null(retorno.EmpresaOperadora);
        }

        [Theory]
        [InlineData(true, TipoFuncionario.AUTOVIA, true)]
        [InlineData(true, TipoFuncionario.LOCADORA, false)]
        [InlineData(false, TipoFuncionario.AUTOVIA, false)]
        [InlineData(false, TipoFuncionario.LOCADORA, false)]
        public async Task Funcionario_EquipeSuporteAutovia_SoDaOperadoraComTipoAutovia(bool operadora, TipoFuncionario tipo, bool esperado)
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Empresa empresa = EmpresaSemeada(repositorio, ativa: true, operadora: operadora, desativada: false);
            repositorio.AdicionarFuncionario(new Funcionario { Nome = "Ana Funcionaria", Cpf = CpfFuncionario, Matricula = "F-010", Cargo = CargoFuncionario.ADMINISTRADOR, Tipo = tipo, Ativo = true, SenhaHash = GerarHash(SenhaFuncionario), IdEmpresa = empresa.IdEmpresa });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario));

            Assert.Equal(esperado, retorno.EquipeSuporteAutovia);
        }

        [Fact]
        public async Task Cliente_EquipeSuporteAutovia_EhNulo()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, StatusCadastro = StatusCadastroCliente.APROVADO, SenhaHash = GerarHash(SenhaCliente) });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));

            Assert.Null(retorno.EquipeSuporteAutovia);
        }

        /// <summary>Cadastra uma empresa no fake com a situacao pedida e devolve a entidade com o id gerado.</summary>
        private static Empresa EmpresaSemeada(FakeAutenticacaoRepository repositorio, bool ativa, bool operadora, bool desativada)
        {
            Empresa empresa = new Empresa
            {
                RazaoSocial = "AutoVia (empresa inicial)",
                NomeFantasia = "AutoVia",
                Cnpj = "00000000000000",
                Ativo = ativa,
                Operadora = operadora
            };

            if (desativada)
            {
                empresa.Disable();
            }

            repositorio.AdicionarEmpresa(empresa);

            return empresa;
        }

        [Fact]
        public async Task Funcionario_Inativo_ComSenhaCorreta_Recusa()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarFuncionario(new Funcionario { Nome = "Ana", Cpf = CpfFuncionario, Matricula = "F-002", Cargo = CargoFuncionario.ATENDENTE, Ativo = false, SenhaHash = GerarHash(SenhaFuncionario) });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.FUNCIONARIO, CpfFuncionario, SenhaFuncionario)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task CpfNaoCadastrado_RecusaComMensagemPadraoESimulaVerificacao()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            FakeLogService log = new FakeLogService();
            SenhaHasherEspiao espiao = new SenhaHasherEspiao(new SenhaHasher(log));
            AutenticacaoService servico = CriarServico(repositorio, espiao, log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
            Assert.Equal(1, espiao.Simulacoes);
            Assert.Equal(0, espiao.Verificacoes);
        }

        [Fact]
        public async Task SenhaErrada_RecusaComAMesmaMensagem()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente) });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, "senha-errada")));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task ContaSemHashDeSenha_RecusaESimulaSemVerificar()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria", Cpf = CpfCliente, SenhaHash = null });
            FakeLogService log = new FakeLogService();
            SenhaHasherEspiao espiao = new SenhaHasherEspiao(new SenhaHasher(log));
            AutenticacaoService servico = CriarServico(repositorio, espiao, log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
            Assert.Equal(1, espiao.Simulacoes);
            Assert.Equal(0, espiao.Verificacoes);
        }

        [Fact]
        public async Task ClienteDesativado_TratadoComoInexistente()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            Cliente cliente = new Cliente { Nome = "Maria", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente) };
            cliente.Disable();
            repositorio.AdicionarCliente(cliente);
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task PerfilAusente_RecusaComAMesmaMensagem()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            UnauthorizedException excecao = await Assert.ThrowsAsync<UnauthorizedException>(() => servico.LoginAsync(Login(null, CpfCliente, SenhaCliente)));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        [Fact]
        public async Task FalhaDoBanco_NaoVira401_RegistraErroSemSenhaERelanca()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.ExcecaoAoBuscar = new InvalidOperationException("falha simulada do banco");
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);

            InvalidOperationException excecao = await Assert.ThrowsAsync<InvalidOperationException>(() => servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente)));

            Assert.Equal("falha simulada do banco", excecao.Message);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroAutenticar));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(SenhaCliente));
        }

        [Fact]
        public async Task Login_SemLembrar_ExpiraEm120Minutos()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.APROVADO });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);
            DateTime antes = DateTime.Now;

            ReturnLoginVO retorno = await servico.LoginAsync(Login(PerfilUsuario.CLIENTE, CpfCliente, SenhaCliente));
            DateTime depois = DateTime.Now;

            Assert.InRange(retorno.ExpiraEm, antes.AddMinutes(120).AddSeconds(-5), depois.AddMinutes(120).AddSeconds(5));
        }

        [Fact]
        public async Task Login_ComLembrar_ExpiraEm30DiasCorridos()
        {
            FakeAutenticacaoRepository repositorio = new FakeAutenticacaoRepository();
            repositorio.AdicionarCliente(new Cliente { Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.APROVADO });
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(repositorio, new SenhaHasher(log), log);
            DateTime antes = DateTime.Now;

            ReturnLoginVO retorno = await servico.LoginAsync(new LoginVO { Perfil = PerfilUsuario.CLIENTE, Cpf = CpfCliente, Senha = SenhaCliente, Lembrar = true });
            DateTime depois = DateTime.Now;

            Assert.InRange(retorno.ExpiraEm, antes.AddDays(30).AddSeconds(-5), depois.AddDays(30).AddSeconds(5));
        }

        [Fact]
        public void EmitirSessaoCliente_ComLembrar_ExpiraEm30Dias()
        {
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(new FakeAutenticacaoRepository(), new SenhaHasher(log), log);
            Cliente cliente = new Cliente { IdCliente = 5, Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = GerarHash(SenhaCliente), StatusCadastro = StatusCadastroCliente.PENDENTE };
            DateTime antes = DateTime.Now;

            ReturnLoginVO retorno = servico.EmitirSessaoCliente(cliente, true);
            DateTime depois = DateTime.Now;

            Assert.Equal(PerfilUsuario.CLIENTE, retorno.Perfil);
            Assert.Equal(5, retorno.IdUsuario);
            Assert.InRange(retorno.ExpiraEm, antes.AddDays(30).AddSeconds(-5), depois.AddDays(30).AddSeconds(5));
        }

        [Fact]
        public void EmitirSessaoCliente_SemSenhaCadastrada_RecusaComAMesmaMensagem()
        {
            FakeLogService log = new FakeLogService();
            AutenticacaoService servico = CriarServico(new FakeAutenticacaoRepository(), new SenhaHasher(log), log);
            Cliente cliente = new Cliente { IdCliente = 5, Nome = "Maria Cliente", Cpf = CpfCliente, SenhaHash = null };

            UnauthorizedException excecao = Assert.Throws<UnauthorizedException>(() => servico.EmitirSessaoCliente(cliente, false));

            Assert.Equal(ConstantsMessage.ErroCredenciaisInvalidas, excecao.Message);
        }

        /// <summary>Espiao do ISenhaHasher: conta as chamadas de verificacao e de simulacao, sem o custo do PBKDF2 na simulacao.</summary>
        private sealed class SenhaHasherEspiao : ISenhaHasher
        {
            private readonly SenhaHasher _real;

            public SenhaHasherEspiao(SenhaHasher real)
            {
                _real = real;
            }

            public int Verificacoes { get; private set; }

            public int Simulacoes { get; private set; }

            public string Hash(string senha)
            {
                return _real.Hash(senha);
            }

            public bool Verify(string senha, string senhaHash)
            {
                Verificacoes++;
                return _real.Verify(senha, senhaHash);
            }

            public void SimularVerificacao(string senha)
            {
                Simulacoes++;
            }
        }
    }
}
