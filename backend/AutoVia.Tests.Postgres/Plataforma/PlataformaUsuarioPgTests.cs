using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Provas da area da plataforma para usuarios em PostgreSQL real, por HTTP (banco descartavel). Cobre a busca de funcionarios de
    /// duas locadoras com a operadora fora (CPF, e-mail completo e nome), a cadeia da desativacao e da reativacao (login recusado,
    /// token antigo recusado, token novo aceito na hora depois de reativar), o ultimo administrador contando so a locadora do alvo,
    /// os vinculos do cliente em duas situacoes, a ordem estavel por nome e id com a ordem fisica contraria, e o 403 de outra locadora.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaUsuarioPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string NomeAcentuadoMaiusculas = "JOSÉ DA CONCEIÇÃO";
        private const string NomeAcentuadoMinusculas = "joão medeiros";
        private const string NomeParametroNome = "nome";
        private const string NomeParametroCpf = "cpf";
        private const string NomeParametroAgora = "agora";
        private const string CampoCargo = "cargo";
        private const string CampoAtivo = "ativo";
        private const string CampoIdCliente = "idCliente";
        private const string SqlExcluirFuncionario = "UPDATE funcionario SET disabled_at = @agora WHERE id_funcionario = @id";
        private const string SqlDesligarFuncionario = "UPDATE funcionario SET ativo = FALSE WHERE id_funcionario = @id";
        private const string SqlIdFuncionarioPorCpf = "SELECT id_funcionario FROM funcionario WHERE cpf = @cpf AND disabled_at IS NULL LIMIT 1";
        private const string SqlEmailCliente = "SELECT email FROM cliente WHERE id_cliente = @id";
        private const string CpfTresSituacoes = "11122233396";
        private const string NomeTresSituacoes = "Cliente Tres Situacoes";
        private const string CnpjLocadoraC = "11444777000161";
        private const string NomeLocadoraC = "Locadora Gama";
        private const string SqlDesativarEmpresa = "UPDATE empresa SET disabled_at = @agora WHERE id_empresa = @id";
        private const string SqlAtivoEmpresa = "SELECT ativo FROM empresa WHERE id_empresa = @id";
        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string CampoLocadoraAtiva = "locadoraAtiva";

        private const string RotaFuncionarios = "/api/plataforma/funcionarios";
        private const string RotaClientes = "/api/plataforma/clientes";
        private const string RotaBuscaFuncionarios = RotaFuncionarios + "/busca";
        private const string RotaBuscaClientes = RotaClientes + "/busca";
        private const string RotaVeiculos = "/api/veiculos";
        private const string RotaLogin = "/api/auth/login";
        private const string CpfAdminOperadora = "00000000191";
        private const string CpfAdminLocadoraA = "00000000353";
        private const string CpfClienteA1 = "39053344705";
        private const string CpfFuncionarioAlvo = "11122233396";
        private const string CpfFuncionarioB = "22233344455";
        private const string CpfAdminUnicoX = "33344455566";
        private const string CpfAdminExtraA = "77788899911";
        private const string NomeAdminExtraA = "Admin Extra Alfa";
        private const string NomeFuncionarioAlvo = "Zelia Ferreira Alvo";
        private const string NomeFuncionarioB = "Bento Oliveira Beta";
        private const string NomeOrdemRepetida = "Ordem Repetida Usuario";
        private const string NomeProvisorio = "Provisorio Usuario";
        private const string NomeLocadoraX = "Locadora Unica X";
        private const string CnpjLocadoraX = "77777777000177";
        private const string EmailFuncionarioAlvo = "zelia.alvo@alfa.example";
        private const int QuantidadeDeEmpates = 30;
        private const int TamanhoPaginaDaOrdem = 20;
        private const string CampoItens = "itens";
        private const string CampoTotal = "total";
        private const string CampoDetail = "detail";
        private const string CampoIdFuncionario = "idFuncionario";
        private const string CampoIdLocadora = "idLocadora";
        private const string CampoEmail = "email";
        private const string CampoEmailMascarado = "emailMascarado";
        private const string CampoVinculosAprovados = "vinculosAprovados";
        private const string CampoVinculosPendentes = "vinculosPendentes";
        private const string CampoVinculosRecusados = "vinculosRecusados";
        private const string NomeParametroId = "id";
        private const string NomeParametroEmail = "email";
        private const string SqlEmailFuncionario = "UPDATE funcionario SET email = @email WHERE id_funcionario = @id";
        private const string SqlNomeFuncionario = "UPDATE funcionario SET nome = @nome WHERE id_funcionario = @id";
        private const string SqlVinculosAprovados = "SELECT COUNT(*) FROM cliente_locadora WHERE id_cliente = @id AND status = 'APROVADO' AND disabled_at IS NULL";
        private const string SqlVinculosPendentes = "SELECT COUNT(*) FROM cliente_locadora WHERE id_cliente = @id AND status = 'PENDENTE' AND disabled_at IS NULL";
        private const string SqlVinculosRecusados = "SELECT COUNT(*) FROM cliente_locadora WHERE id_cliente = @id AND status = 'RECUSADO' AND disabled_at IS NULL";
        private const string SqlAtivoFuncionario = "SELECT ativo FROM funcionario WHERE id_funcionario = @id";
        private const string SqlIdOperadora = "SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1";

        /// <summary>Operadora fora da lista; busca por CPF, e-mail completo e nome achando funcionarios de duas locadoras; e-mail mascarado sem a busca pelo e-mail.</summary>
        [FatoPostgres]
        public async Task Buscas_FuncionariosDeDuasLocadoras_OperadoraFora_CpfEmailENome()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAlvo = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);
            int idB = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraB, CargoFuncionario.VENDEDOR, CpfFuncionarioB, NomeFuncionarioB);
            await cenario.ExecutarSqlAsync(SqlEmailFuncionario, new NpgsqlParameter(NomeParametroEmail, EmailFuncionarioAlvo), new NpgsqlParameter(NomeParametroId, idAlvo));

            using HttpResponseMessage aberta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { pagina = 1, tamanhoPagina = 20 });
            JsonElement corpoAberta = await ClienteHttp.LerJsonAsync(aberta);
            Assert.Equal(HttpStatusCode.OK, aberta.StatusCode);
            Assert.DoesNotContain(corpoAberta.GetProperty(CampoItens).EnumerateArray(), item => item.GetProperty(CampoIdLocadora).GetInt32() == idOperadora);

            using HttpResponseMessage porCpf = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = CpfFuncionarioB });
            JsonElement corpoCpf = await ClienteHttp.LerJsonAsync(porCpf);
            Assert.Equal(1, corpoCpf.GetProperty(CampoTotal).GetInt32());
            Assert.Equal(idB, corpoCpf.GetProperty(CampoItens)[0].GetProperty(CampoIdFuncionario).GetInt32());
            Assert.Equal(mundo.IdLocadoraB, corpoCpf.GetProperty(CampoItens)[0].GetProperty(CampoIdLocadora).GetInt32());

            using HttpResponseMessage porEmail = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = EmailFuncionarioAlvo });
            JsonElement itemEmail = (await ClienteHttp.LerJsonAsync(porEmail)).GetProperty(CampoItens)[0];
            Assert.Equal(EmailFuncionarioAlvo, itemEmail.GetProperty(CampoEmail).GetString());
            Assert.False(itemEmail.GetProperty(CampoEmailMascarado).GetBoolean());

            using HttpResponseMessage porNome = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = "zelia ferreira" });
            JsonElement itemNome = (await ClienteHttp.LerJsonAsync(porNome)).GetProperty(CampoItens)[0];
            Assert.Equal(idAlvo, itemNome.GetProperty(CampoIdFuncionario).GetInt32());
            Assert.True(itemNome.GetProperty(CampoEmailMascarado).GetBoolean());
            Assert.NotEqual(EmailFuncionarioAlvo, itemNome.GetProperty(CampoEmail).GetString());
        }

        /// <summary>Desativar: login recusado e token antigo recusado; reativar: login volta e o token novo vale na hora numa rota autenticada.</summary>
        [FatoPostgres]
        public async Task DesativarEReativar_LoginRecusadoETokenNovoValeNaHoraDepoisDeReativar()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAlvo = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);
            string tokenAntigo = await ClienteHttp.LoginFuncionarioAsync(http, CpfFuncionarioAlvo, Semente.SenhaDeTeste);
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenAntigo, null)).StatusCode);

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idAlvo + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);
            Assert.False(await AtivoDoFuncionarioAsync(cenario, idAlvo));

            using HttpResponseMessage loginRecusado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaLogin, null, new { perfil = ClienteHttp.PerfilFuncionario, cpf = CpfFuncionarioAlvo, senha = Semente.SenhaDeTeste, lembrar = false });
            Assert.Equal(HttpStatusCode.Unauthorized, loginRecusado.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenAntigo, null)).StatusCode);

            using HttpResponseMessage reativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idAlvo + "/situacao", tokenOperadora, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, reativar.StatusCode);
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idAlvo));

            string tokenNovo = await ClienteHttp.LoginFuncionarioAsync(http, CpfFuncionarioAlvo, Semente.SenhaDeTeste);
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenNovo, null)).StatusCode);
        }

        /// <summary>Ultimo administrador: a locadora X tem um so administrador ativo e a locadora de seed tem outros; desativar responde 409 (conta so a locadora do alvo).</summary>
        [FatoPostgres]
        public async Task UltimoAdministrador_409_ContaSoALocadoraDoAlvo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idLocadoraX = await CriarLocadoraAsync(cenario, CnpjLocadoraX, NomeLocadoraX);
            int idAdminX = await CriarFuncionarioAsync(cenario, idLocadoraX, CargoFuncionario.ADMINISTRADOR, CpfAdminUnicoX, "Admin Unico X");
            await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ADMINISTRADOR, CpfAdminExtraA, NomeAdminExtraA);

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idAdminX + "/situacao", tokenOperadora, new { ativo = false });

            Assert.Equal(HttpStatusCode.Conflict, desativar.StatusCode);
            Assert.Equal(ConstantsMessage.ErroEquipeUltimoAdministrador, (await ClienteHttp.LerJsonAsync(desativar)).GetProperty(CampoDetail).GetString());
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idAdminX));
        }

        /// <summary>Vinculos do cliente em duas situacoes: as tres contagens batem com o SQL direto.</summary>
        [FatoPostgres]
        public async Task BuscaDeClientes_TresContagensBatemComOBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage busca = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaClientes, tokenOperadora, new { termo = CpfClienteA1 });
            JsonElement corpo = await ClienteHttp.LerJsonAsync(busca);

            Assert.Equal(HttpStatusCode.OK, busca.StatusCode);
            JsonElement cliente = corpo.GetProperty(CampoItens)[0];
            Assert.Equal(await ContarAsync(cenario, SqlVinculosAprovados, mundo.IdClienteA1), cliente.GetProperty(CampoVinculosAprovados).GetInt32());
            Assert.Equal(await ContarAsync(cenario, SqlVinculosPendentes, mundo.IdClienteA1), cliente.GetProperty(CampoVinculosPendentes).GetInt32());
            Assert.Equal(await ContarAsync(cenario, SqlVinculosRecusados, mundo.IdClienteA1), cliente.GetProperty(CampoVinculosRecusados).GetInt32());
        }

        /// <summary>Ordem estavel por nome e id, em paginas de 1, com a ordem fisica contraria (a linha de id menor recebe nome provisorio e depois o nome repetido por UPDATE).</summary>
        [FatoPostgres]
        public async Task Ordem_PorNomeEId_PaginasDeUmSaemEmOrdemSemRepetir()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            List<int> idsCriados = new List<int>();

            for (int indice = 0; indice < QuantidadeDeEmpates; indice++)
            {
                string cpfEmpate = "9" + (indice + 1).ToString("D10");
                idsCriados.Add(await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, cpfEmpate, NomeProvisorio + " " + indice.ToString("D2")));
            }

            for (int indice = idsCriados.Count - 1; indice >= 0; indice--)
            {
                await cenario.ExecutarSqlAsync(SqlNomeFuncionario, new NpgsqlParameter("nome", NomeOrdemRepetida), new NpgsqlParameter(NomeParametroId, idsCriados[indice]));
            }

            List<int> ids = new List<int>();

            for (int pagina = 1; pagina <= 2; pagina++)
            {
                using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = "ordem repetida", pagina, tamanhoPagina = TamanhoPaginaDaOrdem });
                JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

                foreach (JsonElement item in corpo.GetProperty(CampoItens).EnumerateArray())
                {
                    ids.Add(item.GetProperty(CampoIdFuncionario).GetInt32());
                }
            }

            Assert.Equal(idsCriados.OrderBy(id => id).ToList(), ids);
        }

        /// <summary>Administrador de OUTRA locadora recebe 403 na busca e na troca; sem token, 401.</summary>
        [FatoPostgres]
        public async Task AdministradorDeOutraLocadora_403_SemTokenIsso401()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAdminA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdminLocadoraA, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage busca = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenAdminA, new { });
            using HttpResponseMessage clientes = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaClientes, tokenAdminA, new { termo = NomeFuncionarioAlvo });
            using HttpResponseMessage semToken = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, null, new { });

            Assert.Equal(HttpStatusCode.Forbidden, busca.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, clientes.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, semToken.StatusCode);
        }

        /// <summary>
        /// Cliente com vinculos EXPLICITOS em tres locadoras e tres situacoes (APROVADO na A, PENDENTE na B, RECUSADO na C): a busca
        /// por CPF tem de devolver 1 aprovado, 1 pendente e 1 recusado, cada um na sua contagem.
        /// </summary>
        [FatoPostgres]
        public async Task Busca_ClienteComVinculosEmTresSituacoes_ConfereAsTresContagens()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            DateTime agora = cenario.Relogio.Agora;
            int idCliente;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idCliente = await Semente.ClienteAprovadoAsync(db, mundo.IdLocadoraA, CpfTresSituacoes, NomeTresSituacoes, Semente.HashSenha(hasher), agora);
                int idLocadoraC = await Semente.EmpresaAsync(db, CnpjLocadoraC, NomeLocadoraC, agora);

                db.ClientesLocadoras.Add(new ClienteLocadora
                {
                    IdCliente = idCliente,
                    IdEmpresa = mundo.IdLocadoraB,
                    Status = StatusCadastroCliente.PENDENTE,
                    DataSolicitacao = agora,
                    CreatedAt = agora,
                    UpdatedAt = agora
                });
                db.ClientesLocadoras.Add(new ClienteLocadora
                {
                    IdCliente = idCliente,
                    IdEmpresa = idLocadoraC,
                    Status = StatusCadastroCliente.RECUSADO,
                    DataSolicitacao = agora,
                    DataVerificacao = agora,
                    CreatedAt = agora,
                    UpdatedAt = agora
                });
                await db.SaveChangesAsync();
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaClientes, tokenOperadora, new { termo = CpfTresSituacoes });
            JsonElement item = (await ClienteHttp.LerJsonAsync(resposta)).GetProperty(CampoItens)[0];

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(idCliente, item.GetProperty("idCliente").GetInt32());
            Assert.Equal(1, item.GetProperty(CampoVinculosAprovados).GetInt32());
            Assert.Equal(1, item.GetProperty(CampoVinculosPendentes).GetInt32());
            Assert.Equal(1, item.GetProperty(CampoVinculosRecusados).GetInt32());
        }

        /// <summary>PATCH no administrador da propria operadora e num funcionario de locadora com exclusao logica: 404, e o ativo do banco fica intacto.</summary>
        [FatoPostgres]
        public async Task PatchNaOperadoraEEmFuncionarioExcluido_404_AtivoIntacto()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAdminOperadora = await IdDoFuncionarioPorCpfAsync(cenario, CpfAdminOperadora);
            int idExcluido = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);
            await cenario.ExecutarSqlAsync(SqlExcluirFuncionario, new NpgsqlParameter(NomeParametroId, idExcluido), new NpgsqlParameter(NomeParametroAgora, cenario.Relogio.Agora));

            using HttpResponseMessage propriaOperadora = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idAdminOperadora + "/situacao", tokenOperadora, new { ativo = false });
            using HttpResponseMessage excluido = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idExcluido + "/situacao", tokenOperadora, new { ativo = false });

            Assert.Equal(HttpStatusCode.NotFound, propriaOperadora.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, excluido.StatusCode);
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idAdminOperadora));
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idExcluido));
        }

        /// <summary>Locadora com exclusao logica (empresa.disabled_at): o funcionario dela nao aparece na busca e o PATCH de situacao responde 404, com o ativo do banco intacto.</summary>
        [FatoPostgres]
        public async Task LocadoraComExclusaoLogica_FuncionarioSumidoEPatch404_AtivoIntacto()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idFuncionario = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);
            await cenario.ExecutarSqlAsync(SqlDesativarEmpresa, new NpgsqlParameter(NomeParametroId, mundo.IdLocadoraA), new NpgsqlParameter(NomeParametroAgora, cenario.Relogio.Agora));

            using HttpResponseMessage busca = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = CpfFuncionarioAlvo });
            using HttpResponseMessage patch = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idFuncionario + "/situacao", tokenOperadora, new { ativo = false });
            JsonElement corpoBusca = await ClienteHttp.LerJsonAsync(busca);

            Assert.Equal(HttpStatusCode.OK, busca.StatusCode);
            Assert.Equal(0, corpoBusca.GetProperty(CampoTotal).GetInt32());
            Assert.Equal(HttpStatusCode.NotFound, patch.StatusCode);
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idFuncionario));
        }

        /// <summary>Funcionario de locadora desativada pela API: a busca o traz com locadoraAtiva falso; o PATCH de situacao responde 204 nas duas vezes (desativar e reativar); funcionario.ativo acompanha; empresa.ativo continua falso.</summary>
        [FatoPostgres]
        public async Task FuncionarioDeLocadoraDesativada_AparecaComLocadoraAtivaFalsoEPatchResponde204()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idLocadora = mundo.IdLocadoraA;
            int idFuncionario = await CriarFuncionarioAsync(cenario, idLocadora, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);

            using HttpResponseMessage desativarLocadora = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + idLocadora + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativarLocadora.StatusCode);
            Assert.False(await EmpresaAtivaAsync(cenario, idLocadora));

            using HttpResponseMessage busca = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = CpfFuncionarioAlvo });
            JsonElement item = (await ClienteHttp.LerJsonAsync(busca)).GetProperty(CampoItens)[0];
            Assert.Equal(HttpStatusCode.OK, busca.StatusCode);
            Assert.Equal(idFuncionario, item.GetProperty("idFuncionario").GetInt32());
            Assert.False(item.GetProperty(CampoLocadoraAtiva).GetBoolean());

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idFuncionario + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);
            Assert.False(await AtivoDoFuncionarioAsync(cenario, idFuncionario));

            using HttpResponseMessage reativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaFuncionarios + "/" + idFuncionario + "/situacao", tokenOperadora, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, reativar.StatusCode);
            Assert.True(await AtivoDoFuncionarioAsync(cenario, idFuncionario));

            Assert.False(await EmpresaAtivaAsync(cenario, idLocadora));
        }

        private static async Task<bool> EmpresaAtivaAsync(CenarioPostgres cenario, int idEmpresa)
        {
            bool? ativo = await cenario.ConsultarEscalarAsync<bool>(SqlAtivoEmpresa, new NpgsqlParameter(NomeParametroId, idEmpresa));

            return ativo ?? false;
        }

        /// <summary>Busca pelo CPF do administrador da operadora: a operadora nao aparece, total zero.</summary>
        [FatoPostgres]
        public async Task BuscaPeloCpfDoAdministradorDaOperadora_TotalZero()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { termo = CpfAdminOperadora });
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(0, corpo.GetProperty(CampoTotal).GetInt32());
        }

        /// <summary>Filtros da busca de funcionarios (locadora, cargo e situacao) e idLocadora igual ao da operadora devolvendo zero.</summary>
        [FatoPostgres]
        public async Task BuscaDeFuncionarios_FiltrosDeLocadoraCargoEAtivo_EOperadoraDaZero()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idAtivo = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeFuncionarioAlvo);
            int idInativo = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraB, CargoFuncionario.VENDEDOR, CpfFuncionarioB, NomeFuncionarioB);
            await cenario.ExecutarSqlAsync(SqlDesligarFuncionario, new NpgsqlParameter(NomeParametroId, idInativo));

            using HttpResponseMessage porLocadora = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { idLocadora = mundo.IdLocadoraA });
            JsonElement itensLocadora = (await ClienteHttp.LerJsonAsync(porLocadora)).GetProperty(CampoItens);
            Assert.True(TodosCom(itensLocadora, item => item.GetProperty(CampoIdLocadora).GetInt32() == mundo.IdLocadoraA));
            Assert.True(ContemId(itensLocadora, idAtivo));

            using HttpResponseMessage porCargo = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { cargo = "VENDEDOR" });
            JsonElement itensCargo = (await ClienteHttp.LerJsonAsync(porCargo)).GetProperty(CampoItens);
            Assert.True(TodosCom(itensCargo, item => item.GetProperty(CampoCargo).GetString() == "VENDEDOR"));
            Assert.True(ContemId(itensCargo, idInativo));

            using HttpResponseMessage porAtivo = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { ativo = false });
            JsonElement itensAtivo = (await ClienteHttp.LerJsonAsync(porAtivo)).GetProperty(CampoItens);
            Assert.True(TodosCom(itensAtivo, item => item.GetProperty(CampoAtivo).GetBoolean() == false));
            Assert.True(ContemId(itensAtivo, idInativo));
            Assert.False(ContemId(itensAtivo, idAtivo));

            using HttpResponseMessage operadora = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaFuncionarios, tokenOperadora, new { idLocadora = idOperadora });
            Assert.Equal(0, (await ClienteHttp.LerJsonAsync(operadora)).GetProperty(CampoTotal).GetInt32());
        }

        /// <summary>Nome acentuado guardado em maiusculas e achado em minusculas (e o contrario); % e _ dentro do termo sao texto literal.</summary>
        [FatoPostgres]
        public async Task BuscaPorNome_AcentuadoEmCaixaTrocada_ECuringasComoTextoLiteral()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await PreCondicaoIdioma.ExigirIdiomaQueConverteAcentosAsync(cenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idMaiusculas = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfFuncionarioAlvo, NomeAcentuadoMaiusculas);
            int idMinusculas = await CriarFuncionarioAsync(cenario, mundo.IdLocadoraB, CargoFuncionario.VENDEDOR, CpfFuncionarioB, NomeAcentuadoMinusculas);
            await cenario.ExecutarSqlAsync(SqlNomeFuncionario, new NpgsqlParameter(NomeParametroNome, NomeAcentuadoMaiusculas), new NpgsqlParameter(NomeParametroId, idMaiusculas));
            await cenario.ExecutarSqlAsync(SqlNomeFuncionario, new NpgsqlParameter(NomeParametroNome, NomeAcentuadoMinusculas), new NpgsqlParameter(NomeParametroId, idMinusculas));

            JsonElement emMinusculas = await BuscarAsync(http, tokenOperadora, new { termo = "josé da conceição" });
            Assert.Equal(1, emMinusculas.GetProperty(CampoTotal).GetInt32());
            Assert.Equal(idMaiusculas, emMinusculas.GetProperty(CampoItens)[0].GetProperty(CampoIdFuncionario).GetInt32());

            JsonElement emMaiusculas = await BuscarAsync(http, tokenOperadora, new { termo = "JOÃO MEDEIROS" });
            Assert.Equal(1, emMaiusculas.GetProperty(CampoTotal).GetInt32());
            Assert.Equal(idMinusculas, emMaiusculas.GetProperty(CampoItens)[0].GetProperty(CampoIdFuncionario).GetInt32());

            JsonElement percentual = await BuscarAsync(http, tokenOperadora, new { termo = "josé%" });
            Assert.Equal(0, percentual.GetProperty(CampoTotal).GetInt32());

            JsonElement sublinhado = await BuscarAsync(http, tokenOperadora, new { termo = "josé_da" });
            Assert.Equal(0, sublinhado.GetProperty(CampoTotal).GetInt32());
        }

        /// <summary>Cliente que existe: pelo nome responde 400 com a frase de cliente (sem repetir o nome); pelo CPF e pelo e-mail continua achando.</summary>
        [FatoPostgres]
        public async Task BuscaDeClientes_PeloNomeRespode400_PeloCpfEPeloEmailAcha()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            int idCliente;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idCliente = await Semente.ClienteAprovadoAsync(db, mundo.IdLocadoraA, CpfTresSituacoes, NomeTresSituacoes, Semente.HashSenha(hasher), cenario.Relogio.Agora);
            }

            string? emailCliente = await cenario.ConsultarEscalarAsync<string>(SqlEmailCliente, new NpgsqlParameter(NomeParametroId, idCliente));

            using HttpResponseMessage porNome = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaBuscaClientes, tokenOperadora, new { termo = NomeTresSituacoes });
            string corpoNome = await porNome.Content.ReadAsStringAsync();
            Assert.Equal(HttpStatusCode.BadRequest, porNome.StatusCode);
            Assert.Equal(ConstantsMessage.ErroPlataformaBuscaClienteTermoInvalido, JsonSerializer.Deserialize<JsonElement>(corpoNome).GetProperty(CampoDetail).GetString());
            Assert.DoesNotContain(NomeTresSituacoes, corpoNome);

            JsonElement porCpf = await BuscarAsync(http, tokenOperadora, new { termo = CpfTresSituacoes }, clientes: true);
            Assert.Equal(idCliente, porCpf.GetProperty(CampoItens)[0].GetProperty(CampoIdCliente).GetInt32());

            JsonElement porEmail = await BuscarAsync(http, tokenOperadora, new { termo = emailCliente }, clientes: true);
            Assert.Equal(idCliente, porEmail.GetProperty(CampoItens)[0].GetProperty(CampoIdCliente).GetInt32());
        }

        private static async Task<JsonElement> BuscarAsync(HttpClient http, string token, object corpo, bool clientes = false)
        {
            string rota = clientes ? RotaBuscaClientes : RotaBuscaFuncionarios;
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, rota, token, corpo);

            return await ClienteHttp.LerJsonAsync(resposta);
        }

        private static bool TodosCom(JsonElement itens, Func<JsonElement, bool> condicao)
        {
            return itens.EnumerateArray().All(condicao);
        }

        private static bool ContemId(JsonElement itens, int idFuncionario)
        {
            return itens.EnumerateArray().Any(item => item.GetProperty(CampoIdFuncionario).GetInt32() == idFuncionario);
        }

        private static async Task<int> IdDoFuncionarioPorCpfAsync(CenarioPostgres cenario, string cpf)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>(SqlIdFuncionarioPorCpf, new NpgsqlParameter(NomeParametroCpf, cpf));

            return id ?? 0;
        }

        /// <summary>Cria um funcionario da locadora com senha de teste e devolve o id.</summary>
        private static async Task<int> CriarFuncionarioAsync(CenarioPostgres cenario, int idLocadora, CargoFuncionario cargo, string cpf, string nome)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();

            return await Semente.FuncionarioAsync(db, idLocadora, cargo, cpf, nome, Semente.HashSenha(hasher), cenario.Relogio.Agora);
        }

        private static async Task<int> CriarLocadoraAsync(CenarioPostgres cenario, string cnpj, string nome)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.EmpresaAsync(db, cnpj, nome, cenario.Relogio.Agora);
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>(SqlIdOperadora);

            return id ?? 0;
        }

        private static async Task<bool> AtivoDoFuncionarioAsync(CenarioPostgres cenario, int idFuncionario)
        {
            bool? ativo = await cenario.ConsultarEscalarAsync<bool>(SqlAtivoFuncionario, new NpgsqlParameter(NomeParametroId, idFuncionario));

            return ativo ?? false;
        }

        private static async Task<int> ContarAsync(CenarioPostgres cenario, string sql, int idCliente)
        {
            long? total = await cenario.ConsultarEscalarAsync<long>(sql, new NpgsqlParameter(NomeParametroId, idCliente));

            return (int)(total ?? 0);
        }
    }
}
