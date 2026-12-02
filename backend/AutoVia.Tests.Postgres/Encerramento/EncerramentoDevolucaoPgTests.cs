using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.CobrancasExtras;
using AutoVia.Communication.ViewObjects.Devolucao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Encerramento
{
    /// <summary>
    /// Encerramento da devolucao em PostgreSQL real: espera REAL de trava (segunda conexao segura a locacao), contexto ja rastreado
    /// (valor relido), devolucao pela API com e sem apuracao previa (repetir da mesma resposta), e retencao que quita uma vez.
    /// Toda espera tem limite de tempo. So roda com AUTOVIA_TESTE_PG_CONEXAO.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class EncerramentoDevolucaoPgTests
    {
        private const decimal ValorFaltante = 300m;
        private const int KmEntrada = 30000;
        private const int KmSaida = 30100;
        private const string CpfAtendente = "00000000272";
        private const string RotaDevolucao = "api/locacoes/{0}/devolucao";
        private const string RotaApuracao = "api/locacoes/{0}/cobrancas-extras/apuracao";
        private const string PropValorTotalPrevisto = "valorTotalPrevisto";
        private const string PropIdConfiguracao = "idConfiguracao";
        private const string PropVersaoEsperada = "versaoEsperada";
        private static readonly TimeSpan TempoDeObservacao = TimeSpan.FromSeconds(1.5);
        private static readonly TimeSpan LimiteDoTeste = TimeSpan.FromSeconds(30);
        private static readonly DateTime Momento = new DateTime(2026, 11, 30, 10, 0, 0);

        private sealed record Preparado(CenarioPostgres Cenario, MundoVenda Mundo, int IdLocacao, int IdVeiculo);

        [FatoPostgres]
        public async Task EsperaRealDeTrava_EncerramentoEsperaAConexaoSegurandoELegadoNaoCriaSegunda()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            EncerramentoRegistro registro = RegistroFaltante(p, false);
            await using AutoViaDbContext segunda = cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            await using IDbContextTransaction transacao = await segunda.Database.BeginTransactionAsync();
            await segunda.Database.ExecuteSqlRawAsync("SELECT id_locacao FROM locacao WHERE id_locacao = {0} FOR UPDATE", p.IdLocacao);

            Task<ResultadoEncerramento> encerramento = EncerrarAsync(p, registro);
            await Task.Delay(TempoDeObservacao);

            Assert.False(encerramento.IsCompleted);
            Pagamento gravada = new Pagamento
            {
                IdLocacao = p.IdLocacao, Tipo = TipoPagamento.COBRANCA_EXTRA, Valor = ValorFaltante, Status = StatusPagamento.PENDENTE,
                DataVencimento = DateOnly.FromDateTime(Momento), CreatedAt = Momento, UpdatedAt = Momento
            };
            segunda.Pagamentos.Add(gravada);
            await segunda.SaveChangesAsync();
            await transacao.CommitAsync();

            ResultadoEncerramento resultado = await encerramento.WaitAsync(LimiteDoTeste);

            Assert.True(resultado.Criada);
            Assert.Equal(gravada.IdPagamento, resultado.IdPagamentoCobrancaFaltante);
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));
        }

        [FatoPostgres]
        public async Task ContextoJaRastreado_EncerramentoAgeSobreOValorRelido()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            int idPagamento = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idPagamento);
            await using AutoViaDbContext contexto = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento rastreado = await contexto.Pagamentos.SingleAsync(x => x.IdPagamento == idPagamento);
            Assert.Equal(ValorFaltante, rastreado.Valor);
            await AlterarValorPorForaAsync(p, idPagamento, 120m);
            LocacaoRepository repositorio = new LocacaoRepository(contexto, new LogService(NullLogger<LogService>.Instance));

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => repositorio.EncerrarAtomicamenteAsync(RegistroFaltante(p, true)));

            Assert.Equal(ConstantsMessage.ErroApuracaoCobrancasExtrasConflito, erro.Message);
            Assert.Equal(120m, await LerValorAsync(p, idPagamento));
            Assert.Equal(StatusLocacao.EM_ANDAMENTO, await LerStatusLocacaoAsync(p));
        }

        [FatoPostgres]
        public async Task RetencaoDoAlvoComCobrancaLigadaEmAbertoQuitaUmaVezERepeticaoNaoQuitaDeNovo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            int idPagamento = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idPagamento);
            EncerramentoRegistro registro = RegistroRetencao(p, idPagamento);

            ResultadoEncerramento primeiro = await EncerrarAsync(p, registro);
            ResultadoEncerramento segundo = await EncerrarAsync(p, registro);

            Assert.True(primeiro.Criada);
            Assert.False(segundo.Criada);
            Assert.Equal(StatusPagamento.PAGO, await LerStatusAsync(p, idPagamento));
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));
        }

        [FatoPostgres]
        public async Task ReconciliacaoComRetencaoQuitaACobrancaLigadaEmAbertoSemCriarOutra()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            int idPagamento = await PagamentoAsync(p, ValorFaltante, StatusPagamento.PENDENTE);
            await VincularApuracaoAsync(p, idPagamento);

            ResultadoEncerramento resultado = await EncerrarAsync(p, RegistroFaltante(p, true));

            Assert.True(resultado.Criada);
            Assert.Equal(idPagamento, resultado.IdPagamentoCobrancaFaltante);
            Pagamento quitado = await LerPagamentoAsync(p, idPagamento);
            Assert.Equal(StatusPagamento.PAGO, quitado.Status);
            Assert.Equal(ConstantsValues.FormaCartao, quitado.Forma);
            Assert.Equal(DateOnly.FromDateTime(Momento), quitado.DataPagamento);
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));
        }

        [FatoPostgres]
        public async Task CaucaoCarregadaComoPendenteEAlteradaPorOutroContextoUsaOEstadoRelido()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            int idCaucao = await PagamentoCaucaoAsync(p, 50m);
            await using AutoViaDbContext contexto = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento rastreada = await contexto.Pagamentos.SingleAsync(x => x.IdPagamento == idCaucao);
            Assert.Equal(StatusPagamento.PENDENTE, rastreada.Status);
            await AlterarCaucaoPorOutroContextoAsync(p, idCaucao, StatusPagamento.PAGO, 80m);
            EncerramentoRegistro registro = RegistroSimples(p);
            registro.IdPagamentoCaucao = idCaucao;
            registro.NovoStatusCaucao = StatusPagamento.PAGO;
            registro.ValorCaucaoGravado = 50m;
            registro.DataHojeNaCaucao = true;
            LocacaoRepository repositorio = new LocacaoRepository(contexto, new LogService(NullLogger<LogService>.Instance));

            ResultadoEncerramento resultado = await repositorio.EncerrarAtomicamenteAsync(registro);

            Assert.True(resultado.Criada);
            Pagamento depois = await LerPagamentoAsync(p, idCaucao);
            Assert.Equal(StatusPagamento.PAGO, depois.Status);
            Assert.Equal(80m, depois.Valor);
        }

        [FatoPostgres]
        public async Task LocacaoEVeiculoRastreadosAntesDoEncerramentoGravamOsValoresCertos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, false);
            await using AutoViaDbContext contexto = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Locacao rastreada = await contexto.Locacoes.Include(x => x.Veiculo).SingleAsync(x => x.IdLocacao == p.IdLocacao);
            Assert.Equal(StatusLocacao.EM_ANDAMENTO, rastreada.Status);
            EncerramentoRegistro registro = RegistroSimples(p);
            registro.ValorTotal = ValorFaltante;
            registro.KmChegada = KmSaida;
            LocacaoRepository repositorio = new LocacaoRepository(contexto, new LogService(NullLogger<LogService>.Instance));

            ResultadoEncerramento resultado = await repositorio.EncerrarAtomicamenteAsync(registro);

            Assert.True(resultado.Criada);
            Locacao gravada = await LerLocacaoAsync(p);
            Assert.Equal(StatusLocacao.FINALIZADA, gravada.Status);
            Assert.Equal(KmSaida, gravada.KmChegada);
            Assert.Equal(ValorFaltante, gravada.ValorTotal);
            Assert.Equal(KmSaida, await LerKmVeiculoAsync(p));
        }

        [FatoPostgres]
        public async Task DevolucaoPelaApiSemApuracaoPrevia_EncerraERepeteDaMesmaResposta()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, true);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, p.Mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);
            EncerrarLocacaoVO corpo = await CorpoPeloContextoAsync(http, token, p);

            string primeira = await EncerrarPelaApiAsync(http, token, p, corpo);
            string repetida = await EncerrarPelaApiAsync(http, token, p, corpo);

            Assert.Equal(primeira, repetida);
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.DIARIA));
        }

        [FatoPostgres]
        public async Task DevolucaoPelaApiComApuracaoPrevia_EncerraERepeteDaMesmaResposta()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(Momento);
            Preparado p = await PrepararAsync(cenario, true);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, p.Mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);
            JsonElement contexto = await ContextoPelaApiAsync(http, token, p);
            ApurarCobrancasExtrasVO apurar = new ApurarCobrancasExtrasVO
            {
                IdConfiguracao = contexto.GetProperty(PropIdConfiguracao).GetInt32(),
                VersaoEsperada = contexto.GetProperty(PropVersaoEsperada).GetInt32()
            };
            using HttpRequestMessage requisicaoApurar = new HttpRequestMessage(HttpMethod.Post, string.Format(CultureInfo.InvariantCulture, RotaApuracao, p.IdLocacao))
            {
                Content = JsonContent.Create(apurar)
            };
            requisicaoApurar.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            using HttpResponseMessage apurado = await http.SendAsync(requisicaoApurar);
            string textoApurado = await apurado.Content.ReadAsStringAsync();
            Assert.True(apurado.IsSuccessStatusCode, textoApurado);
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));

            EncerrarLocacaoVO corpo = await CorpoPeloContextoAsync(http, token, p);

            string primeira = await EncerrarPelaApiAsync(http, token, p, corpo);
            string repetida = await EncerrarPelaApiAsync(http, token, p, corpo);

            Assert.Equal(primeira, repetida);
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.COBRANCA_EXTRA));
            Assert.Equal(1, await ContarAsync(p, TipoPagamento.DIARIA));
        }

        /// <summary>Locadora, categoria, veiculo LOCADO, locacao EM_ANDAMENTO, vistorias ENTRADA e SAIDA e, se pedido, politica da categoria.</summary>
        private static async Task<Preparado> PrepararAsync(CenarioPostgres cenario, bool comPolitica)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;
            int idVeiculo;
            int idLocacao;
            Vistoria entrada;
            Vistoria saida;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idVeiculo = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9501), StatusVeiculo.LOCADO, null, agora);
                idLocacao = await Semente.LocacaoEmAndamentoAsync(db, idVeiculo, mundo.IdClienteA1, mundo.IdAtendenteA, agora);
                entrada = NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.ENTRADA, KmEntrada, 1m);
                saida = NovaVistoria(agora, idLocacao, mundo.IdAtendenteA, TipoVistoria.SAIDA, KmSaida, 0.5m);
                db.Vistorias.AddRange(entrada, saida);
                await db.SaveChangesAsync();
                if (comPolitica)
                {
                    db.ConfiguracoesCobrancasExtras.Add(NovaConfiguracao(mundo.IdLocadoraA, mundo.IdCategoria, agora));
                    await db.SaveChangesAsync();
                }
            }
            if (comPolitica)
            {
                return new Preparado(cenario, mundo, idLocacao, idVeiculo);
            }

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                ConfiguracaoCobrancaExtra configuracao = NovaConfiguracao(mundo.IdLocadoraA, mundo.IdCategoria, agora);
                db.ConfiguracoesCobrancasExtras.Add(configuracao);
                await db.SaveChangesAsync();
                db.ApuracoesCobrancasExtras.Add(new ApuracaoCobrancaExtra
                {
                    IdLocacao = idLocacao, IdConfiguracao = configuracao.IdConfiguracao, VersaoConfiguracao = 1,
                    IdVistoriaEntrada = entrada.IdVistoria,
                    IdVistoriaSaida = saida.IdVistoria,
                    IdFuncionario = mundo.IdAtendenteA, DataHora = agora, VersaoSnapshot = 1, Total = ValorFaltante,
                    SnapshotJson = "{\"Resultado\":{\"IdPagamentoLancado\":null}}", CreatedAt = agora, UpdatedAt = agora
                });
                await db.SaveChangesAsync();
            }

            return new Preparado(cenario, mundo, idLocacao, idVeiculo);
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

        private static EncerramentoRegistro RegistroFaltante(Preparado p, bool retida)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            EncerramentoRegistro registro = new EncerramentoRegistro
            {
                IdLocacao = p.IdLocacao, IdVeiculo = p.IdVeiculo, DataDevolucaoEfetiva = agora, KmChegada = KmSaida, ValorTotal = ValorFaltante,
                Agora = agora, Hoje = DateOnly.FromDateTime(agora), LancarCobrancaFaltante = true, ValorCobrancaFaltante = ValorFaltante,
                CobrancaFaltanteRetida = retida, LancarDiaria = false, ValorDiaria = 0m
            };
            return registro;
        }

        private static EncerramentoRegistro RegistroRetencao(Preparado p, int idPagamento)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            EncerramentoRegistro registro = new EncerramentoRegistro
            {
                IdLocacao = p.IdLocacao, IdVeiculo = p.IdVeiculo, DataDevolucaoEfetiva = agora, KmChegada = KmSaida, ValorTotal = ValorFaltante,
                Agora = agora, Hoje = DateOnly.FromDateTime(agora), LancarCobrancaFaltante = false, ValorCobrancaFaltante = 0m,
                CobrancaFaltanteRetida = true, IdPagamentoAlvo = idPagamento, QuitarAlvo = true, LancarDiaria = false, ValorDiaria = 0m
            };
            return registro;
        }

        /// <summary>Encerra pelo repositorio real, com o contexto da locadora da locacao (escopo ligado).</summary>
        private static async Task<ResultadoEncerramento> EncerrarAsync(Preparado p, EncerramentoRegistro registro)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            LocacaoRepository repositorio = new LocacaoRepository(db, new LogService(NullLogger<LogService>.Instance));
            ResultadoEncerramento resultado = await repositorio.EncerrarAtomicamenteAsync(registro);
            return resultado;
        }

        private static async Task<JsonElement> ContextoPelaApiAsync(HttpClient http, string token, Preparado p)
        {
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, string.Format(CultureInfo.InvariantCulture, RotaDevolucao, p.IdLocacao));
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            using HttpResponseMessage resposta = await http.SendAsync(requisicao);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            return await ClienteHttp.LerJsonAsync(resposta);
        }

        /// <summary>Corpo do encerramento com o total que o contexto mostrou (diarias mais extras), lido uma vez antes de encerrar.</summary>
        private static async Task<EncerrarLocacaoVO> CorpoPeloContextoAsync(HttpClient http, string token, Preparado p)
        {
            JsonElement contexto = await ContextoPelaApiAsync(http, token, p);
            EncerrarLocacaoVO corpo = new EncerrarLocacaoVO
            {
                IdConfiguracao = contexto.GetProperty(PropIdConfiguracao).GetInt32(),
                VersaoEsperada = contexto.GetProperty(PropVersaoEsperada).GetInt32(),
                TotalConfirmado = contexto.GetProperty(PropValorTotalPrevisto).GetDecimal()
            };

            return corpo;
        }

        /// <summary>Envia o encerramento pela API e devolve o corpo da resposta (texto), para comparar a repeticao.</summary>
        private static async Task<string> EncerrarPelaApiAsync(HttpClient http, string token, Preparado p, EncerrarLocacaoVO corpo)
        {
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, string.Format(CultureInfo.InvariantCulture, RotaDevolucao, p.IdLocacao))
            {
                Content = JsonContent.Create(corpo)
            };
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            using HttpResponseMessage resposta = await http.SendAsync(requisicao);
            string texto = await resposta.Content.ReadAsStringAsync();
            Assert.True(resposta.IsSuccessStatusCode, texto);

            return texto;
        }

        private static async Task<int> PagamentoAsync(Preparado p, decimal valor, StatusPagamento status)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento pagamento = new Pagamento
            {
                IdLocacao = p.IdLocacao, IdVenda = null, Tipo = TipoPagamento.COBRANCA_EXTRA, Valor = valor, Status = status,
                DataVencimento = DateOnly.FromDateTime(agora), CreatedAt = agora, UpdatedAt = agora
            };
            db.Pagamentos.Add(pagamento);
            await db.SaveChangesAsync();
            return pagamento.IdPagamento;
        }

        private static async Task VincularApuracaoAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            ApuracaoCobrancaExtra apuracao = await db.ApuracoesCobrancasExtras.SingleAsync(x => x.IdLocacao == p.IdLocacao);
            JsonObject raiz = JsonNode.Parse(apuracao.SnapshotJson)!.AsObject();
            raiz["Resultado"]!.AsObject()["IdPagamentoLancado"] = JsonValue.Create(idPagamento);
            apuracao.SnapshotJson = raiz.ToJsonString();
            await db.SaveChangesAsync();
        }

        private static async Task AlterarValorPorForaAsync(Preparado p, int idPagamento, decimal valor)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento pagamento = await db.Pagamentos.SingleAsync(x => x.IdPagamento == idPagamento);
            pagamento.Valor = valor;
            await db.SaveChangesAsync();
        }

        private static async Task<int> ContarAsync(Preparado p, TipoPagamento tipo)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            return await db.Pagamentos.CountAsync(x => x.IdLocacao == p.IdLocacao && x.Tipo == tipo);
        }

        private static async Task<decimal> LerValorAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            return (await db.Pagamentos.AsNoTracking().SingleAsync(x => x.IdPagamento == idPagamento)).Valor;
        }

        private static async Task<StatusPagamento> LerStatusAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            return (await db.Pagamentos.AsNoTracking().SingleAsync(x => x.IdPagamento == idPagamento)).Status;
        }

        private static EncerramentoRegistro RegistroSimples(Preparado p)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            EncerramentoRegistro registro = new EncerramentoRegistro
            {
                IdLocacao = p.IdLocacao, IdVeiculo = p.IdVeiculo, DataDevolucaoEfetiva = agora, KmChegada = KmSaida, ValorTotal = 0m,
                Agora = agora, Hoje = DateOnly.FromDateTime(agora), LancarCobrancaFaltante = false, ValorCobrancaFaltante = 0m,
                CobrancaFaltanteRetida = false, LancarDiaria = false, ValorDiaria = 0m
            };
            return registro;
        }

        private static async Task<int> PagamentoCaucaoAsync(Preparado p, decimal valor)
        {
            DateTime agora = p.Cenario.Relogio.Agora;
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento caucao = new Pagamento
            {
                IdLocacao = p.IdLocacao, IdVenda = null, Tipo = TipoPagamento.CAUCAO, Valor = valor, Status = StatusPagamento.PENDENTE,
                DataVencimento = DateOnly.FromDateTime(agora), CreatedAt = agora, UpdatedAt = agora
            };
            db.Pagamentos.Add(caucao);
            await db.SaveChangesAsync();
            return caucao.IdPagamento;
        }

        private static async Task AlterarCaucaoPorOutroContextoAsync(Preparado p, int idCaucao, StatusPagamento status, decimal valor)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento caucao = await db.Pagamentos.SingleAsync(x => x.IdPagamento == idCaucao);
            caucao.Status = status;
            caucao.Valor = valor;
            await db.SaveChangesAsync();
        }

        private static async Task<Locacao> LerLocacaoAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Locacao locacao = await db.Locacoes.AsNoTracking().SingleAsync(x => x.IdLocacao == p.IdLocacao);

            return locacao;
        }

        private static async Task<int> LerKmVeiculoAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Veiculo veiculo = await db.Veiculos.AsNoTracking().SingleAsync(x => x.IdVeiculo == p.IdVeiculo);

            return veiculo.KmAtual;
        }

        private static async Task<Pagamento> LerPagamentoAsync(Preparado p, int idPagamento)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            Pagamento pagamento = await db.Pagamentos.AsNoTracking().SingleAsync(x => x.IdPagamento == idPagamento);

            return pagamento;
        }

        private static async Task<StatusLocacao> LerStatusLocacaoAsync(Preparado p)
        {
            await using AutoViaDbContext db = p.Cenario.CriarContextoDaLocadora(p.Mundo.IdLocadoraA);
            return (await db.Locacoes.AsNoTracking().SingleAsync(x => x.IdLocacao == p.IdLocacao)).Status;
        }
    }
}
