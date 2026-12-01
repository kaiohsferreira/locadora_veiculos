using AutoVia.Communication.Enums;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Npgsql;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.Api
{
    /// <summary>
    /// Z7 e Z8 em PostgreSQL real, com o cargo vindo do BANCO: sinistro e leitura de apolice (ADMINISTRATIVO, GESTOR_FROTA,
    /// ADMINISTRADOR); escrita de apolice, escrita de veiculo e escrita de foto (GESTOR_FROTA e ADMINISTRADOR). Um cargo
    /// permitido passa (nao e 403); um negado recebe 403. Trocar o cargo no banco depois do login muda a resposta.
    /// As respostas "passa" sao para rotas cujo corpo ou alvo nao existe: o que se prova e a autorizacao, nao o dado.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class CargosPorGrupoPgTests
    {
        /// <summary>Rota da lista de sinistros.</summary>
        public const string RotaSinistros = "/api/sinistros";

        /// <summary>Rota da lista de apolices.</summary>
        public const string RotaSeguros = "/api/seguros";

        /// <summary>Rota de cadastro de veiculo.</summary>
        public const string RotaVeiculos = "/api/veiculos";

        /// <summary>Rota de fotos de um veiculo (o id do veiculo entra no caminho).</summary>
        public const string RotaFotosDoVeiculo = "/api/veiculos/{0}/fotos";

        /// <summary>CPFs de apoio dos funcionarios criados por cargo (sem validacao de digito no login).</summary>
        public const string CpfAdministrativo = "00000001101";

        /// <summary>CPF de apoio do vendedor.</summary>
        public const string CpfVendedor = "00000001212";

        /// <summary>CPF de apoio do financeiro.</summary>
        public const string CpfFinanceiro = "00000001323";

        /// <summary>CPF de apoio do atendente.</summary>
        public const string CpfAtendente = "00000001434";

        /// <summary>Consulta: cargo gravado no funcionario.</summary>
        public const string SqlCargoDoFuncionario = "SELECT cargo FROM funcionario WHERE cpf = @c";

        /// <summary>Consulta do cargo por SQL de atualizacao (usada para trocar o cargo no banco).</summary>
        public const string SqlTrocarCargo = "UPDATE funcionario SET cargo = @g WHERE cpf = @c";

        /// <summary>Espera maior que a janela do cache de sessao da suite (2 s), para a troca no banco valer.</summary>
        public const int JanelaDeSessaoMs = 2500;

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Sinistro: ADMINISTRATIVO, GESTOR e ADMINISTRADOR passam; VENDEDOR, FINANCEIRO e ATENDENTE recebem 403.</summary>
        [FatoPostgres]
        public async Task Sinistro_SoAdministrativoGestorEAdministrador()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string administrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);
            string gestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            string vendedor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfVendedor, CargoFuncionario.VENDEDOR);
            string financeiro = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfFinanceiro, CargoFuncionario.FINANCEIRO);
            string atendente = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);

            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, administrativo, HttpMethod.Get, RotaSinistros, null));
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, gestor, HttpMethod.Get, RotaSinistros, null));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, vendedor, HttpMethod.Get, RotaSinistros, null));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, financeiro, HttpMethod.Get, RotaSinistros, null));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, atendente, HttpMethod.Get, RotaSinistros, null));
        }

        /// <summary>Leitura de apolice segue o cargo de sinistro; escrita de apolice so GESTOR e ADMINISTRADOR.</summary>
        [FatoPostgres]
        public async Task Apolice_LeituraEEscritaPorCargo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string administrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);
            string gestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            string vendedor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfVendedor, CargoFuncionario.VENDEDOR);

            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, administrativo, HttpMethod.Get, RotaSeguros, null));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, vendedor, HttpMethod.Get, RotaSeguros, null));

            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, administrativo, HttpMethod.Post, RotaSeguros, new { }));
            Assert.NotEqual(HttpStatusCode.Forbidden, await CodigoAsync(http, gestor, HttpMethod.Post, RotaSeguros, new { }));
        }

        /// <summary>Cadastro de veiculo (escrita): so GESTOR e ADMINISTRADOR; o vendedor recebe 403.</summary>
        [FatoPostgres]
        public async Task Veiculo_EscritaSoGestorEAdministrador()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string vendedor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfVendedor, CargoFuncionario.VENDEDOR);
            string gestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            string administrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);

            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, vendedor, HttpMethod.Post, RotaVeiculos, new { }));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, administrativo, HttpMethod.Post, RotaVeiculos, new { }));
            Assert.NotEqual(HttpStatusCode.Forbidden, await CodigoAsync(http, gestor, HttpMethod.Post, RotaVeiculos, new { }));
        }

        /// <summary>Foto (envio e remocao): so GESTOR e ADMINISTRADOR; atendente e vendedor recebem 403.</summary>
        [FatoPostgres]
        public async Task Foto_EscritaSoGestorEAdministrador()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string atendente = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);
            string vendedor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfVendedor, CargoFuncionario.VENDEDOR);
            string gestor = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);
            string caminho = string.Format(System.Globalization.CultureInfo.InvariantCulture, RotaFotosDoVeiculo, 1);

            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, atendente, HttpMethod.Post, caminho, null));
            Assert.NotEqual(HttpStatusCode.Forbidden, await CodigoAsync(http, gestor, HttpMethod.Post, caminho, null));

            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, vendedor, HttpMethod.Delete, caminho + "/1", null));
            Assert.NotEqual(HttpStatusCode.Forbidden, await CodigoAsync(http, gestor, HttpMethod.Delete, caminho + "/1", null));
        }

        /// <summary>Troca de cargo feita DIRETO no banco: dentro da janela do cache de sessao (2 s na suite) vale o cargo antigo; depois da janela vale o do banco, com o mesmo token, nos dois sentidos.</summary>
        [FatoPostgres]
        public async Task TrocaDeCargoDireto_DentroDaJanelaValeOAntigo_DepoisDaJanelaValeODoBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenAdministrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));

            await cenario.ExecutarSqlAsync(SqlTrocarCargo, new NpgsqlParameter("g", CargoFuncionario.VENDEDOR.ToString()), new NpgsqlParameter("c", CpfAdministrativo));
            Assert.Equal(CargoFuncionario.VENDEDOR.ToString(), await cenario.ConsultarEscalarAsync<string>(SqlCargoDoFuncionario, new NpgsqlParameter("c", CpfAdministrativo)));

            // Dentro da janela do cache de sessao (Autenticacao:Sessao:CacheSegundos, 2 s na suite) o cargo antigo ainda vale.
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));

            // Depois da janela, o cargo do banco e o que vale, com o MESMO token.
            await Task.Delay(JanelaDeSessaoMs);
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));

            string tokenVendedor = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfVendedor, CargoFuncionario.VENDEDOR);
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, tokenVendedor, HttpMethod.Get, RotaSinistros, null));

            await cenario.ExecutarSqlAsync(SqlTrocarCargo, new NpgsqlParameter("g", CargoFuncionario.ADMINISTRATIVO.ToString()), new NpgsqlParameter("c", CpfVendedor));
            await Task.Delay(JanelaDeSessaoMs);
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, tokenVendedor, HttpMethod.Get, RotaSinistros, null));
        }

        /// <summary>
        /// Troca de cargo pela API da equipe (que invalida a sessao): o cargo novo vale NA CHAMADA SEGUINTE, sem esperar a
        /// janela do cache. O ADMINISTRADOR troca o cargo do ADMINISTRATIVO para VENDEDOR; a chamada seguinte de sinistro e 403.
        /// </summary>
        [FatoPostgres]
        public async Task TrocaDeCargoPelaApi_ValeNaChamadaSeguinte()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenAdministrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);
            string tokenAdministrador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrador, CargoFuncionario.ADMINISTRADOR);
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));

            int idAdministrativo = await cenario.ConsultarEscalarAsync<int>("SELECT id_funcionario FROM funcionario WHERE cpf = @c", new NpgsqlParameter("c", CpfAdministrativo));

            Assert.Equal(HttpStatusCode.NoContent, await CodigoAsync(http, tokenAdministrador, HttpMethod.Put, "/api/equipe/" + idAdministrativo, new
            {
                nome = "Administrativo Teste",
                matricula = "M99999991",
                email = "administrativo@exemplo.com",
                dataAdmissao = "2025-01-01",
                cargo = CargoFuncionario.VENDEDOR.ToString()
            }));
            Assert.Equal(HttpStatusCode.Forbidden, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));
        }

        /// <summary>
        /// Contraprova pelo caminho da API: desativar o funcionario pela rota da equipe (que invalida a sessao) tira o acesso
        /// na chamada seguinte, sem esperar a janela do cache. O ADMINISTRADOR faz a desativacao.
        /// </summary>
        [FatoPostgres]
        public async Task DesativarPelaApi_TiraOAcessoNaChamadaSeguinte()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenAdministrativo = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrativo, CargoFuncionario.ADMINISTRATIVO);
            string tokenAdministrador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrador, CargoFuncionario.ADMINISTRADOR);
            Assert.Equal(HttpStatusCode.OK, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));

            int idAdministrativo = await cenario.ConsultarEscalarAsync<int>("SELECT id_funcionario FROM funcionario WHERE cpf = @c", new NpgsqlParameter("c", CpfAdministrativo));

            Assert.Equal(HttpStatusCode.NoContent, await CodigoAsync(http, tokenAdministrador, HttpMethod.Patch, "/api/equipe/" + idAdministrativo + "/situacao", new { ativo = false }));
            Assert.Equal(HttpStatusCode.Unauthorized, await CodigoAsync(http, tokenAdministrativo, HttpMethod.Get, RotaSinistros, null));
        }

        /// <summary>CPF de apoio do ADMINISTRADOR que desativa o funcionario na prova da API.</summary>
        public const string CpfAdministrador = "00000001767";

        /// <summary>Envia a requisicao com o token e devolve o codigo HTTP da resposta.</summary>
        private static async Task<HttpStatusCode> CodigoAsync(HttpClient http, string token, HttpMethod metodo, string url, object? corpo)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, metodo, url, token, corpo);

            return resposta.StatusCode;
        }
    }
}
