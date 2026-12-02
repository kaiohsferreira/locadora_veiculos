using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Provas da area da plataforma de locadoras em PostgreSQL real, por HTTP (servidor do cenario, banco descartavel). Cobre as
    /// contagens das duas locadoras sem mistura (conferidas por SQL direto), a operadora fora da lista e com 404 e 409, a cadeia
    /// da desativacao (login recusado, token antigo recusado, veiculos fora da busca e do catalogo, cidade fora da lista, reserva
    /// nova com 404, locacao em andamento preservada em "Minhas locacoes"), a reativacao, o DisabledAt e os status que nao mudam,
    /// o 401 e o 403 nas tres rotas e a ordem estavel da lista por nome e id com a ordem fisica contraria.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaLocadoraPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string RotaDisponiveis = "/api/veiculos/disponiveis?dataRetirada=2026-12-05&dataDevolucao=2026-12-08";
        private const string RotaCatalogo = "/api/veiculos/a-venda";
        private const string RotaCidades = "/api/empresas/cidades";
        private const string RotaMinhas = "/api/locacoes/minhas";
        private const string RotaReservas = "/api/reservas";
        private const string RotaVeiculos = "/api/veiculos";
        private const string RotaLogin = "/api/auth/login";
        private const string CpfAdminOperadora = "00000000191";
        private const string CpfAdminLocadoraA = "00000000353";
        private const string CpfClienteA1 = "39053344705";
        private const string CidadeRotulo = "Curitiba";
        private const string CampoItens = "itens";
        private const string CampoTotal = "total";
        private const string CampoDetail = "detail";
        private const string CampoIdEmpresa = "idEmpresa";
        private const string CampoIdLocacao = "idLocacao";
        private const string CampoCidade = "cidade";
        private const string CampoNomeFantasia = "nomeFantasia";
        private const string CampoAtivo = "ativo";
        private const string CampoTotalVeiculos = "totalVeiculos";
        private const string CampoTotalFuncionariosAtivos = "totalFuncionariosAtivos";
        private const string CampoTotalFuncionariosInativos = "totalFuncionariosInativos";
        private const string CampoTotalClientesAprovados = "totalClientesAprovados";
        private const string CampoTotalReservasAbertas = "totalReservasAbertas";
        private const string CampoTotalLocacoesAbertas = "totalLocacoesAbertas";
        private const string NomeDuplicado = "Ordem Repetida";
        private const string NomeProvisorio = "Provisoria";
        private const string CnpjOrdemA = "55555555000155";
        private const string CnpjOrdemB = "66666666000166";
        private const string CpfInativoA = "11122233396";
        private const string SqlRenomearEmpresa = "UPDATE empresa SET nome_fantasia = @nome WHERE id_empresa = @id";
        private const string SqlCidade = "UPDATE empresa SET cidade = @cidade WHERE id_empresa = @id";
        private const string SqlInativarFuncionario = "UPDATE funcionario SET ativo = FALSE WHERE id_funcionario = @id";
        private const string SqlDisabledAt = "SELECT disabled_at IS NULL FROM empresa WHERE id_empresa = @id";
        private const string SqlAtivoEmpresa = "SELECT ativo FROM empresa WHERE id_empresa = @id";
        private const string SqlStatusLocacao = "SELECT status FROM locacao WHERE id_locacao = @id";
        private const string SqlContarReservas = "SELECT COUNT(*) FROM reserva WHERE disabled_at IS NULL";
        private const string SqlContarVendas = "SELECT COUNT(*) FROM venda WHERE disabled_at IS NULL";
        private const string SqlVeiculosA = "SELECT COUNT(*) FROM veiculo WHERE id_empresa = @id AND disabled_at IS NULL";
        private const string SqlFuncionariosAtivosA = "SELECT COUNT(*) FROM funcionario WHERE id_empresa = @id AND disabled_at IS NULL AND ativo = TRUE";
        private const string SqlFuncionariosInativosA = "SELECT COUNT(*) FROM funcionario WHERE id_empresa = @id AND disabled_at IS NULL AND ativo = FALSE";
        private const string SqlVinculosA = "SELECT COUNT(*) FROM cliente_locadora WHERE id_empresa = @id AND status = 'APROVADO' AND disabled_at IS NULL";
        private const string SqlReservasAbertasA = "SELECT COUNT(*) FROM reserva r JOIN veiculo v ON v.id_veiculo = r.id_veiculo WHERE v.id_empresa = @id AND r.status IN ('ATIVA', 'CONFIRMADA') AND r.disabled_at IS NULL";
        private const string SqlLocacoesAbertasA = "SELECT COUNT(*) FROM locacao l JOIN veiculo v ON v.id_veiculo = l.id_veiculo WHERE v.id_empresa = @id AND l.status IN ('EM_ANDAMENTO', 'ATRASADA') AND l.disabled_at IS NULL";
        private const string SqlVeiculosB = "SELECT COUNT(*) FROM veiculo WHERE id_empresa = @id AND disabled_at IS NULL";
        private const string NomeParametroId = "id";
        private const string NomeParametroNome = "nome";
        private const string NomeParametroCidade = "cidade";
        private const string NomeParametroIdLocacao = "id";

        /// <summary>Duas locadoras com dados: as contagens da lista e do detalhe batem com o SQL direto e nao se misturam; a operadora nao aparece.</summary>
        [FatoPostgres]
        public async Task DuasLocadoras_ContagensBatemComOBancoENaoSeMisturam_OperadoraFicaFora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            await CriarDadosDasLocadorasAsync(cenario, mundo);

            using HttpResponseMessage lista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "?tamanhoPagina=100", tokenOperadora, null);
            JsonElement corpoLista = await ClienteHttp.LerJsonAsync(lista);
            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            Assert.DoesNotContain(corpoLista.GetProperty(CampoItens).EnumerateArray(), item => item.GetProperty(CampoIdEmpresa).GetInt32() == idOperadora);

            JsonElement linhaA = ItemComId(corpoLista, mundo.IdLocadoraA);
            JsonElement linhaB = ItemComId(corpoLista, mundo.IdLocadoraB);
            Assert.Equal(await SqlAsync(cenario, SqlVeiculosA, mundo.IdLocadoraA), linhaA.GetProperty(CampoTotalVeiculos).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlFuncionariosAtivosA, mundo.IdLocadoraA), linhaA.GetProperty(CampoTotalFuncionariosAtivos).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlVeiculosB, mundo.IdLocadoraB), linhaB.GetProperty(CampoTotalVeiculos).GetInt32());
            Assert.NotEqual(linhaA.GetProperty(CampoTotalVeiculos).GetInt32(), linhaB.GetProperty(CampoTotalVeiculos).GetInt32());

            using HttpResponseMessage detalheA = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "/" + mundo.IdLocadoraA, tokenOperadora, null);
            JsonElement corpoA = await ClienteHttp.LerJsonAsync(detalheA);
            Assert.Equal(HttpStatusCode.OK, detalheA.StatusCode);
            Assert.Equal(await SqlAsync(cenario, SqlVeiculosA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalVeiculos).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlFuncionariosAtivosA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalFuncionariosAtivos).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlFuncionariosInativosA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalFuncionariosInativos).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlVinculosA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalClientesAprovados).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlReservasAbertasA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalReservasAbertas).GetInt32());
            Assert.Equal(await SqlAsync(cenario, SqlLocacoesAbertasA, mundo.IdLocadoraA), corpoA.GetProperty(CampoTotalLocacoesAbertas).GetInt32());
            Assert.Equal(1, corpoA.GetProperty(CampoTotalFuncionariosInativos).GetInt32());
        }

        /// <summary>Operadora: 404 no detalhe, 409 no PATCH, e o campo Ativo continua verdadeiro no banco.</summary>
        [FatoPostgres]
        public async Task Operadora_404NoDetalhe_409NoPatch_AtivoContinuaVerdadeiro()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage detalhe = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "/" + idOperadora, tokenOperadora, null);
            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + idOperadora + "/situacao", tokenOperadora, new { ativo = false });
            using HttpResponseMessage reativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + idOperadora + "/situacao", tokenOperadora, new { ativo = true });

            Assert.Equal(HttpStatusCode.NotFound, detalhe.StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, desativar.StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, reativar.StatusCode);
            JsonElement problema = await ClienteHttp.LerJsonAsync(desativar);
            Assert.Equal(ConstantsMessage.ErroPlataformaOperadoraNaoDesativa, problema.GetProperty(CampoDetail).GetString());
            Assert.True(await ConsultarAtivoAsync(cenario, idOperadora));
        }

        /// <summary>Desativar a locadora A: a cadeia inteira cai (login, token antigo, busca, catalogo, cidade, reserva nova) e a locacao em andamento continua em "Minhas locacoes".</summary>
        [FatoPostgres]
        public async Task DesativarLocadora_CadeiaCaiEMinhasLocacoesContinuaMostrandoAFuncionandoNaReativacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            await CriarDadosDasLocadorasAsync(cenario, mundo);
            int idVeiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9401), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idLocacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 41, mundo.IdClienteA1, mundo.IdVendedorA);
            await cenario.ExecutarSqlAsync(SqlCidade, new NpgsqlParameter(NomeParametroCidade, CidadeRotulo), new NpgsqlParameter(NomeParametroId, mundo.IdLocadoraA));

            string tokenVendedorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenClienteA1 = await ClienteHttp.LoginClienteAsync(http, CpfClienteA1, Semente.SenhaDeTeste);
            int totalDisponiveisAntes = await TotalAsync(http, RotaDisponiveis, null);
            int totalCatalogoAntes = await TotalAsync(http, RotaCatalogo, null);
            bool cidadeAntes = await CidadeNaListaAsync(http, CidadeRotulo);
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenVendedorA, null)).StatusCode);
            using HttpResponseMessage reservaAntesDaDesativacao = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaReservas, tokenClienteA1, new { idVeiculo = idVeiculoA, dataRetirada = "2026-12-05", dataDevolucao = "2026-12-08" });
            Assert.True(reservaAntesDaDesativacao.IsSuccessStatusCode);
            long reservasAntes = await cenario.ConsultarEscalarAsync<long>(SqlContarReservas);
            long vendasAntes = await cenario.ConsultarEscalarAsync<long>(SqlContarVendas);
            string statusLocacaoAntes = await cenario.ConsultarEscalarAsync<string>(SqlStatusLocacao, new NpgsqlParameter(NomeParametroIdLocacao, idLocacaoA)) ?? string.Empty;

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraA + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);

            using HttpResponseMessage loginRecusado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaLogin, null, new { perfil = ClienteHttp.PerfilFuncionario, cpf = Semente.CpfVendedorA, senha = Semente.SenhaDeTeste, lembrar = false });
            using HttpResponseMessage loginSenhaErrada = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaLogin, null, new { perfil = ClienteHttp.PerfilFuncionario, cpf = Semente.CpfVendedorA, senha = "senha-errada-2026", lembrar = false });
            Assert.Equal(HttpStatusCode.Unauthorized, loginRecusado.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, loginSenhaErrada.StatusCode);
            JsonElement corpoRecusado = await ClienteHttp.LerJsonAsync(loginRecusado);
            JsonElement corpoSenhaErrada = await ClienteHttp.LerJsonAsync(loginSenhaErrada);
            Assert.Equal(corpoSenhaErrada.GetProperty(CampoDetail).GetString(), corpoRecusado.GetProperty(CampoDetail).GetString());

            using HttpResponseMessage tokenAntigo = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenVendedorA, null);
            Assert.Equal(HttpStatusCode.Unauthorized, tokenAntigo.StatusCode);

            Assert.True(totalDisponiveisAntes > await TotalAsync(http, RotaDisponiveis, null));
            Assert.True(totalCatalogoAntes > await TotalAsync(http, RotaCatalogo, null));
            Assert.True(cidadeAntes);
            Assert.False(await CidadeNaListaAsync(http, CidadeRotulo));

            Assert.False(await ConsultarAtivoAsync(cenario, mundo.IdLocadoraA));

            using HttpResponseMessage minhas = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaMinhas, tokenClienteA1, null);
            JsonElement corpoMinhas = await ClienteHttp.LerJsonAsync(minhas);
            Assert.Equal(HttpStatusCode.OK, minhas.StatusCode);
            Assert.Contains(corpoMinhas.GetProperty(CampoItens).EnumerateArray(), item => item.GetProperty(CampoIdLocacao).GetInt32() == idLocacaoA);

            using HttpResponseMessage reservaNova = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaReservas, tokenClienteA1, new { idVeiculo = idVeiculoA, dataRetirada = "2026-12-05", dataDevolucao = "2026-12-08" });
            Assert.Equal(HttpStatusCode.NotFound, reservaNova.StatusCode);

            Assert.Equal(reservasAntes, await cenario.ConsultarEscalarAsync<long>(SqlContarReservas));
            Assert.Equal(vendasAntes, await cenario.ConsultarEscalarAsync<long>(SqlContarVendas));
            Assert.Equal(statusLocacaoAntes, await cenario.ConsultarEscalarAsync<string>(SqlStatusLocacao, new NpgsqlParameter(NomeParametroIdLocacao, idLocacaoA)));
            Assert.True(await DisabledAtNuloAsync(cenario, mundo.IdLocadoraA));
        }

        /// <summary>Reativar a locadora A: login volta, veiculos voltam a busca e ao catalogo, a cidade volta, o token antigo volta a valer.</summary>
        [FatoPostgres]
        public async Task ReativarLocadora_LoginVoltaEVeiculosVoltam()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            await CriarDadosDasLocadorasAsync(cenario, mundo);
            await cenario.ExecutarSqlAsync(SqlCidade, new NpgsqlParameter(NomeParametroCidade, CidadeRotulo), new NpgsqlParameter(NomeParametroId, mundo.IdLocadoraA));
            string tokenVendedorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            int totalDisponiveisAntes = await TotalAsync(http, RotaDisponiveis, null);

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraA + "/situacao", tokenOperadora, new { ativo = false });
            using HttpResponseMessage reativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraA + "/situacao", tokenOperadora, new { ativo = true });

            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, reativar.StatusCode);
            Assert.True(await ConsultarAtivoAsync(cenario, mundo.IdLocadoraA));
            Assert.True(await DisabledAtNuloAsync(cenario, mundo.IdLocadoraA));
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenVendedorA, null)).StatusCode);
            Assert.Equal(totalDisponiveisAntes, await TotalAsync(http, RotaDisponiveis, null));
            Assert.True(await CidadeNaListaAsync(http, CidadeRotulo));
            // Comportamento conhecido, registrado como risco aceito nos contratos: reativar nao revoga o token ja emitido (o corte e
            // pelo estado da conta, como na tela Equipe). Quem desativou por suspeita de token roubado reativa e pede para a pessoa redefinir a senha logo em seguida.
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, tokenVendedorA, null)).StatusCode);
            string novoToken = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            Assert.False(string.IsNullOrEmpty(novoToken));
            Assert.Equal(HttpStatusCode.OK, (await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVeiculos, novoToken, null)).StatusCode);
        }

        /// <summary>Administrador de OUTRA locadora recebe 403 nas tres rotas; sem token, 401. Nada muda no banco.</summary>
        [FatoPostgres]
        public async Task AdministradorDeOutraLocadora_403NasTresRotas_SemTokenIsso401()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAdminA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdminLocadoraA, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage lista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras, tokenAdminA, null);
            using HttpResponseMessage detalhe = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "/" + mundo.IdLocadoraB, tokenAdminA, null);
            using HttpResponseMessage situacao = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraB + "/situacao", tokenAdminA, new { ativo = false });
            using HttpResponseMessage semTokenLista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras, null, null);
            using HttpResponseMessage semTokenDetalhe = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "/" + mundo.IdLocadoraB, null, null);
            using HttpResponseMessage semTokenSituacao = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaLocadoras + "/" + mundo.IdLocadoraB + "/situacao", null, new { ativo = false });

            Assert.Equal(HttpStatusCode.Forbidden, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, detalhe.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, semTokenLista.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, semTokenDetalhe.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, semTokenSituacao.StatusCode);
            Assert.True(await ConsultarAtivoAsync(cenario, mundo.IdLocadoraB));
        }

        /// <summary>Ordem estavel por nome e id, em paginas de 1, com a ordem fisica contraria (a linha de id menor recebe nome provisorio e depois o nome repetido por UPDATE).</summary>
        [FatoPostgres]
        public async Task Ordem_PorNomeEId_PaginasDeUmSaemEmOrdemSemRepetir()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idPrimeira = await CriarLocadoraAsync(cenario, CnpjOrdemA, NomeProvisorio);
            int idSegunda = await CriarLocadoraAsync(cenario, CnpjOrdemB, NomeDuplicado);
            await cenario.ExecutarSqlAsync(SqlRenomearEmpresa, new NpgsqlParameter(NomeParametroNome, NomeDuplicado), new NpgsqlParameter(NomeParametroId, idPrimeira));

            List<int> ids = new List<int>();

            for (int pagina = 1; pagina <= 2; pagina++)
            {
                using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLocadoras + "?busca=" + Uri.EscapeDataString(NomeDuplicado.ToLowerInvariant()) + "&pagina=" + pagina + "&tamanhoPagina=1", tokenOperadora, null);
                JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
                foreach (JsonElement item in corpo.GetProperty(CampoItens).EnumerateArray())
                {
                    ids.Add(item.GetProperty(CampoIdEmpresa).GetInt32());
                }
            }

            Assert.Equal(new List<int> { idPrimeira, idSegunda }, ids);
        }

        /// <summary>Cria a equipe, veiculos, vinculos, reservas e locacoes das duas locadoras, para as contagens e a cadeia.</summary>
        private static async Task CriarDadosDasLocadorasAsync(CenarioPostgres cenario, MundoVenda mundo)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            DateTime agora = cenario.Relogio.Agora;
            int idCategoria = mundo.IdCategoria;

            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, idCategoria, AuxiliaresVenda.Placa(9201), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, idCategoria, AuxiliaresVenda.Placa(9202), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idVeiculoB = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraB, idCategoria, AuxiliaresVenda.Placa(9203), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);

            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            int idInativo = await Semente.FuncionarioAsync(db, mundo.IdLocadoraA, CargoFuncionario.ATENDENTE, CpfInativoA, "Inativo Alfa", Semente.HashSenha(hasher), agora);
            await cenario.ExecutarSqlAsync(SqlInativarFuncionario, new NpgsqlParameter(NomeParametroId, idInativo));

            int idVeiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, idCategoria, AuxiliaresVenda.Placa(9204), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await Semente.ReservaAsync(db, mundo.IdClienteA1, idVeiculoA, agora);
            await Semente.ReservaAsync(db, mundo.IdClienteB1, idVeiculoB, agora);
            await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 51, mundo.IdClienteA1, mundo.IdVendedorA);
            await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraB, 52, mundo.IdClienteB1, mundo.IdVendedorB);
        }

        private static async Task<int> CriarLocadoraAsync(CenarioPostgres cenario, string cnpj, string nome)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.EmpresaAsync(db, cnpj, nome, cenario.Relogio.Agora);
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>("SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1");

            return id ?? 0;
        }

        private static async Task<int> SqlAsync(CenarioPostgres cenario, string sql, int idEmpresa)
        {
            int? valor = await cenario.ConsultarEscalarAsync<int>(sql, new NpgsqlParameter(NomeParametroId, idEmpresa));

            return valor ?? 0;
        }

        private static async Task<bool> ConsultarAtivoAsync(CenarioPostgres cenario, int idEmpresa)
        {
            bool? ativo = await cenario.ConsultarEscalarAsync<bool>(SqlAtivoEmpresa, new NpgsqlParameter(NomeParametroId, idEmpresa));

            return ativo ?? false;
        }

        private static async Task<bool> DisabledAtNuloAsync(CenarioPostgres cenario, int idEmpresa)
        {
            bool? nulo = await cenario.ConsultarEscalarAsync<bool>(SqlDisabledAt, new NpgsqlParameter(NomeParametroId, idEmpresa));

            return nulo ?? false;
        }

        /// <summary>Total da listagem publica (PaginaVO.total) de uma rota, com token opcional.</summary>
        private static async Task<int> TotalAsync(HttpClient http, string rota, string? token)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            return corpo.GetProperty(CampoTotal).GetInt32();
        }

        private static async Task<bool> CidadeNaListaAsync(HttpClient http, string cidade)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaCidades, null, null);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            return corpo.EnumerateArray().Any(item => item.GetProperty(CampoCidade).GetString() == cidade);
        }

        private static JsonElement ItemComId(JsonElement corpo, int idEmpresa)
        {
            foreach (JsonElement item in corpo.GetProperty(CampoItens).EnumerateArray())
            {
                if (item.GetProperty(CampoIdEmpresa).GetInt32() == idEmpresa)
                {
                    return item;
                }
            }

            throw new InvalidOperationException("Locadora nao encontrada na resposta da prova.");
        }
    }
}
