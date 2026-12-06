using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Manutencao em "Todas as locadoras" em PostgreSQL real (prova 11). Os alertas de revisao da equipe sem filtro sao o ranking
    /// de todas as locadoras (A, B e C; a operadora e a locadora excluida ficam fora), ordenado e cortado pelo teto, com o total
    /// sem corte. As listas paginadas de manutencoes, seguros e sinistros trazem o nome da locadora certo em cada linha.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class ConsultaPlataformaManutencaoPgTests
    {
        /// <summary>Rota dos alertas de revisao.</summary>
        public const string RotaAlertasRevisao = "/api/manutencoes/alertas";

        /// <summary>Rota da lista paginada de manutencoes.</summary>
        public const string RotaManutencoes = "/api/manutencoes";

        /// <summary>Rota da lista de seguros.</summary>
        public const string RotaSeguros = "/api/seguros";

        /// <summary>Rota da lista de sinistros.</summary>
        public const string RotaSinistros = "/api/sinistros";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 4, 10, 0, 0);

        /// <summary>Propriedade do total na resposta dos alertas (sem corte) e da lista paginada.</summary>
        public const string PropriedadeTotal = "total";

        /// <summary>Propriedade da lista de itens.</summary>
        public const string PropriedadeItens = "itens";

        /// <summary>Propriedade do id do veiculo em uma linha.</summary>
        public const string PropriedadeIdVeiculo = "idVeiculo";

        /// <summary>Propriedade do id da locadora em uma linha (so na visao da equipe).</summary>
        public const string PropriedadeIdLocadora = "idLocadora";

        /// <summary>Propriedade do nome da locadora em uma linha (so na visao da equipe).</summary>
        public const string PropriedadeNomeLocadora = "nomeLocadora";

        /// <summary>Nome do parametro de locadora nas rotas (a equipe sem filtro nao envia).</summary>
        public const string NomeParametroIntervalo = "intervalo";

        /// <summary>Nome do parametro da margem da revisao proxima.</summary>
        public const string NomeParametroMargem = "margem";

        /// <summary>Nome do parametro do teto da lista de alertas.</summary>
        public const string NomeParametroTeto = "teto";

        /// <summary>Condicao dos alertas de revisao, igual a ConsultaAlertasRevisao, sem o filtro de visao (a operadora e a excluida ficam fora).</summary>
        public const string SqlCondicaoDosAlertas = "v.disabled_at IS NULL AND e.disabled_at IS NULL AND e.operadora = FALSE AND v.status NOT IN ('VENDIDO', 'BAIXADO') AND v.km_atual >= COALESCE((SELECT MAX(m.km_registrado) FROM manutencao m WHERE m.id_veiculo = v.id_veiculo AND m.tipo = 'PREVENTIVA' AND m.disabled_at IS NULL), 0) + @intervalo - @margem";

        /// <summary>Origem comum das consultas de alertas por SQL (veiculo e locadora).</summary>
        public const string SqlOrigemDosAlertas = "FROM veiculo v JOIN empresa e ON e.id_empresa = v.id_empresa WHERE " + SqlCondicaoDosAlertas;

        /// <summary>Total de alertas de todas as locadoras, por SQL (sem teto).</summary>
        public const string SqlContagemDosAlertas = "SELECT COUNT(*) " + SqlOrigemDosAlertas;

        /// <summary>Ids dos alertas na ordem da lista (o mais atrasado primeiro, depois o id do veiculo), cortados no teto, por SQL.</summary>
        public const string SqlIdsDosAlertasOrdenados = "SELECT v.id_veiculo " + SqlOrigemDosAlertas + " ORDER BY COALESCE((SELECT MAX(m.km_registrado) FROM manutencao m WHERE m.id_veiculo = v.id_veiculo AND m.tipo = 'PREVENTIVA' AND m.disabled_at IS NULL), 0) + @intervalo - v.km_atual, v.id_veiculo LIMIT @teto";

        /// <summary>Prova 11 (alertas): o ranking da equipe sem filtro e o de todas as locadoras, cortado no teto, com o total sem corte.</summary>
        [FatoPostgres]
        public async Task AlertasDaEquipeSemFiltroSaoORankingDeTodasComTetoETotalSemCorte()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);

            long totalPorSql = await cenario.ConsultarEscalarAsync<long>(SqlContagemDosAlertas, ParametrosDosAlertas(ConstantsValues.TetoAlertasRevisao));
            List<int> idsPorSql = await IdsDosAlertasPorSqlAsync(cenario, ConstantsValues.TetoAlertasRevisao);

            Assert.True(totalPorSql > ConstantsValues.TetoAlertasRevisao, "O cenario precisa de mais alertas que o teto, para o corte ser provado.");

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaAlertasRevisao, tokenEquipe, null);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            int totalDaResposta = json.GetProperty(PropriedadeTotal).GetInt32();
            List<LinhaDeAlerta> itens = LerAlertas(json);
            HashSet<int> locadorasDoCenario = new HashSet<int> { comum.A.IdEmpresa, comum.B.IdEmpresa, comum.C.IdEmpresa };

            Assert.Equal(totalPorSql, totalDaResposta);
            Assert.Equal(ConstantsValues.TetoAlertasRevisao, itens.Count);
            Assert.Equal(idsPorSql, itens.ConvertAll((LinhaDeAlerta linha) => linha.IdVeiculo));
            Assert.All(itens, (LinhaDeAlerta linha) => Assert.Contains(linha.IdLocadora, locadorasDoCenario));
            Assert.DoesNotContain(itens, (LinhaDeAlerta linha) => linha.IdLocadora == comum.Operadora.IdEmpresa);
            Assert.DoesNotContain(itens, (LinhaDeAlerta linha) => linha.IdLocadora == comum.D.IdEmpresa);
        }

        /// <summary>Prova 11 (listas): manutencoes, seguros e sinistros da equipe sem filtro trazem o nome da locadora certo em cada linha.</summary>
        [FatoPostgres]
        public async Task ListasDaEquipeTrazemONomeDaLocadoraCertoEmManutencoesSegurosESinistros()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);

            Dictionary<int, string> nomes = new Dictionary<int, string>();
            Dictionary<int, int> locadoraDoVeiculo = new Dictionary<int, int>();

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                List<Empresa> empresas = await db.Empresas.IgnoreQueryFilters().AsNoTracking().ToListAsync();
                List<Veiculo> veiculos = await db.Veiculos.IgnoreQueryFilters().AsNoTracking().ToListAsync();

                nomes = empresas.ToDictionary((Empresa empresa) => empresa.IdEmpresa, (Empresa empresa) => empresa.NomeFantasia);
                locadoraDoVeiculo = veiculos.ToDictionary((Veiculo veiculo) => veiculo.IdVeiculo, (Veiculo veiculo) => veiculo.IdEmpresa);
            }

            List<string> erros = new List<string>();
            erros.AddRange(await VerificarListaAsync(http, tokenEquipe, RotaManutencoes, nomes, locadoraDoVeiculo, comum));
            erros.AddRange(await VerificarListaAsync(http, tokenEquipe, RotaSeguros, nomes, locadoraDoVeiculo, comum));
            erros.AddRange(await VerificarListaAsync(http, tokenEquipe, RotaSinistros, nomes, locadoraDoVeiculo, comum));

            Assert.Empty(erros);
        }

        private static async Task<List<string>> VerificarListaAsync(HttpClient http, string token, string rota, Dictionary<int, string> nomes, Dictionary<int, int> locadoraDoVeiculo, CenarioConsultaPlataforma comum)
        {
            List<string> erros = new List<string>();

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);
            if (resposta.StatusCode != HttpStatusCode.OK)
            {
                erros.Add(rota + ": status " + ((int)resposta.StatusCode).ToString(CultureInfo.InvariantCulture) + " da equipe sem filtro.");
                return erros;
            }

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);
            List<LinhaDeLista> linhas = LerLinhas(json);
            HashSet<int> locadorasVistas = new HashSet<int>();

            foreach (LinhaDeLista linha in linhas)
            {
                if (!locadoraDoVeiculo.ContainsKey(linha.IdVeiculo))
                {
                    erros.Add(rota + ": veiculo " + linha.IdVeiculo.ToString(CultureInfo.InvariantCulture) + " nao existe no banco.");
                    continue;
                }

                int locadoraEsperada = locadoraDoVeiculo[linha.IdVeiculo];
                locadorasVistas.Add(linha.IdLocadora);

                if (linha.IdLocadora != locadoraEsperada || linha.NomeLocadora != nomes[locadoraEsperada])
                {
                    erros.Add(rota + ": a linha do veiculo " + linha.IdVeiculo.ToString(CultureInfo.InvariantCulture) + " traz a locadora " + linha.IdLocadora.ToString(CultureInfo.InvariantCulture) + " (" + linha.NomeLocadora + ") e deveria trazer " + locadoraEsperada.ToString(CultureInfo.InvariantCulture) + " (" + nomes[locadoraEsperada] + ").");
                }
            }

            foreach (int locadoraDoCenario in new int[] { comum.A.IdEmpresa, comum.B.IdEmpresa, comum.C.IdEmpresa })
            {
                if (!locadorasVistas.Contains(locadoraDoCenario))
                {
                    erros.Add(rota + ": a lista da equipe sem filtro nao trouxe nenhuma linha da locadora " + locadoraDoCenario.ToString(CultureInfo.InvariantCulture) + ".");
                }
            }

            return erros;
        }

        private static async Task<List<int>> IdsDosAlertasPorSqlAsync(CenarioPostgres cenario, int teto)
        {
            List<int> ids = new List<int>();

            await using NpgsqlConnection conexao = await cenario.AbrirConexaoAsync();
            await using NpgsqlCommand comando = new NpgsqlCommand(SqlIdsDosAlertasOrdenados, conexao);
            comando.Parameters.AddRange(ParametrosDosAlertas(teto));

            await using NpgsqlDataReader leitor = await comando.ExecuteReaderAsync();

            while (await leitor.ReadAsync())
            {
                ids.Add(leitor.GetInt32(0));
            }

            return ids;
        }

        private static NpgsqlParameter[] ParametrosDosAlertas(int teto)
        {
            return new NpgsqlParameter[]
            {
                new NpgsqlParameter(NomeParametroIntervalo, ConstantsValues.IntervaloRevisaoKm),
                new NpgsqlParameter(NomeParametroMargem, ConstantsValues.MargemRevisaoProximaKm),
                new NpgsqlParameter(NomeParametroTeto, teto)
            };
        }

        private static List<LinhaDeAlerta> LerAlertas(JsonElement json)
        {
            List<LinhaDeAlerta> linhas = new List<LinhaDeAlerta>();

            foreach (JsonElement item in json.GetProperty(PropriedadeItens).EnumerateArray())
            {
                linhas.Add(new LinhaDeAlerta(item.GetProperty(PropriedadeIdVeiculo).GetInt32(), item.GetProperty(PropriedadeIdLocadora).GetInt32()));
            }

            return linhas;
        }

        private static List<LinhaDeLista> LerLinhas(JsonElement json)
        {
            List<LinhaDeLista> linhas = new List<LinhaDeLista>();

            foreach (JsonElement item in json.GetProperty(PropriedadeItens).EnumerateArray())
            {
                linhas.Add(new LinhaDeLista(
                    item.GetProperty(PropriedadeIdVeiculo).GetInt32(),
                    item.GetProperty(PropriedadeIdLocadora).GetInt32(),
                    item.GetProperty(PropriedadeNomeLocadora).GetString() ?? string.Empty));
            }

            return linhas;
        }

        /// <summary>Linha de alerta de revisao: veiculo e locadora.</summary>
        public sealed record LinhaDeAlerta(int IdVeiculo, int IdLocadora);

        /// <summary>Linha de lista paginada (manutencao, seguro ou sinistro): veiculo, locadora e o nome dela.</summary>
        public sealed record LinhaDeLista(int IdVeiculo, int IdLocadora, string NomeLocadora);
    }
}
