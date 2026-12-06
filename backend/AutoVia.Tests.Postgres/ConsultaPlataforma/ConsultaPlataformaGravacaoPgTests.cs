using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 4: a equipe da plataforma nao grava em rotas reais de telas padrao e de operacao (403 com o texto aprovado, banco sem
    /// mudanca), e o administrador da locadora dona do registro passa do filtro (a resposta nao e a recusa da equipe).
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaGravacaoPgTests
    {
        /// <summary>Tabelas que as gravacoes poderiam mudar (conferidas antes e depois).</summary>
        public static readonly string[] TabelasDasGravacoes = new string[]
        {
            "empresa", "funcionario", "veiculo", "veiculo_foto", "cliente", "cliente_locadora", "reserva", "locacao", "venda", "pagamento",
            "manutencao", "seguro", "sinistro", "vistoria", "avaria", "contrato_locacao", "proposta_compra"
        };

        /// <summary>Consulta do numero de linhas de uma tabela.</summary>
        public const string SqlContagemTabela = "SELECT COUNT(*) FROM {0}";

        /// <summary>Consulta da soma das datas de atualizacao de uma tabela.</summary>
        public const string SqlSomaAtualizacaoTabela = "SELECT COALESCE(SUM(EXTRACT(EPOCH FROM updated_at)), 0)::bigint FROM {0}";

        /// <summary>Rotas em que a politica de cargo responde 403 antes do filtro (ReservaController e PropostaCompraController), como o filtro documenta.</summary>
        public const int QuantidadeRotasComPoliticaAntes = 2;

        /// <summary>Mensagem quando a gravacao da equipe nao volta 403 com o texto aprovado.</summary>
        public const string MensagemGravacaoNaoRecusada = "Gravacao da equipe nao recusada com o texto aprovado: ";

        /// <summary>Mensagem quando o administrador da locadora dona e recusado pelo filtro da equipe.</summary>
        public const string MensagemDonoRecusado = "Administrador da locadora dona foi recusado pelo filtro da equipe: ";

        /// <summary>Mensagem quando a gravacao da equipe muda o banco.</summary>
        public const string MensagemBancoMudouNaGravacao = "A gravacao da equipe mudou o banco: ";

        /// <summary>Gravacao de uma rota real, com o metodo e o controller (para a mensagem) e se o administrador dono deve passar do filtro.</summary>
        private sealed record AlvoDeGravacao(HttpMethod Metodo, string Rota, string Controller, bool DonoPassaDoFiltro);

        /// <summary>Equipe: cada gravacao volta 403 com o texto aprovado e o banco nao muda; o dono passa do filtro.</summary>
        [FatoPostgres]
        public async Task EquipeNaoGrava_EmTelasPadraoEDeOperacao_EBancoNaoMuda()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            int idVistoria = await SemearEntradaAsync(cenario, dados);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string tokenDono = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);
            List<string> antes = await FotoDoBancoAsync(cenario);

            List<string> desvios = new List<string>();
            List<string> politicaPrimeiro = new List<string>();

            foreach (AlvoDeGravacao alvo in Alvos(dados, idVistoria))
            {
                using HttpResponseMessage negada = await EnviarGravacaoAsync(http, alvo, tokenEquipe);
                string corpo = await negada.Content.ReadAsStringAsync();
                JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);
                string detalhe = raiz.TryGetProperty("detail", out JsonElement texto) ? (texto.GetString() ?? string.Empty) : string.Empty;
                string rotulo = alvo.Controller + " " + alvo.Metodo + " " + alvo.Rota;

                if (negada.StatusCode != HttpStatusCode.Forbidden)
                {
                    desvios.Add(rotulo + " respondeu " + (int)negada.StatusCode);
                }
                else if (detalhe != ConstantsMessage.ErroEquipePlataformaSomenteConsulta && detalhe != ConstantsMessage.ErroAcessoNegado)
                {
                    desvios.Add(rotulo + " respondeu 403 com o texto: " + detalhe);
                }
                else if (detalhe == ConstantsMessage.ErroAcessoNegado)
                {
                    politicaPrimeiro.Add(rotulo);
                }

                if (alvo.DonoPassaDoFiltro)
                {
                    using HttpResponseMessage dono = await EnviarGravacaoAsync(http, alvo, tokenDono);
                    string corpoDono = await dono.Content.ReadAsStringAsync();
                    Assert.True(dono.StatusCode != HttpStatusCode.Forbidden || !corpoDono.Contains(ConstantsMessage.ErroEquipePlataformaSomenteConsulta, StringComparison.Ordinal), MensagemDonoRecusado + alvo.Controller + " " + alvo.Rota);
                }
            }

            List<string> depois = await FotoDoBancoAsync(cenario);
            Assert.True(antes.SequenceEqual(depois), MensagemBancoMudouNaGravacao + string.Join(" | ", antes.Except(depois)));
            Assert.True(desvios.Count == 0, MensagemGravacaoNaoRecusada + string.Join(" || ", desvios));
            Assert.True(politicaPrimeiro.Count == QuantidadeRotasComPoliticaAntes, "Rotas em que a politica responde antes da recusa mudaram: " + string.Join(" || ", politicaPrimeiro));
        }

        /// <summary>Envia a gravacao sem dados de negocio: multipart vazio para os controllers que pedem formulario, JSON vazio nos demais.</summary>
        private static async Task<HttpResponseMessage> EnviarGravacaoAsync(HttpClient http, AlvoDeGravacao alvo, string token)
        {
            bool formulario = alvo.Controller == nameof(AutoVia.Api.Controllers.AvariaController) || alvo.Controller == nameof(AutoVia.Api.Controllers.VeiculoFotoController);
            HttpRequestMessage requisicao = new HttpRequestMessage(alvo.Metodo, alvo.Rota);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            requisicao.Content = formulario ? new MultipartFormDataContent() : new StringContent("{}", Encoding.UTF8, "application/json");

            return await http.SendAsync(requisicao);
        }

        /// <summary>Uma gravacao por controller das telas padrao (cadastros) e de operacao (vistoria, avaria, pagamento, sinistro e cliente).</summary>
        private static List<AlvoDeGravacao> Alvos(CenarioConsultaPlataforma dados, int idVistoria)
        {
            string locacao = dados.A.IdLocacao.ToString(CultureInfo.InvariantCulture);
            string veiculo = dados.A.IdVeiculoReserva.ToString(CultureInfo.InvariantCulture);
            string cliente = dados.A.IdCliente.ToString(CultureInfo.InvariantCulture);
            string sinistro = dados.A.IdSinistro.ToString(CultureInfo.InvariantCulture);
            string pagamento = dados.A.IdPagamentoLocacao.ToString(CultureInfo.InvariantCulture);
            string vistoria = idVistoria.ToString(CultureInfo.InvariantCulture);

            return new List<AlvoDeGravacao>
            {
                new AlvoDeGravacao(HttpMethod.Post, "/api/veiculos", "VeiculoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/veiculos/" + veiculo + "/fotos", "VeiculoFotoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/reservas", "ReservaController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/locacoes", "LocacaoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/vendas", "VendaController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/manutencoes", "ManutencaoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/seguros", "SeguroController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/sinistros", "SinistroController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/pagamentos", "PagamentoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/propostas-compra", "PropostaCompraController", false),
                new AlvoDeGravacao(HttpMethod.Post, "/api/locacoes/" + locacao + "/vistorias/entrada", "VistoriaController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/vistorias/" + vistoria + "/avarias", "AvariaController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/locacoes/" + locacao + "/devolucao", "DevolucaoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/locacoes/" + locacao + "/contrato/assinatura", "ContratoLocacaoController", true),
                new AlvoDeGravacao(HttpMethod.Post, "/api/locacoes/" + locacao + "/cobrancas-extras/apuracao", "CobrancasExtrasController", true),
                new AlvoDeGravacao(HttpMethod.Patch, "/api/clientes/" + cliente + "/verificacao", "ClienteController", false),
                new AlvoDeGravacao(HttpMethod.Patch, "/api/sinistros/" + sinistro + "/status", "SinistroController", false),
                new AlvoDeGravacao(HttpMethod.Patch, "/api/pagamentos/" + pagamento + "/baixa", "PagamentoController", false),
            };
        }

        /// <summary>Semeia a vistoria de entrada da locacao A (a avaria da prova precisa dela) e devolve o id.</summary>
        private static async Task<int> SemearEntradaAsync(CenarioPostgres cenario, CenarioConsultaPlataforma dados)
        {
            DateTime agora = cenario.Relogio.Agora;
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            Vistoria entrada = new Vistoria
            {
                IdLocacao = dados.A.IdLocacao,
                IdFuncionario = dados.Mundo.IdAtendenteA,
                Tipo = TipoVistoria.ENTRADA,
                DataHora = agora,
                KmRegistrado = 30000,
                NivelCombustivel = 1m,
                Observacoes = "Entrada da prova 4",
                ComparacaoRealizada = false,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Vistorias.Add(entrada);
            await db.SaveChangesAsync();

            return entrada.IdVistoria;
        }

        /// <summary>Contagem e soma de updated_at das tabelas das gravacoes, em texto (para comparar antes e depois).</summary>
        private static async Task<List<string>> FotoDoBancoAsync(CenarioPostgres cenario)
        {
            List<string> foto = new List<string>();

            foreach (string tabela in TabelasDasGravacoes)
            {
                long? contagem = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlContagemTabela, tabela));
                long? soma = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlSomaAtualizacaoTabela, tabela));
                foto.Add(tabela + "|" + contagem + "|" + soma);
            }

            return foto;
        }
    }
}
