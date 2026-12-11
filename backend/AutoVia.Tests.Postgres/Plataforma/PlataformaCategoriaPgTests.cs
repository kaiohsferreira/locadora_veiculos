using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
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
    /// Provas da area da plataforma de categorias em PostgreSQL real: a contagem de veiculos ativos soma as DUAS locadoras na
    /// mesma categoria; desativar com veiculo responde 409; sem veiculo desativa, some da rota publica e volta ao reativar;
    /// o administrador de outra locadora recebe 403; e o nome sem acento repetido responde 409.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaCategoriaPgTests
    {
        /// <summary>CPF de apoio do administrador da empresa operadora.</summary>
        public const string CpfAdminOperadora = "00000000191";

        /// <summary>CPF de apoio do administrador da locadora A (uma locadora comum, sem o papel de operadora).</summary>
        public const string CpfAdminLocadoraA = "00000000353";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const string RotaPlataforma = "/api/plataforma/categorias";
        private const string RotaCategorias = "/api/categorias";
        private const string NomePickup = "Pickup";
        private const string NomeUtilitario = "Utilitario";
        private const string NomeUtilitarioComAcento = "Utilitário";
        private const string PropriedadeItens = "itens";
        private const string PropriedadeId = "idCategoria";
        private const string PropriedadeTotal = "totalVeiculosAtivos";
        private const string PropriedadeAtiva = "ativa";
        private const string PropriedadeNome = "nome";
        private const string PropriedadeTotalDaPagina = "total";
        private const string NomeDuplicado = "Pickup Dupla";
        private const string NomeProvisorio = "Categoria Provisoria";
        private const string SqlRenomearEDesativarCategoria = "UPDATE categoria SET nome = @nome, disabled_at = @d WHERE id_categoria = @id";
        private const string ParametrosListaDeUm = "?situacao=TODAS&pagina=";
        private const string SufixoListaDeUm = "&tamanhoPagina=1";
        private const string PropriedadeDetail = "detail";
        private const string ConsultaOperadora = "SELECT id_empresa FROM empresa WHERE operadora = TRUE ORDER BY id_empresa LIMIT 1";
        private const string ConsultaDesativada = "SELECT disabled_at IS NOT NULL FROM categoria WHERE id_categoria = @id";
        private const string NomeParametroId = "id";
        private const string PropriedadeTotalLocadoras = "totalLocadoras";

        /// <summary>Veiculos de DUAS locadoras contam na mesma categoria; desativar com uso da 409; sem uso desativa, some e volta.</summary>
        [FatoPostgres]
        public async Task VeiculosDeDuasLocadoras_ContamNaMesmaCategoria_DesativarComUsoDa409_SemUsoSomeEVolta()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9101), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, AuxiliaresVenda.Placa(9102), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idPickup = await CriarCategoriaAsync(cenario, NomePickup);

            using HttpResponseMessage lista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPlataforma + "?situacao=ATIVAS", tokenOperadora, null);
            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            JsonElement corpoLista = await ClienteHttp.LerJsonAsync(lista);
            JsonElement hatch = ItemComId(corpoLista, mundo.IdCategoria);
            Assert.Equal(2, hatch.GetProperty(PropriedadeTotal).GetInt32());
            Assert.Equal(2, hatch.GetProperty(PropriedadeTotalLocadoras).GetInt32());
            Assert.True(hatch.GetProperty(PropriedadeAtiva).GetBoolean());

            using HttpResponseMessage emUso = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaPlataforma + "/" + mundo.IdCategoria + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.Conflict, emUso.StatusCode);
            JsonElement problema = await ClienteHttp.LerJsonAsync(emUso);
            Assert.Equal(ConstantsMessage.ErroCategoriaEmUso, problema.GetProperty(PropriedadeDetail).GetString());
            Assert.False(await DesativadaAsync(cenario, mundo.IdCategoria));

            using HttpResponseMessage semUso = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaPlataforma + "/" + idPickup + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, semUso.StatusCode);
            Assert.True(await DesativadaAsync(cenario, idPickup));

            HttpResponseMessage publicaSemPickup = await http.GetAsync(RotaCategorias);
            Assert.False(ContemId(await ClienteHttp.LerJsonAsync(publicaSemPickup), idPickup));

            using HttpResponseMessage reativada = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaPlataforma + "/" + idPickup + "/situacao", tokenOperadora, new { ativo = true });
            Assert.Equal(HttpStatusCode.NoContent, reativada.StatusCode);
            Assert.False(await DesativadaAsync(cenario, idPickup));

            HttpResponseMessage publicaComPickup = await http.GetAsync(RotaCategorias);
            Assert.True(ContemId(await ClienteHttp.LerJsonAsync(publicaComPickup), idPickup));
        }

        /// <summary>Administrador de OUTRA locadora recebe 403 na listagem e na situacao; nada muda no banco.</summary>
        [FatoPostgres]
        public async Task AdministradorDeOutraLocadora_Recebe403NaPlataforma()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAdminA = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdminLocadoraA, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage lista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPlataforma, tokenAdminA, null);
            using HttpResponseMessage situacao = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaPlataforma + "/" + mundo.IdCategoria + "/situacao", tokenAdminA, new { ativo = false });

            Assert.Equal(HttpStatusCode.Forbidden, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
            Assert.False(await DesativadaAsync(cenario, mundo.IdCategoria));
        }

        /// <summary>Nome sem acento repetido de categoria ativa responde 409 na criacao pela operadora.</summary>
        [FatoPostgres]
        public async Task NomeSemAcentoRepetido_Devolve409()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage criada = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaCategorias, tokenOperadora, new { nome = NomeUtilitario, descricao = "Teste", valorDiariaBase = 100m });
            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);

            using HttpResponseMessage repetida = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaCategorias, tokenOperadora, new { nome = NomeUtilitarioComAcento, descricao = "Teste", valorDiariaBase = 100m });
            Assert.Equal(HttpStatusCode.Conflict, repetida.StatusCode);
            JsonElement problema = await ClienteHttp.LerJsonAsync(repetida);
            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, problema.GetProperty(PropriedadeDetail).GetString());
        }

        /// <summary>Veiculo com exclusao logica (disabled_at preenchido) NAO conta na categoria: a contagem da lista cai e a desativacao nao da 409.</summary>
        [FatoPostgres]
        public async Task VeiculoComDisabledAtPreenchido_NaoContaNaCategoria()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9301), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await cenario.ExecutarSqlAsync("UPDATE veiculo SET disabled_at = @d WHERE id_veiculo = @id", new NpgsqlParameter("d", cenario.Relogio.Agora), new NpgsqlParameter("id", idVeiculo));

            using HttpResponseMessage lista = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPlataforma + "?situacao=ATIVAS", tokenOperadora, null);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(lista);
            Assert.Equal(0, ItemComId(corpo, mundo.IdCategoria).GetProperty(PropriedadeTotal).GetInt32());

            using HttpResponseMessage desativar = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, RotaPlataforma + "/" + mundo.IdCategoria + "/situacao", tokenOperadora, new { ativo = false });
            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);
            Assert.True(await DesativadaAsync(cenario, mundo.IdCategoria));
        }

        /// <summary>
        /// Duas categorias de mesmo nome saem nas paginas de 1 em ordem de id, sem repetir nem faltar. A PRIMEIRA (id menor) recebe
        /// um nome provisorio, a segunda o nome duplicado, e so depois a primeira e renomeada para o duplicado e desativada num
        /// UPDATE: como nome e coluna indexada, a linha nao e atualizada no mesmo lugar, entao a ordem fisica e a do indice ficam
        /// com a segunda antes da primeira, e so o desempate por id devolve primeira, segunda.
        /// </summary>
        [FatoPostgres]
        public async Task CategoriasDeMesmoNome_PaginasDeUmSaemEmOrdemDeIdSemRepetir()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            int idOperadora = await IdDaOperadoraAsync(cenario);
            string tokenOperadora = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, idOperadora, CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR);
            int idPrimeira = await CriarCategoriaAsync(cenario, NomeProvisorio);
            int idSegunda = await CriarCategoriaAsync(cenario, NomeDuplicado);
            await cenario.ExecutarSqlAsync(SqlRenomearEDesativarCategoria, new NpgsqlParameter("nome", NomeDuplicado), new NpgsqlParameter("d", cenario.Relogio.Agora), new NpgsqlParameter("id", idPrimeira));

            List<int> idsDeMesmoNome = await IdsPorNomePaginandoDeUmAsync(http, tokenOperadora, NomeDuplicado);

            Assert.Equal(new List<int> { idPrimeira, idSegunda }, idsDeMesmoNome);
            Assert.True(await DesativadaAsync(cenario, idPrimeira));
            Assert.False(await DesativadaAsync(cenario, idSegunda));
        }

        private static async Task<List<int>> IdsPorNomePaginandoDeUmAsync(HttpClient http, string tokenOperadora, string nome)
        {
            List<int> ids = new List<int>();
            int pagina = 1;
            int total = 1;

            while (pagina <= total)
            {
                using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPlataforma + ParametrosListaDeUm + pagina + SufixoListaDeUm, tokenOperadora, null);
                JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
                total = corpo.GetProperty(PropriedadeTotalDaPagina).GetInt32();

                foreach (JsonElement item in corpo.GetProperty(PropriedadeItens).EnumerateArray())
                {
                    if (item.GetProperty(PropriedadeNome).GetString() == nome)
                    {
                        ids.Add(item.GetProperty(PropriedadeId).GetInt32());
                    }
                }

                pagina++;
            }

            return ids;
        }

        private static async Task<int> IdDaOperadoraAsync(CenarioPostgres cenario)
        {
            int? id = await cenario.ConsultarEscalarAsync<int>(ConsultaOperadora);

            return id ?? 0;
        }

        private static async Task<int> CriarCategoriaAsync(CenarioPostgres cenario, string nome)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.CategoriaAsync(db, nome, 200m, cenario.Relogio.Agora);
        }

        private static async Task<bool> DesativadaAsync(CenarioPostgres cenario, int idCategoria)
        {
            bool? desativada = await cenario.ConsultarEscalarAsync<bool>(ConsultaDesativada, new NpgsqlParameter(NomeParametroId, idCategoria));

            return desativada ?? false;
        }

        private static JsonElement ItemComId(JsonElement corpo, int idCategoria)
        {
            foreach (JsonElement item in corpo.GetProperty(PropriedadeItens).EnumerateArray())
            {
                if (item.GetProperty(PropriedadeId).GetInt32() == idCategoria)
                {
                    return item;
                }
            }

            throw new InvalidOperationException("Categoria nao encontrada na resposta da prova.");
        }

        private static bool ContemId(JsonElement corpo, int idCategoria)
        {
            foreach (JsonElement item in corpo.GetProperty(PropriedadeItens).EnumerateArray())
            {
                if (item.GetProperty(PropriedadeId).GetInt32() == idCategoria)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
