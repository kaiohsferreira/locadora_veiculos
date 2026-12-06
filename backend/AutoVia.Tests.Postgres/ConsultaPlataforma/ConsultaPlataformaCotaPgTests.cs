using AutoVia.Helpers;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 13: cabecalho no-store no 200 e no 429 da equipe, teto por minuto da equipe, e recusa que nao gasta cota.
    /// O 403 da politica de cargo nao leva no-store: o pipeline de autorizacao o emite antes do filtro da consulta.
    /// O teto vem das constantes do padrao da API (ConstantsValues), sem numero fixo no teste.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaCotaPgTests
    {
        /// <summary>Contagem de locacoes, para provar que a recusa da politica nao muda o banco.</summary>
        public const string SqlContagemLocacoes = "SELECT COUNT(*) FROM locacao";

        /// <summary>Rota de lista da consulta da plataforma (com atributo).</summary>
        public const string RotaLista = "/api/veiculos";

        /// <summary>Rota de painel financeiro: o ATENDENTE da equipe recebe 403 pela politica (sem cargo financeiro).</summary>
        public const string RotaFinanceiraRecusada = "/api/painel/financeiro";

        /// <summary>Cabecalho de cache da resposta.</summary>
        public const string CabecalhoCache = "Cache-Control";

        /// <summary>Mensagem quando a resposta da equipe nao traz no-store.</summary>
        public const string MensagemSemNoStore = "Resposta da equipe sem Cache-Control no-store: ";

        /// <summary>Mensagem quando a cota por minuto nao recusa com 429.</summary>
        public const string MensagemSemLimite = "A cota por minuto da equipe nao recusou com 429 dentro do limite de tentativas";

        /// <summary>Mensagem quando a recusa da politica gasta cota da equipe.</summary>
        public const string MensagemRecusaGastouCota = "Recusas da politica gastaram a cota da equipe: ";

        /// <summary>
        /// O 200 da equipe traz Cache-Control no-store. O 403 da politica de cargo (ATENDENTE no painel financeiro) sai sem no-store,
        /// porque o pipeline de autorizacao o emite antes do filtro da consulta: a prova confere status, texto da politica e que o banco nao muda.
        /// </summary>
        [FatoPostgres]
        public async Task Equipe_200ComNoStore_E403DaPoliticaConfereStatusTextoEBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenAdmin = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string tokenAtendente = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeOutroCargo, Semente.SenhaDeTeste);

            using HttpResponseMessage ok = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLista, tokenAdmin, null);
            Assert.True(ok.StatusCode == HttpStatusCode.OK, "Lista da equipe nao respondeu 200");
            Assert.True(TemNoStore(ok), MensagemSemNoStore + "200 " + RotaLista);

            long antes = await cenario.ConsultarEscalarAsync<long>(SqlContagemLocacoes);
            using HttpResponseMessage recusado = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaFinanceiraRecusada, tokenAtendente, null);
            string detalhe = await LerDetalheAsync(recusado);
            long depois = await cenario.ConsultarEscalarAsync<long>(SqlContagemLocacoes);

            Assert.True(recusado.StatusCode == HttpStatusCode.Forbidden, "Painel financeiro para o ATENDENTE nao respondeu 403: " + (int)recusado.StatusCode);
            Assert.True(detalhe == ConstantsMessage.ErroAcessoNegado, "403 da politica sem o texto esperado: " + detalhe);
            Assert.True(antes == depois, "A recusa da politica mudou o banco");
        }

        /// <summary>Texto (campo detail) de uma resposta de erro.</summary>
        private static async Task<string> LerDetalheAsync(HttpResponseMessage resposta)
        {
            string corpo = await resposta.Content.ReadAsStringAsync();
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            return raiz.TryGetProperty("detail", out JsonElement texto) ? (texto.GetString() ?? string.Empty) : string.Empty;
        }

        /// <summary>Teto por minuto da equipe: ao passar do limite (constante da API), o 429 sai com no-store e com a mensagem da constante.</summary>
        [FatoPostgres]
        public async Task Equipe_AoPassarODoLimiteDeMinuto_Recebe429ComNoStore()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            int limite = ConstantsValues.LimiteConsultaPadraoPorOperadorMinutoPadrao;
            int tentativasMaximas = (limite * 2) + 5;
            int respostas200 = 0;
            HttpResponseMessage? recusada = null;

            try
            {
                for (int tentativa = 0; tentativa < tentativasMaximas && recusada == null; tentativa++)
                {
                    HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLista, token, null);

                    if (resposta.StatusCode == HttpStatusCode.TooManyRequests)
                    {
                        recusada = resposta;
                    }
                    else
                    {
                        Assert.True(resposta.StatusCode == HttpStatusCode.OK, "Tentativa dentro do teto nao respondeu 200: " + (int)resposta.StatusCode);
                        Assert.True(TemNoStore(resposta), MensagemSemNoStore + "200 dentro do teto " + RotaLista);
                        respostas200++;
                        resposta.Dispose();
                    }
                }

                Assert.True(recusada != null, MensagemSemLimite);
                Assert.True(TemNoStore(recusada!), MensagemSemNoStore + "429 " + RotaLista);
                Assert.True(respostas200 >= limite, "Recusou antes do limite de " + limite.ToString(CultureInfo.InvariantCulture) + ": " + respostas200.ToString(CultureInfo.InvariantCulture));
                string corpo = await recusada!.Content.ReadAsStringAsync();
                JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);
                Assert.True((raiz.GetProperty("detail").GetString() ?? string.Empty) == ConstantsMessage.ErroLimiteRequisicoes, "Texto do 429 diferente da constante");
            }
            finally
            {
                recusada?.Dispose();
            }
        }

        /// <summary>Recusa da politica (403) nao gasta a cota: depois de muitas recusas, a mesma pessoa ainda recebe 200 na consulta.</summary>
        [FatoPostgres]
        public async Task RecusaDaPoliticaNaoGastaACota()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeOutroCargo, Semente.SenhaDeTeste);
            int recusas = ConstantsValues.LimiteConsultaPadraoPorOperadorMinutoPadrao + 10;

            for (int tentativa = 0; tentativa < recusas; tentativa++)
            {
                using HttpResponseMessage recusa = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaFinanceiraRecusada, token, null);
                Assert.True(recusa.StatusCode == HttpStatusCode.Forbidden, MensagemRecusaGastouCota + "esperado 403 e veio " + (int)recusa.StatusCode);
            }

            using HttpResponseMessage depois = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaLista, token, null);
            Assert.True(depois.StatusCode == HttpStatusCode.OK, MensagemRecusaGastouCota + "consulta depois das recusas veio " + (int)depois.StatusCode);
        }

        /// <summary>Verdadeiro quando a resposta traz Cache-Control com no-store (usado pela prova da equipe e pela de EntreLocadoras).</summary>
        public static bool TemNoStore(HttpResponseMessage resposta)
        {
            IEnumerable<string>? valores;
            bool achou = resposta.Headers.TryGetValues(CabecalhoCache, out valores);

            return achou && valores != null && valores.Any(valor => valor.Contains(ConsultaPlataformaListasPgTests.ValorNoStore, StringComparison.OrdinalIgnoreCase));
        }
    }
}
