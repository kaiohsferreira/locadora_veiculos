using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 3: detalhe por id entre locadoras nas rotas de detalhe da consulta da plataforma (PostgreSQL real). A equipe recebe 200
    /// para ids de A e de B, e 404 para ids da operadora e de D; o administrador de A recebe 404 para ids de B; o detalhe do cliente
    /// sem idLocadora responde 400 (ErroClienteExigeLocadora).
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaEntreLocadorasPgTests
    {
        /// <summary>Consulta de detalhe de cliente que exige idLocadora.</summary>
        public const string RotaVerificacaoCliente = "/api/clientes/{0}/verificacao";

        /// <summary>Mensagem quando o detalhe de um id de outra locadora nao responde 404.</summary>
        public const string MensagemDetalheDeOutraLocadoraNao404 = "Detalhe de outra locadora nao respondeu 404: ";

        /// <summary>Mensagem quando o detalhe da propria locadora nao responde 200.</summary>
        public const string MensagemDetalheDaPropriaNao200 = "Detalhe da propria locadora nao respondeu 200: ";

        /// <summary>Mensagem quando o detalhe do cliente sem idLocadora nao responde 400 com o texto do contrato.</summary>
        public const string MensagemClienteSemLocadora = "Detalhe do cliente sem idLocadora fora do contrato: ";

        /// <summary>Rotas de detalhe que recebem o id de uma empresa (veiculo, locacao, venda, seguro, sinistro e contrato).</summary>
        private static string[] RotasDeDetalhe(DadosDaEmpresa empresa)
        {
            string veiculo = empresa.IdVeiculoReserva.ToString(CultureInfo.InvariantCulture);
            string locacao = empresa.IdLocacao.ToString(CultureInfo.InvariantCulture);
            string reserva = empresa.IdReserva.ToString(CultureInfo.InvariantCulture);
            string venda = empresa.IdVenda.ToString(CultureInfo.InvariantCulture);
            string seguro = empresa.IdSeguro.ToString(CultureInfo.InvariantCulture);
            string sinistro = empresa.IdSinistro.ToString(CultureInfo.InvariantCulture);

            return new string[]
            {
                "/api/veiculos/" + veiculo,
                "/api/veiculos/" + veiculo + "/fotos",
                "/api/locacoes/" + locacao,
                "/api/locacoes/retirada/" + reserva,
                "/api/locacoes/" + locacao + "/contrato",
                "/api/vendas/" + venda,
                "/api/seguros/" + seguro,
                "/api/sinistros/" + sinistro,
                "/api/sinistros/" + sinistro + "/historico"
            };
        }

        /// <summary>Equipe: 200 para o detalhe de A e de B; 404 para o detalhe da operadora e de D.</summary>
        [FatoPostgres]
        public async Task Equipe_DetalheEntreLocadoras_200ParaAEB_404ParaOperadoraED()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            await SemearEntradaDaLocacaoAsync(cenario, dados.A.IdLocacao, dados.Mundo.IdAtendenteA);
            await SemearEntradaDaLocacaoAsync(cenario, dados.B.IdLocacao, dados.Mundo.IdVendedorB);
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);

            foreach (string rota in RotasDeDetalhe(dados.A))
            {
                await Esperar(http, token, rota, HttpStatusCode.OK, MensagemDetalheDaPropriaNao200, false);
            }

            foreach (string rota in RotasDeDetalhe(dados.B))
            {
                await Esperar(http, token, rota, HttpStatusCode.OK, MensagemDetalheDaPropriaNao200, false);
            }

            foreach (string rota in RotasDeDetalhe(dados.Operadora))
            {
                await Esperar(http, token, rota, HttpStatusCode.NotFound, MensagemDetalheDeOutraLocadoraNao404, true);
            }

            foreach (string rota in RotasDeDetalhe(dados.D))
            {
                await Esperar(http, token, rota, HttpStatusCode.NotFound, MensagemDetalheDeOutraLocadoraNao404, true);
            }
        }

        /// <summary>Administrador de A: 200 para o detalhe de A e 404 para o detalhe de B.</summary>
        [FatoPostgres]
        public async Task AdministradorDeA_DetalheDeB_Responde404()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            await SemearEntradaDaLocacaoAsync(cenario, dados.A.IdLocacao, dados.Mundo.IdAtendenteA);
            await SemearEntradaDaLocacaoAsync(cenario, dados.B.IdLocacao, dados.Mundo.IdVendedorB);
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);

            foreach (string rota in RotasDeDetalhe(dados.A))
            {
                await Esperar(http, token, rota, HttpStatusCode.OK, MensagemDetalheDaPropriaNao200, false);
            }

            foreach (string rota in RotasDeDetalhe(dados.B))
            {
                await Esperar(http, token, rota, HttpStatusCode.NotFound, MensagemDetalheDeOutraLocadoraNao404, false);
            }
        }

        /// <summary>Multas de uma locacao de outra locadora: o administrador de A recebe 404 (o servico recusa com PodeLerEmpresa); as de A seguem 200.</summary>
        [FatoPostgres]
        public async Task AdministradorDeA_MultasDaLocacaoDeB_Responde404()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);

            await Esperar(http, token, "/api/locacoes/" + dados.A.IdLocacao.ToString(CultureInfo.InvariantCulture) + "/multas", HttpStatusCode.OK, MensagemDetalheDaPropriaNao200, false);
            await Esperar(http, token, "/api/locacoes/" + dados.B.IdLocacao.ToString(CultureInfo.InvariantCulture) + "/multas", HttpStatusCode.NotFound, MensagemDetalheDeOutraLocadoraNao404, false);
        }

        /// <summary>Detalhe do cliente: a equipe sem idLocadora recebe 400 com a mensagem do contrato (nas duas rotas do cliente).</summary>
        [FatoPostgres]
        public async Task Equipe_DetalheDoClienteSemIdLocadora_Responde400ComOContrato()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string verificacao = string.Format(CultureInfo.InvariantCulture, RotaVerificacaoCliente, dados.A.IdCliente);

            string[] rotas = new string[] { verificacao, verificacao + "/documentos" };

            foreach (string rota in rotas)
            {
                using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);
                Assert.True(resposta.StatusCode == HttpStatusCode.BadRequest, MensagemClienteSemLocadora + rota + " (" + (int)resposta.StatusCode + ")");
                Assert.True(ConsultaPlataformaCotaPgTests.TemNoStore(resposta), ConsultaPlataformaCotaPgTests.MensagemSemNoStore + "400 " + rota);

                string corpo = await resposta.Content.ReadAsStringAsync();
                JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);
                string detalhe = raiz.GetProperty("detail").GetString() ?? string.Empty;
                Assert.True(detalhe == ConstantsMessage.ErroClienteExigeLocadora, MensagemClienteSemLocadora + rota + " (texto: " + detalhe + ")");
            }
        }

        /// <summary>Vistoria de entrada da locacao (o contrato so existe com a entrada registrada).</summary>
        private static async Task SemearEntradaDaLocacaoAsync(CenarioPostgres cenario, int idLocacao, int idFuncionario)
        {
            DateTime agora = cenario.Relogio.Agora;
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            db.Vistorias.Add(new Vistoria
            {
                IdLocacao = idLocacao,
                IdFuncionario = idFuncionario,
                Tipo = TipoVistoria.ENTRADA,
                DataHora = agora,
                KmRegistrado = 30000,
                NivelCombustivel = 1m,
                Observacoes = "Entrada da prova 3",
                ComparacaoRealizada = false,
                CreatedAt = agora,
                UpdatedAt = agora
            });
            await db.SaveChangesAsync();
        }

        /// <summary>
        /// Confere o status de uma rota de detalhe. Quando exigeNoStore e verdadeiro (a equipe, no 404 de outra locadora), a
        /// resposta tambem tem de trazer Cache-Control com no-store. Quem nao e da equipe nao recebe o cabecalho.
        /// </summary>
        private static async Task Esperar(HttpClient http, string token, string rota, HttpStatusCode esperado, string mensagem, bool exigeNoStore)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);
            Assert.True(resposta.StatusCode == esperado, mensagem + rota + " (recebeu " + (int)resposta.StatusCode + ")");

            if (exigeNoStore)
            {
                Assert.True(ConsultaPlataformaCotaPgTests.TemNoStore(resposta), ConsultaPlataformaCotaPgTests.MensagemSemNoStore + "404 " + rota);
            }
        }
    }
}
