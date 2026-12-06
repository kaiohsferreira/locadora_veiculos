using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Etapa (a) da consulta da plataforma no PostgreSQL real: a equipe AUTOVIA consulta as listas e os detalhes de todas as
    /// locadoras (com e sem idLocadora), recebe 200 com Cache-Control no-store, e a consulta nao grava nada no banco.
    /// Tambem prova a recusa da gravacao da locadora com idLocadora (403). O cartao da retirada para a equipe fica na prova do cartao.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaListasPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 4, 10, 0, 0);

        /// <summary>Cabecalho de cache da resposta da consulta.</summary>
        public const string CabecalhoCache = "Cache-Control";

        /// <summary>Valor esperado do cabecalho de cache na consulta da equipe.</summary>
        public const string ValorNoStore = "no-store";

        /// <summary>Parametro de filtro da locadora nas rotas.</summary>
        public const string NomeParametroLocadora = "idLocadora";

        /// <summary>Mensagem da prova quando a rota nao responde 200.</summary>
        public const string MensagemRotaSem200 = "Rota da equipe nao respondeu 200: ";

        /// <summary>Mensagem da prova quando a resposta da equipe nao traz no-store.</summary>
        public const string MensagemRotaSemNoStore = "Rota da equipe sem Cache-Control no-store: ";

        /// <summary>Mensagem da prova quando o banco mudou depois das consultas da equipe.</summary>
        public const string MensagemBancoMudou = "A consulta da equipe mudou o banco: ";

        /// <summary>Rota do cartao da retirada (SEM o atributo de consulta).</summary>
        public const string RotaCartaoRetirada = "/api/locacoes/retirada/{0}/cartao";

        /// <summary>Consulta do numero de linhas de uma tabela (sem filtro de locadora).</summary>
        public const string SqlContagem = "SELECT COUNT(*) FROM {0}";

        /// <summary>Consulta da soma das datas de atualizacao de uma tabela, para pegar mudanca sem mudar a contagem.</summary>
        public const string SqlSomaAtualizacao = "SELECT COALESCE(SUM(EXTRACT(EPOCH FROM updated_at)), 0)::bigint FROM {0}";

        /// <summary>Tabelas que as telas padrao leem e que a equipe nao pode alterar.</summary>
        public static readonly string[] TabelasLidas = new string[]
        {
            "empresa", "funcionario", "veiculo", "cliente_locadora", "reserva", "locacao", "venda", "pagamento", "manutencao", "seguro", "sinistro"
        };

        /// <summary>Rotas de lista e de detalhe da lista fechada que o cenario consegue montar (a etapa (a) cobre estas).</summary>
        internal static string[] RotasDaEquipe(CenarioConsultaPlataforma cenario)
        {
            return new string[]
            {
                "/api/veiculos",
                "/api/veiculos/" + cenario.A.IdVeiculoReserva.ToString(CultureInfo.InvariantCulture),
                "/api/veiculos/" + cenario.A.IdVeiculoReserva.ToString(CultureInfo.InvariantCulture) + "/fotos",
                "/api/painel/visao-geral",
                "/api/painel/financeiro",
                "/api/painel/financeiro/titulos",
                "/api/painel-operacional/hoje",
                "/api/locacoes",
                "/api/locacoes/" + cenario.A.IdLocacao.ToString(CultureInfo.InvariantCulture),
                "/api/locacoes/retirada/" + cenario.A.IdReserva.ToString(CultureInfo.InvariantCulture),
                "/api/clientes/verificacoes",
                "/api/vendas/negociacoes",
                "/api/vendas/negociacoes/resumo",
                "/api/vendas/" + cenario.A.IdVenda.ToString(CultureInfo.InvariantCulture),
                "/api/manutencoes",
                "/api/manutencoes/alertas",
                "/api/manutencoes/resumo",
                "/api/seguros",
                "/api/seguros/" + cenario.A.IdSeguro.ToString(CultureInfo.InvariantCulture),
                "/api/sinistros",
                "/api/sinistros/" + cenario.A.IdSinistro.ToString(CultureInfo.InvariantCulture),
                "/api/sinistros/" + cenario.A.IdSinistro.ToString(CultureInfo.InvariantCulture) + "/historico",
                "/api/painel/custo-resultado-frota"
            };
        }

        /// <summary>Equipe AUTOVIA ADMINISTRADOR: toda rota da lista responde 200 sem filtro, com a locadora A e com a operadora (no-store em todas).</summary>
        [FatoPostgres]
        public async Task Equipe_TodasAsRotasDaLista_Respondem200ComNoStore()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);

            foreach (string rota in RotasDaEquipe(dados))
            {
                await VerificarRotaAsync(http, token, rota);
                await VerificarRotaAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarRotaAsync(http, token, Com(rota, dados.Operadora.IdEmpresa));
            }

            foreach (string rota in RotasDeClienteQueExigemLocadora(dados))
            {
                await VerificarRotaAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarRotaAsync(http, token, Com(rota, dados.B.IdEmpresa));
            }
        }

        /// <summary>Detalhes de cliente que a equipe so consulta com idLocadora (sem ele, 400).</summary>
        internal static string[] RotasDeClienteQueExigemLocadora(CenarioConsultaPlataforma cenario)
        {
            string idCliente = cenario.A.IdCliente.ToString(CultureInfo.InvariantCulture);

            return new string[]
            {
                "/api/clientes/" + idCliente + "/verificacao",
                "/api/clientes/" + idCliente + "/verificacao/documentos"
            };
        }

        /// <summary>Administrador da locadora A: sem filtro ve a propria locadora; com idLocadora de B recebe 403.</summary>
        [FatoPostgres]
        public async Task AdministradorDeA_SemFiltroRespondeEComIdLocadoraDeBRecusa()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);

            using HttpResponseMessage semFiltro = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/veiculos", tokenA, null);
            Assert.True(semFiltro.StatusCode == HttpStatusCode.OK, MensagemRotaSem200 + "/api/veiculos (admin A, sem filtro)");

            using HttpResponseMessage comB = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/veiculos?" + NomeParametroLocadora + "=" + dados.B.IdEmpresa.ToString(CultureInfo.InvariantCulture), tokenA, null);
            Assert.Equal(HttpStatusCode.Forbidden, comB.StatusCode);
        }

        /// <summary>Prova 2 (parcial): as consultas da equipe nao mudam nenhuma tabela lida pelas telas (contagem e soma de updated_at).</summary>
        [FatoPostgres]
        public async Task ConsultasDaEquipe_NaoMudamOBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);

            List<string> antes = await FotoDasTabelasAsync(cenario);

            foreach (string rota in RotasDaEquipe(dados))
            {
                await VerificarRotaAsync(http, token, rota);
            }

            foreach (string rota in RotasDeClienteQueExigemLocadora(dados))
            {
                await VerificarRotaAsync(http, token, Com(rota, dados.A.IdEmpresa));
            }

            List<string> depois = await FotoDasTabelasAsync(cenario);

            Assert.Equal(antes, depois);
        }

        /// <summary>Confere uma rota: 200 e Cache-Control com no-store.</summary>
        private static async Task VerificarRotaAsync(HttpClient http, string token, string rota)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);

            Assert.True(resposta.StatusCode == HttpStatusCode.OK, MensagemRotaSem200 + rota + " (" + (int)resposta.StatusCode + ")");

            IEnumerable<string>? cache;
            bool temCache = resposta.Headers.TryGetValues(CabecalhoCache, out cache);
            bool noStore = temCache && cache != null && cache.Any(valor => valor.Contains(ValorNoStore, StringComparison.OrdinalIgnoreCase));

            Assert.True(noStore, MensagemRotaSemNoStore + rota);
        }

        private static string Com(string rota, int idLocadora)
        {
            string separador = rota.Contains('?') ? "&" : "?";

            return rota + separador + NomeParametroLocadora + "=" + idLocadora.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Contagem e soma de updated_at de cada tabela lida, em texto (para comparar antes e depois).</summary>
        private static async Task<List<string>> FotoDasTabelasAsync(CenarioPostgres cenario)
        {
            List<string> foto = new List<string>();

            foreach (string tabela in TabelasLidas)
            {
                long? contagem = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlContagem, tabela));
                long? soma = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlSomaAtualizacao, tabela));
                foto.Add(tabela + "|" + contagem + "|" + soma);
            }

            return foto;
        }
    }
}
