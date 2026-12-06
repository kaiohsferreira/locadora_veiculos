using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Fila de verificacao de clientes da equipe da plataforma em PostgreSQL real (prova 6). O cliente vinculado a A e a B aparece
    /// com a locadora certa em cada vinculo, sem o filtro global; com idLocadora, so o vinculo daquela locadora; a operadora e a
    /// locadora excluida nunca aparecem.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class ConsultaPlataformaFilaClientesPgTests
    {
        /// <summary>Rota da fila de verificacao de clientes.</summary>
        public const string RotaFilaVerificacoes = "/api/clientes/verificacoes";

        /// <summary>Propriedade da lista de itens da pagina da fila.</summary>
        public const string PropriedadeItens = "itens";

        /// <summary>Propriedade do id do cliente em uma linha da fila.</summary>
        public const string PropriedadeIdCliente = "idCliente";

        /// <summary>Propriedade da locadora em uma linha da fila (so na visao da equipe).</summary>
        public const string PropriedadeIdLocadora = "idLocadora";

        /// <summary>Propriedade do nome da locadora em uma linha da fila (so na visao da equipe).</summary>
        public const string PropriedadeNomeLocadora = "nomeLocadora";

        /// <summary>Nome do parametro de locadora na rota.</summary>
        public const string NomeParametroIdLocadora = "idLocadora";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 4, 10, 0, 0);

        /// <summary>Equipe sem filtro: o cliente A1 aparece nas locadoras A e B, cada linha com a locadora e o nome certos; operadora e D nunca aparecem.</summary>
        [FatoPostgres]
        public async Task FilaDaEquipeTrazUmVinculoPorLocadoraComONomeCertoSemOFiltroGlobal()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);
            Dictionary<int, string> nomes = await NomesDasEmpresasAsync(cenario);

            List<LinhaDaFila> linhas = await LerFilaAsync(http, tokenEquipe, null);

            List<LinhaDaFila> linhasDoClienteA1 = linhas.FindAll((LinhaDaFila linha) => linha.IdCliente == comum.Mundo.IdClienteA1);
            Assert.Equal(2, linhasDoClienteA1.Count);
            Assert.Contains(linhasDoClienteA1, (LinhaDaFila linha) => linha.IdLocadora == comum.A.IdEmpresa);
            Assert.Contains(linhasDoClienteA1, (LinhaDaFila linha) => linha.IdLocadora == comum.B.IdEmpresa);

            Assert.All(linhas, (LinhaDaFila linha) => Assert.True(linha.IdLocadora.HasValue, "Na visao da equipe toda linha traz a locadora."));
            Assert.All(linhas, (LinhaDaFila linha) => Assert.Equal(nomes[linha.IdLocadora!.Value], linha.NomeLocadora));
            Assert.DoesNotContain(linhas, (LinhaDaFila linha) => linha.IdLocadora == comum.Operadora.IdEmpresa);
            Assert.DoesNotContain(linhas, (LinhaDaFila linha) => linha.IdLocadora == comum.D.IdEmpresa);
        }

        /// <summary>Equipe com idLocadora de A: so o vinculo de A; o cliente A1 aparece uma vez, com A, e nenhuma linha de B.</summary>
        [FatoPostgres]
        public async Task FilaDaEquipeComIdLocadoraSoTrazOVinculoDaquelaLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);

            List<LinhaDaFila> linhas = await LerFilaAsync(http, tokenEquipe, comum.A.IdEmpresa);

            Assert.NotEmpty(linhas);
            Assert.All(linhas, (LinhaDaFila linha) => Assert.Equal(comum.A.IdEmpresa, linha.IdLocadora));
            Assert.Single(linhas, (LinhaDaFila linha) => linha.IdCliente == comum.Mundo.IdClienteA1);
            Assert.DoesNotContain(linhas, (LinhaDaFila linha) => linha.IdCliente == comum.Mundo.IdClienteB1);
        }

        private static async Task<List<LinhaDaFila>> LerFilaAsync(HttpClient http, string token, int? idLocadora)
        {
            string url = RotaFilaVerificacoes;

            if (idLocadora.HasValue)
            {
                url += "?" + NomeParametroIdLocadora + "=" + idLocadora.Value.ToString(CultureInfo.InvariantCulture);
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);
            JsonElement itens = json.GetProperty(PropriedadeItens);
            List<LinhaDaFila> linhas = new List<LinhaDaFila>();

            foreach (JsonElement item in itens.EnumerateArray())
            {
                int? locadora = item.TryGetProperty(PropriedadeIdLocadora, out JsonElement valorLocadora) && valorLocadora.ValueKind == JsonValueKind.Number
                    ? valorLocadora.GetInt32()
                    : null;
                string? nome = item.TryGetProperty(PropriedadeNomeLocadora, out JsonElement valorNome) && valorNome.ValueKind == JsonValueKind.String
                    ? valorNome.GetString()
                    : null;

                linhas.Add(new LinhaDaFila(item.GetProperty(PropriedadeIdCliente).GetInt32(), locadora, nome));
            }

            return linhas;
        }

        private static async Task<Dictionary<int, string>> NomesDasEmpresasAsync(CenarioPostgres cenario)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            List<Empresa> empresas = await db.Empresas.IgnoreQueryFilters().AsNoTracking().ToListAsync();

            return empresas.ToDictionary((Empresa empresa) => empresa.IdEmpresa, (Empresa empresa) => empresa.NomeFantasia);
        }

        /// <summary>Linha da fila: cliente, e a locadora do vinculo (so na visao da equipe).</summary>
        public sealed record LinhaDaFila(int IdCliente, int? IdLocadora, string? NomeLocadora);
    }
}
