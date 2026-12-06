using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 9 em PostgreSQL real: a equipe da plataforma com idLocadora de A (ou de B) recebe exatamente as mesmas linhas (ids) e
    /// os mesmos numeros (contagens, somas e totais) que o administrador da propria locadora recebe sem filtro. A comparacao e
    /// feita sobre o JSON inteiro, sem os cinco campos que so a visao da equipe acrescenta (idLocadora, nomeLocadora,
    /// listasCortadas, retiradasTotal e devolucoesTotal; lista em PropriedadesDaVisaoDaEquipe). A falha lista todas as rotas
    /// que divergiram.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class ConsultaPlataformaIgualdadePgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 4, 10, 0, 0);

        /// <summary>Nome do parametro de locadora nas rotas.</summary>
        public const string NomeParametroIdLocadora = "idLocadora";

        /// <summary>Campo de locadora que so a visao da equipe acrescenta; sai da comparacao.</summary>
        public const string PropriedadeIdLocadora = "idLocadora";

        /// <summary>Campo com o nome da locadora que so a visao da equipe acrescenta; sai da comparacao.</summary>
        public const string PropriedadeNomeLocadora = "nomeLocadora";

        /// <summary>Valor de venda das propostas de compra ENVIADAS semeadas nas locadoras A e B.</summary>
        public const decimal ValorDaPropostaDoCenario = 45000m;

        /// <summary>Placa do veiculo da proposta da locadora A (numero 06 do cenario, que as outras semeaduras nao usam).</summary>
        public const string PlacaVeiculoPropostaA = "CPL0601";

        /// <summary>Placa do veiculo da proposta da locadora B (numero 07 do cenario, que as outras semeaduras nao usam).</summary>
        public const string PlacaVeiculoPropostaB = "CPL0701";

        /// <summary>Codigo HTTP de sucesso, para comparar com o status das respostas.</summary>
        public const int StatusSucesso = (int)HttpStatusCode.OK;

        /// <summary>Nome da propriedade da lista principal de uma pagina (PaginaVO.Itens, em camelCase no JSON).</summary>
        public const string PropriedadeItens = "itens";

        /// <summary>Separador dos segmentos do caminho dos itens (um nivel de objeto por segmento).</summary>
        public const string SeparadorDoCaminho = ".";

        /// <summary>Propriedade do objeto de topo que traz a pagina (ReturnTitulosFinanceirosVO.Pagina, em camelCase no JSON).</summary>
        public const string PropriedadePagina = "pagina";

        /// <summary>Caminho da lista de titulos financeiros: pagina.itens (a lista fica dentro da pagina, nao no topo).</summary>
        public const string CaminhoDosTitulos = PropriedadePagina + SeparadorDoCaminho + PropriedadeItens;

        /// <summary>Nome da lista de retiradas do painel do dia (ReturnPainelDiarioVO.Retiradas, em camelCase no JSON).</summary>
        public const string PropriedadeRetiradas = "retiradas";

        /// <summary>Falha da rota de lista quando a resposta do administrador da locadora A nao traz itens.</summary>
        public const string MensagemSemItensNoAdministradorA = "a resposta do administrador da locadora A veio sem itens, e o cenario tem dados nesta rota.";

        /// <summary>Falha da rota de lista quando a resposta do administrador da locadora B nao traz itens (rota que o cenario preenche para a B).</summary>
        public const string MensagemSemItensNoAdministradorB = "a resposta do administrador da locadora B veio sem itens, e o cenario tem dados da locadora B nesta rota.";

        /// <summary>Campo de corte do painel do dia que so o modo da equipe acrescenta (contrato, decisao A15a); fica fora da comparacao.</summary>
        public const string PropriedadeListasCortadas = "listasCortadas";

        /// <summary>Total de retiradas do painel do dia que so o modo da equipe acrescenta (contrato, decisao A15b); fica fora da comparacao.</summary>
        public const string PropriedadeRetiradasTotal = "retiradasTotal";

        /// <summary>Total de devolucoes do painel do dia que so o modo da equipe acrescenta (contrato, decisao A15b); fica fora da comparacao.</summary>
        public const string PropriedadeDevolucoesTotal = "devolucoesTotal";

        /// <summary>Prefixo da falha que lista todas as divergencias entre a equipe e o administrador da locadora.</summary>
        public const string PrefixoDaFalhaDeDivergencias = "Divergencias entre a equipe e o administrador da locadora (todas as rotas que falharam): ";

        /// <summary>Separador entre as divergencias na mensagem da falha.</summary>
        public const string SeparadorDeDivergencias = " || ";

        /// <summary>Campos que a visao da equipe acrescenta e que a comparacao ignora. As linhas e os numeros dos cartoes continuam comparados.</summary>
        private static readonly HashSet<string> PropriedadesDaVisaoDaEquipe = new HashSet<string>
        {
            PropriedadeIdLocadora,
            PropriedadeNomeLocadora,
            PropriedadeListasCortadas,
            PropriedadeRetiradasTotal,
            PropriedadeDevolucoesTotal
        };

        /// <summary>
        /// Rotas das listas e dos indicadores das telas padrao que a prova compara. ExigeItens = false nas rotas que nao sao lista de
        /// topo (indicadores e resumos). PropriedadeDosItens e o caminho, com um segmento por nivel de objeto, ate o array da lista
        /// (ex.: pagina.itens nos titulos). ExigeItensDaB marca as rotas em que o cenario tem dado da locadora B (a B
        /// tambem tem de trazer itens nelas). A da proposta semeada da B esta em "Vendas: negociacoes".
        /// </summary>
        private static readonly RotaDaIgualdade[] Rotas = new RotaDaIgualdade[]
        {
            new RotaDaIgualdade("Frota: listagem de veiculos", "/api/veiculos", true, PropriedadeItens, true),
            new RotaDaIgualdade("Manutencao: lista de ordens", "/api/manutencoes", true, PropriedadeItens, true),
            new RotaDaIgualdade("Manutencao: alertas de revisao", "/api/manutencoes/alertas", true, PropriedadeItens, true),
            new RotaDaIgualdade("Manutencao: resumo", "/api/manutencoes/resumo", false),
            new RotaDaIgualdade("Seguros: lista", "/api/seguros", true, PropriedadeItens, true),
            new RotaDaIgualdade("Sinistros: lista", "/api/sinistros", true, PropriedadeItens, true),
            new RotaDaIgualdade("Vendas: negociacoes", "/api/vendas/negociacoes", true, PropriedadeItens, true),
            new RotaDaIgualdade("Vendas: resumo", "/api/vendas/negociacoes/resumo", false),
            new RotaDaIgualdade("Visao geral", "/api/painel/visao-geral", false),
            new RotaDaIgualdade("Painel financeiro: indicadores", "/api/painel/financeiro?de=2026-11-01&ate=2026-12-31", false),
            new RotaDaIgualdade("Painel financeiro: titulos", "/api/painel/financeiro/titulos?de=2026-11-01&ate=2026-12-31", true, CaminhoDosTitulos, true),
            new RotaDaIgualdade("Painel operacional: hoje", "/api/painel-operacional/hoje", true, PropriedadeRetiradas, true),
            new RotaDaIgualdade("Clientes: fila de verificacao", "/api/clientes/verificacoes", true, PropriedadeItens, true)
        };

        /// <summary>
        /// Equipe com idLocadora de A recebe o mesmo que o administrador de A sem filtro, em todas as rotas comparadas. Alem da
        /// igualdade, a resposta do administrador de A tem itens nas rotas de lista: duas respostas vazias nao passam.
        /// </summary>
        [FatoPostgres]
        public async Task EquipeComIdLocadoraDeAVeOsMesmosDadosDoAdministradorDeA()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            await SemearPropostaDaLocadoraAAsync(cenario, comum);
            await SemearPropostaDaLocadoraBAsync(cenario, comum);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string tokenAdminA = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfAdminA, Semente.SenhaDeTeste);

            List<string> divergencias = await CompararRotasAsync(http, tokenEquipe, tokenAdminA, comum.A.IdEmpresa, ehLocadoraB: false, MensagemSemItensNoAdministradorA);

            AfirmarSemDivergencias(divergencias);
        }

        /// <summary>Equipe com idLocadora de B recebe o mesmo que o administrador de B sem filtro, em todas as rotas comparadas.</summary>
        [FatoPostgres]
        public async Task EquipeComIdLocadoraDeBVeOsMesmosDadosDoAdministradorDeB()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataformaPaineisResultado resultado = await CenarioConsultaPlataformaPaineis.CriarAsync(cenario);
            CenarioConsultaPlataforma comum = resultado.Comum;
            await SemearPropostaDaLocadoraAAsync(cenario, comum);
            await SemearPropostaDaLocadoraBAsync(cenario, comum);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string tokenAdminB = await ClienteHttp.LoginFuncionarioAsync(http, comum.CpfAdminB, Semente.SenhaDeTeste);

            List<string> divergencias = await CompararRotasAsync(http, tokenEquipe, tokenAdminB, comum.B.IdEmpresa, ehLocadoraB: true, MensagemSemItensNoAdministradorB);

            AfirmarSemDivergencias(divergencias);
        }

        /// <summary>
        /// Falha com a lista inteira de divergencias na mensagem (o Assert.Empty mostra so os primeiros itens da colecao).
        /// </summary>
        private static void AfirmarSemDivergencias(List<string> divergencias)
        {
            Assert.True(divergencias.Count == 0, PrefixoDaFalhaDeDivergencias + string.Join(SeparadorDeDivergencias, divergencias));
        }

        /// <summary>Semeia, no banco do cenario, uma proposta de compra ENVIADA de um cliente da locadora A para um veiculo novo dela.</summary>
        private static async Task SemearPropostaDaLocadoraAAsync(CenarioPostgres cenario, CenarioConsultaPlataforma comum)
        {
            await SemearPropostaAsync(cenario, comum, comum.A.IdEmpresa, comum.A.IdCliente, PlacaVeiculoPropostaA);
        }

        /// <summary>Semeia, no banco do cenario, uma proposta de compra ENVIADA de um cliente da locadora B para um veiculo novo dela.</summary>
        private static async Task SemearPropostaDaLocadoraBAsync(CenarioPostgres cenario, CenarioConsultaPlataforma comum)
        {
            await SemearPropostaAsync(cenario, comum, comum.B.IdEmpresa, comum.B.IdCliente, PlacaVeiculoPropostaB);
        }

        /// <summary>Cria o veiculo (DISPONIVEL, com valor de venda) e a proposta ENVIADA dele no momento do cenario.</summary>
        private static async Task SemearPropostaAsync(CenarioPostgres cenario, CenarioConsultaPlataforma comum, int idEmpresa, int idCliente, string placa)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idVeiculo = await Semente.VeiculoAsync(db, idEmpresa, comum.Mundo.IdCategoria, placa, StatusVeiculo.DISPONIVEL, ValorDaPropostaDoCenario, MomentoDoCenario);
            await Semente.PropostaAsync(db, idVeiculo, idCliente, ValorDaPropostaDoCenario, MomentoDoCenario);
        }

        /// <summary>
        /// Compara a resposta da equipe (com idLocadora) e a do administrador (sem filtro) rota a rota. A resposta do administrador
        /// da locadora tem de trazer itens nas rotas de lista que a locadora exige (ExigeItens; na locadora B, tambem ExigeItensDaB).
        /// </summary>
        private static async Task<List<string>> CompararRotasAsync(HttpClient http, string tokenEquipe, string tokenAdministrador, int idLocadora, bool ehLocadoraB, string mensagemSemItens)
        {
            List<string> divergencias = new List<string>();

            foreach (RotaDaIgualdade rota in Rotas)
            {
                (int statusEquipe, string canonicoEquipe, _) = await LerRespostaAsync(http, tokenEquipe, UrlComLocadora(rota.Caminho, idLocadora));
                (int statusAdministrador, string canonicoAdministrador, JsonElement jsonAdministrador) = await LerRespostaAsync(http, tokenAdministrador, rota.Caminho);

                if (statusEquipe != StatusSucesso || statusAdministrador != StatusSucesso)
                {
                    divergencias.Add(rota.Nome + ": status " + statusEquipe.ToString(CultureInfo.InvariantCulture) + " da equipe e " + statusAdministrador.ToString(CultureInfo.InvariantCulture) + " do administrador.");
                }
                else if (canonicoEquipe != canonicoAdministrador)
                {
                    divergencias.Add(rota.Nome + ": os dados da equipe com idLocadora diferem dos do administrador da locadora.");
                }
                else if (ExigeItensNaLocadora(rota, ehLocadoraB) && ContarItensDaPropriedade(jsonAdministrador, rota.PropriedadeDosItens) == 0)
                {
                    divergencias.Add(rota.Nome + ": " + mensagemSemItens);
                }
            }

            return divergencias;
        }

        /// <summary>Verdadeiro quando a rota exige itens na locadora: sempre ExigeItens; na locadora B, so as rotas com ExigeItensDaB.</summary>
        private static bool ExigeItensNaLocadora(RotaDaIgualdade rota, bool ehLocadoraB)
        {
            return rota.ExigeItens && (!ehLocadoraB || rota.ExigeItensDaB);
        }

        /// <summary>
        /// Quantidade de itens da lista do caminho (segmentos separados por SeparadorDoCaminho, cada um uma propriedade do objeto
        /// daquele nivel, lidos no JSON). O ultimo segmento tem de ser um array. Zero quando um segmento falta, o tipo nao confere
        /// ou o objeto raiz nao e um objeto. Nao ha busca em texto.
        /// </summary>
        private static int ContarItensDaPropriedade(JsonElement raiz, string caminho)
        {
            JsonElement atual = raiz;

            foreach (string segmento in caminho.Split(SeparadorDoCaminho, StringSplitOptions.None))
            {
                if (atual.ValueKind != JsonValueKind.Object || !atual.TryGetProperty(segmento, out JsonElement proximo))
                {
                    return 0;
                }

                atual = proximo;
            }

            if (atual.ValueKind != JsonValueKind.Array)
            {
                return 0;
            }

            return atual.GetArrayLength();
        }

        /// <summary>Status, forma canonica (comparada) e JSON da resposta (lido pela contagem de itens). Sem sucesso, canonico vazio.</summary>
        private static async Task<(int Status, string Canonico, JsonElement Json)> LerRespostaAsync(HttpClient http, string token, string url)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
            int status = (int)resposta.StatusCode;

            if (!resposta.IsSuccessStatusCode)
            {
                return (status, string.Empty, default(JsonElement));
            }

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);
            StringBuilder saida = new StringBuilder();
            EscreverCanonico(json, saida);

            return (status, saida.ToString(), json);
        }

        private static string UrlComLocadora(string caminho, int idLocadora)
        {
            string separador = caminho.Contains('?') ? "&" : "?";

            return caminho + separador + NomeParametroIdLocadora + "=" + idLocadora.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Escreve o JSON em forma canonica: propriedades em ordem, sem os campos da visao da equipe, arrays na ordem recebida.</summary>
        private static void EscreverCanonico(JsonElement elemento, StringBuilder saida)
        {
            if (elemento.ValueKind == JsonValueKind.Object)
            {
                List<JsonProperty> propriedades = elemento.EnumerateObject()
                    .Where((JsonProperty propriedade) => !PropriedadesDaVisaoDaEquipe.Contains(propriedade.Name))
                    .OrderBy((JsonProperty propriedade) => propriedade.Name, StringComparer.Ordinal)
                    .ToList();

                saida.Append('{');

                foreach (JsonProperty propriedade in propriedades)
                {
                    saida.Append(propriedade.Name).Append(':');
                    EscreverCanonico(propriedade.Value, saida);
                    saida.Append(',');
                }

                saida.Append('}');
            }
            else if (elemento.ValueKind == JsonValueKind.Array)
            {
                saida.Append('[');

                foreach (JsonElement item in elemento.EnumerateArray())
                {
                    EscreverCanonico(item, saida);
                    saida.Append(',');
                }

                saida.Append(']');
            }
            else
            {
                saida.Append(elemento.GetRawText());
            }
        }

        /// <summary>
        /// Uma rota comparada: o nome que aparece na falha, o caminho (com a query de periodo, quando houver), se a rota de lista
        /// exige itens (ExigeItens) e se a locadora B tambem tem de trazer itens nela (ExigeItensDaB; so conta quando ExigeItens e
        /// verdadeiro, e so na comparacao da locadora B).
        /// </summary>
        private sealed record RotaDaIgualdade(string Nome, string Caminho, bool ExigeItens = true, string PropriedadeDosItens = PropriedadeItens, bool ExigeItensDaB = false);
    }
}
