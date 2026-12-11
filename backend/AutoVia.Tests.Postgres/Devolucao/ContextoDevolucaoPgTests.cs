using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using System;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Devolucao
{
    /// <summary>
    /// GET /api/locacoes/{id}/devolucao pela API em PostgreSQL real: o contexto da devolucao nao pode estourar sem transacao (a leitura
    /// da politica sem trava). Quatro casos: sem contrato com politica ativa; contrato sem tabela e politica criada depois; contrato
    /// com tabela; sem contrato e sem politica (totais nulos, 200). O contrato entra direto no banco, com documento e hash montados
    /// por RegrasContratoLocacao. So roda com AUTOVIA_TESTE_PG_CONEXAO.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ContextoDevolucaoPgTests
    {
        private const string CpfAtendente = "00000000272";
        private const string RotaDevolucao = "api/locacoes/{0}/devolucao";
        private const string PropTotalExtras = "totalExtras";
        private const string PropTotalExtrasStr = "totalExtrasStr";
        private const string PropValorTotalPrevisto = "valorTotalPrevisto";
        private const string PropValorTotalPrevistoStr = "valorTotalPrevistoStr";
        private const int KmEntrada = 30000;
        private const int KmSaida = 30100;
        private static readonly DateTime Momento = new DateTime(2026, 11, 30, 10, 0, 0);

        private sealed record Cena(CenarioPostgres Cenario, MundoVenda Mundo, int IdLocacao, HttpClient Http, string Token);

        [FatoPostgres]
        public async Task SemContratoComPoliticaAtiva_Responde200ComTotalCalculado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, true, true);

            await ConferirTotalPositivoAsync(cena);
        }

        [FatoPostgres]
        public async Task ContratoSemTabelaComPoliticaCriadaDepois_Responde200ComTotalCalculado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, false, true);
            await InserirContratoAsync(cena, false);
            await InserirConfiguracaoAsync(cena);

            await ConferirTotalPositivoAsync(cena);
        }

        [FatoPostgres]
        public async Task ContratoComTabela_Responde200ComTotalCalculado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, true, true);
            await InserirContratoAsync(cena, true);

            await ConferirTotalPositivoAsync(cena);
        }

        [FatoPostgres]
        public async Task SemContratoESemPolitica_Responde200ComTotaisNulos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, false, true);

            using HttpResponseMessage resposta = await GetDevolucaoAsync(cena);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            ConferirTotaisNulos(corpo);
        }

        [FatoPostgres]
        public async Task ContratoSemTabelaESemPolitica_Responde200ComTotaisNulos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, false, true);
            await InserirContratoAsync(cena, false);

            using HttpResponseMessage resposta = await GetDevolucaoAsync(cena);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            ConferirTotaisNulos(corpo);
        }

        [FatoPostgres]
        public async Task ContextoDevolucaoTrazONomeDoClienteDaLocacao()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Cena cena = await PrepararAsync(cenario, false, false);

            using HttpResponseMessage resposta = await GetDevolucaoAsync(cena);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            await using AutoViaDbContext db = cena.Cenario.CriarContextoSemEscopo();
            Cliente cliente = await db.Clientes.AsNoTracking().SingleAsync(x => x.IdCliente == cena.Mundo.IdClienteA1);
            Assert.Equal(cliente.Nome, corpo.GetProperty("nomeCliente").GetString());
        }

        /// <summary>Sem politica da categoria, o contexto devolve os totais NULOS (O-5 e O-9), nunca zero.</summary>
        private static void ConferirTotaisNulos(JsonElement corpo)
        {
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(PropTotalExtras).ValueKind);
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(PropValorTotalPrevisto).ValueKind);

            if (corpo.TryGetProperty(PropTotalExtrasStr, out JsonElement totalExtrasStr))
            {
                Assert.Equal(JsonValueKind.Null, totalExtrasStr.ValueKind);
            }

            if (corpo.TryGetProperty(PropValorTotalPrevistoStr, out JsonElement valorTotalPrevistoStr))
            {
                Assert.Equal(JsonValueKind.Null, valorTotalPrevistoStr.ValueKind);
            }
        }

        private static async Task ConferirTotalPositivoAsync(Cena cena)
        {
            using HttpResponseMessage resposta = await GetDevolucaoAsync(cena);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement total = (await ClienteHttp.LerJsonAsync(resposta)).GetProperty(PropTotalExtras);
            Assert.Equal(JsonValueKind.Number, total.ValueKind);
            Assert.True(total.GetDecimal() > 0m);
        }

        /// <summary>Locadora, categoria, veiculo LOCADO, locacao EM_ANDAMENTO, login de atendente e, se pedido, vistorias e politica.</summary>
        private static async Task<Cena> PrepararAsync(CenarioPostgres cenario, bool comPolitica, bool comVistorias)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);
            DateTime agora = cenario.Relogio.Agora;
            int idLocacao;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                int idVeiculo = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9401), StatusVeiculo.LOCADO, null, agora);
                idLocacao = await Semente.LocacaoEmAndamentoAsync(db, idVeiculo, mundo.IdClienteA1, mundo.IdAtendenteA, agora);

                if (comVistorias)
                {
                    db.Vistorias.Add(NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.ENTRADA, KmEntrada, 1m));
                    db.Vistorias.Add(NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.SAIDA, KmSaida, 0.5m));
                    await db.SaveChangesAsync();
                }

                if (comPolitica)
                {
                    db.ConfiguracoesCobrancasExtras.Add(NovaConfiguracao(mundo.IdLocadoraA, mundo.IdCategoria, agora));
                    await db.SaveChangesAsync();
                }
            }

            return new Cena(cenario, mundo, idLocacao, http, token);
        }

        private static Vistoria NovaVistoria(DateTime agora, int idLocacao, int idFuncionario, TipoVistoria tipo, int km, decimal nivel)
        {
            return new Vistoria
            {
                IdLocacao = idLocacao, IdFuncionario = idFuncionario, Tipo = tipo, DataHora = agora, KmRegistrado = km,
                NivelCombustivel = nivel, ComparacaoRealizada = tipo == TipoVistoria.SAIDA, CreatedAt = agora, UpdatedAt = agora
            };
        }

        private static ConfiguracaoCobrancaExtra NovaConfiguracao(int idEmpresa, int idCategoria, DateTime agora)
        {
            return new ConfiguracaoCobrancaExtra
            {
                IdEmpresa = idEmpresa, IdCategoria = idCategoria, Versao = 1, BaseFranquia = ConstantsMessage.CobrancasExtrasTotal,
                FranquiaKm = 50, ValorKmExcedente = 2m, ValorTanqueCompleto = 200m, ToleranciaAtrasoMinutos = 30,
                UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora, FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional,
                ValorUnidadeAtraso = 20m, BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria, CreatedAt = agora, UpdatedAt = agora
            };
        }

        private static async Task InserirConfiguracaoAsync(Cena cena)
        {
            await using AutoViaDbContext db = cena.Cenario.CriarContextoDaLocadora(cena.Mundo.IdLocadoraA);
            db.ConfiguracoesCobrancasExtras.Add(NovaConfiguracao(cena.Mundo.IdLocadoraA, cena.Mundo.IdCategoria, cena.Cenario.Relogio.Agora));
            await db.SaveChangesAsync();
        }

        /// <summary>Grava o contrato assinado direto no banco: documento montado por RegrasContratoLocacao e hash calculado sobre o mesmo texto.</summary>
        private static async Task InserirContratoAsync(Cena cena, bool comTabela)
        {
            DateTime agora = cena.Cenario.Relogio.Agora;
            await using AutoViaDbContext db = cena.Cenario.CriarContextoDaLocadora(cena.Mundo.IdLocadoraA);
            Locacao locacao = await db.Locacoes.Include(x => x.Veiculo).Include(x => x.Cliente).SingleAsync(x => x.IdLocacao == cena.IdLocacao);
            Empresa empresa = await db.Empresas.SingleAsync(x => x.IdEmpresa == cena.Mundo.IdLocadoraA);
            Vistoria entrada = await db.Vistorias.SingleAsync(x => x.IdLocacao == cena.IdLocacao && x.Tipo == TipoVistoria.ENTRADA);
            ConfiguracaoCobrancaExtra? configuracao = comTabela ? await db.ConfiguracoesCobrancasExtras.SingleAsync() : null;
            ContratoDocumentoVO documento = RegrasContratoLocacao.MontarDocumento(empresa, locacao, locacao.Cliente, locacao.Veiculo, entrada, configuracao);
            string json = JsonSerializer.Serialize(documento, ConstantsValues.ContratoOpcoesJson);
            db.ContratosLocacao.Add(new ContratoLocacao
            {
                IdLocacao = cena.IdLocacao, IdFuncionario = cena.Mundo.IdAtendenteA, DocumentoJson = json,
                HashSha256 = RegrasContratoLocacao.CalcularHashSha256(json), NomeAssinante = "Assinante Teste",
                AceiteCondicoesGerais = true, AceitePoliticaCombustivel = false, AssinaturaPngBase64 = "AAAA", AssinadoEm = agora
            });
            await db.SaveChangesAsync();
        }

        private static async Task<HttpResponseMessage> GetDevolucaoAsync(Cena cena)
        {
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, string.Format(CultureInfo.InvariantCulture, RotaDevolucao, cena.IdLocacao));
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, cena.Token);

            return await cena.Http.SendAsync(requisicao);
        }
    }
}
