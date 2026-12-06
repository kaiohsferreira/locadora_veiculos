using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 1 (rotas que faltam, linhas por locadora, cargos, administradores e rotas sem idLocadora) e prova 2 (banco sem mudanca
    /// depois de todas as chamadas da equipe) da consulta da plataforma no PostgreSQL real.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaDetalhePgTests
    {
        /// <summary>Codigo da operadora nas placas do cenario (numero da empresa no cenario).</summary>
        public const string CodigoOperadora = "01";

        /// <summary>Codigo da locadora A nas placas do cenario.</summary>
        public const string CodigoA = "02";

        /// <summary>Codigo da locadora B nas placas do cenario.</summary>
        public const string CodigoB = "03";

        /// <summary>Codigo da locadora C nas placas do cenario.</summary>
        public const string CodigoC = "04";

        /// <summary>Codigo da locadora D nas placas do cenario.</summary>
        public const string CodigoD = "05";

        /// <summary>Quantidade maxima de linhas pedida nas listas de veiculos (cobre todo o cenario).</summary>
        public const string TamanhoPaginaGrande = "100";

        /// <summary>Teto por minuto do operador so na prova 2 (cerca de 101 chamadas da mesma conta em 60 s; o padrao da API e 120).</summary>
        public const string LimiteDoOperadorNaProva2 = "1000";

        /// <summary>Rota da lista de veiculos com tamanho de pagina que cobre o cenario inteiro.</summary>
        public const string RotaVeiculosTodos = "/api/veiculos?tamanhoPagina=" + TamanhoPaginaGrande;

        /// <summary>Chave da foto de uma avaria no armazenamento (mesmo formato do servico de avarias).</summary>
        public const string FormatoChaveFotoAvaria = "vistorias/{0}/avarias/{1}/foto";

        /// <summary>Consulta das tabelas que as rotas novas leem e que a equipe nao pode alterar.</summary>
        public static readonly string[] TabelasDasRotasNovas = new string[] { "vistoria", "avaria", "contrato_locacao" };

        /// <summary>Consulta de linhas de uma tabela, para a prova do banco.</summary>
        public const string SqlContagemTabela = "SELECT COUNT(*) FROM {0}";

        /// <summary>Consulta da soma das datas de atualizacao de uma tabela.</summary>
        public const string SqlSomaAtualizacaoTabela = "SELECT COALESCE(SUM(EXTRACT(EPOCH FROM updated_at)), 0)::bigint FROM {0}";

        /// <summary>Mensagem quando o total de linhas de uma locadora nao bate.</summary>
        public const string MensagemLinhasErradas = "Linhas da lista nao batem com a locadora pedida: ";

        /// <summary>Mensagem quando a resposta de detalhe muda conforme o idLocadora.</summary>
        public const string MensagemDetalheMudouComIdLocadora = "Detalhe mudou ao receber idLocadora de outra locadora: ";

        /// <summary>Mensagem quando o atendente da equipe nao ve as tres locadoras sem filtro.</summary>
        public const string MensagemAtendenteSemAsLocadoras = "Atendente AUTOVIA nao viu A, B e C sem filtro";

        /// <summary>Mensagem quando o atendente da equipe ve a operadora ou D.</summary>
        public const string MensagemAtendenteViuOperadoraOuD = "Atendente AUTOVIA viu a operadora ou D";

        /// <summary>Mensagem quando o atendente com idLocadora de A nao recebe so A.</summary>
        public const string MensagemAtendenteComFiltroErrado = "Atendente AUTOVIA com idLocadora de A nao recebeu so A";

        /// <summary>Rota de painel financeiro: o cargo ATENDENTE nao a alcanca (politica de cargo, 403).</summary>
        public const string RotaPainelFinanceiro = "/api/painel/financeiro";

        /// <summary>Mensagem quando a politica de cargo nao recusa a rota com 403.</summary>
        public const string MensagemPoliticaNaoRecusou = "Rota que o cargo nao alcanca nao respondeu 403: ";

        /// <summary>Mensagem quando o 403 da politica nao traz o texto da politica de cargo.</summary>
        public const string MensagemPoliticaTexto = "403 da politica de cargo sem o texto esperado: ";

        /// <summary>Mensagem quando o administrador da operadora ve linhas de outra empresa.</summary>
        public const string MensagemAdminOperadoraViuOutraEmpresa = "Administrador da operadora viu linhas que nao sao da operadora";

        /// <summary>Mensagem quando a consulta da equipe muda o banco.</summary>
        public const string MensagemBancoMudouNaEquipe = "As consultas da equipe mudaram o banco nas novas rotas: ";

        /// <summary>Ids das vistorias e da avaria semeadas para a locadora A.</summary>
        private sealed record VistoriasDaLocacaoA(int IdEntrada, int IdSaida, int IdAvaria);

        /// <summary>Prova 1: a equipe responde 200 com no-store nas rotas de vistoria, avaria, contrato e multas, sem filtro, com A e com a operadora.</summary>
        [FatoPostgres]
        public async Task Equipe_AsRotasDeVistoriaAvariaContratoEMultas_Respondem200ComNoStore()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            VistoriasDaLocacaoA vistorias = await SemearVistoriasAsync(cenario, dados);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);

            foreach (string rota in RotasNovas(dados, vistorias))
            {
                await VerificarAsync(http, token, rota);
                await VerificarAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarAsync(http, token, Com(rota, dados.Operadora.IdEmpresa));
            }
        }

        /// <summary>Prova 1 (linhas): a lista de veiculos sem filtro traz A, B e C, e nunca a operadora nem D; com idLocadora de A, so A.</summary>
        [FatoPostgres]
        public async Task Equipe_ListaDeVeiculos_TrazAsLinhasDeCadaLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);

            string corpoSemFiltro = await VerificarAsync(http, token, RotaVeiculosTodos);
            HashSet<int> semFiltro = IdsDeLocadora(corpoSemFiltro);
            Assert.True(semFiltro.Contains(dados.A.IdEmpresa), MensagemLinhasErradas + "falta A sem filtro");
            Assert.True(semFiltro.Contains(dados.B.IdEmpresa), MensagemLinhasErradas + "falta B sem filtro");
            Assert.True(semFiltro.Contains(dados.C.IdEmpresa), MensagemLinhasErradas + "falta C sem filtro");
            Assert.False(semFiltro.Contains(dados.Operadora.IdEmpresa), MensagemLinhasErradas + "operadora apareceu sem filtro");
            Assert.False(semFiltro.Contains(dados.D.IdEmpresa), MensagemLinhasErradas + "D apareceu sem filtro");

            string corpoA = await VerificarAsync(http, token, Com(RotaVeiculosTodos, dados.A.IdEmpresa));
            HashSet<int> comA = IdsDeLocadora(corpoA);
            Assert.True(comA.Count == 1 && comA.Contains(dados.A.IdEmpresa), MensagemLinhasErradas + "com idLocadora de A deveria ser so A");

            await SemLinhasOuContratoAsync(http, token, Com(RotaVeiculosTodos, dados.Operadora.IdEmpresa));
            await SemLinhasOuContratoAsync(http, token, Com(RotaVeiculosTodos, dados.D.IdEmpresa));
        }

        /// <summary>
        /// Prova 1 (cargo): o ATENDENTE AUTOVIA e da equipe (qualquer cargo) e ve todas as locadoras nas rotas que o cargo alcanca:
        /// sem filtro traz A, B e C (nunca a operadora nem D); com idLocadora de A, so A; na rota que o cargo nao alcanca
        /// (painel financeiro), 403 com o texto da politica de cargo.
        /// </summary>
        [FatoPostgres]
        public async Task AtendenteAutovia_ListaDeVeiculos_VeAsLocadorasDaEquipe()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeOutroCargo, Semente.SenhaDeTeste);

            string corpo = await VerificarAsync(http, token, RotaVeiculosTodos);
            HashSet<string> codigos = CodigosDeLocadora(corpo);
            Assert.True(codigos.Contains(CodigoA) && codigos.Contains(CodigoB) && codigos.Contains(CodigoC), MensagemAtendenteSemAsLocadoras + "; codigos: " + DescreverCodigos(codigos));
            Assert.False(codigos.Contains(CodigoOperadora) || codigos.Contains(CodigoD), MensagemAtendenteViuOperadoraOuD + "; codigos: " + DescreverCodigos(codigos));

            string corpoA = await VerificarAsync(http, token, Com(RotaVeiculosTodos, dados.A.IdEmpresa));
            HashSet<string> codigosA = CodigosDeLocadora(corpoA);
            Assert.True(codigosA.Count == 1 && codigosA.Contains(CodigoA), MensagemAtendenteComFiltroErrado + "; codigos: " + DescreverCodigos(codigosA));

            using HttpResponseMessage recusada = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPainelFinanceiro, token, null);
            string detalhe = await LerDetalheAsync(recusada);
            Assert.True(recusada.StatusCode == HttpStatusCode.Forbidden, MensagemPoliticaNaoRecusou + (int)recusada.StatusCode);
            Assert.True(detalhe == ConstantsMessage.ErroAcessoNegado, MensagemPoliticaTexto + detalhe);
        }

        /// <summary>Texto (campo detail) de uma resposta de erro.</summary>
        private static async Task<string> LerDetalheAsync(HttpResponseMessage resposta)
        {
            string corpo = await resposta.Content.ReadAsStringAsync();
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            return raiz.TryGetProperty("detail", out JsonElement texto) ? (texto.GetString() ?? string.Empty) : string.Empty;
        }

        /// <summary>Prova 1 (administrador de A): sem filtro ve a propria locadora; com idLocadora de B recebe 403.</summary>
        [FatoPostgres]
        public async Task AdministradorDeA_ListaDeVeiculos_SoA_ComBRecusado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);

            string corpo = await ObterSo200Async(http, token, RotaVeiculosTodos);
            HashSet<string> codigos = CodigosDeLocadora(corpo);
            Assert.True(codigos.Count == 1 && codigos.Contains(CodigoA), MensagemLinhasErradas + "admin de A deveria ver so A; codigos: " + DescreverCodigos(codigos));

            using HttpResponseMessage recusada = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, Com(RotaVeiculosTodos, dados.B.IdEmpresa), token, null);
            Assert.Equal(HttpStatusCode.Forbidden, recusada.StatusCode);
        }

        /// <summary>Prova 1 (administrador da operadora como locadora): ve so a operadora; com idLocadora de A recebe 403.</summary>
        [FatoPostgres]
        public async Task AdministradorDaOperadoraComoLocadora_SoAOperadora_ComALocadoraRecusado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminOperadoraLocadora, Semente.SenhaDeTeste);

            string corpo = await ObterSo200Async(http, token, RotaVeiculosTodos);
            HashSet<string> codigos = CodigosDeLocadora(corpo);
            Assert.True(codigos.Count == 1 && codigos.Contains(CodigoOperadora), MensagemAdminOperadoraViuOutraEmpresa + "; codigos: " + DescreverCodigos(codigos));

            using HttpResponseMessage recusada = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, Com(RotaVeiculosTodos, dados.A.IdEmpresa), token, null);
            Assert.Equal(HttpStatusCode.Forbidden, recusada.StatusCode);
        }

        /// <summary>Prova 1 (rotas sem idLocadora): o administrador de A recebe o mesmo corpo com idLocadora de B que sem o parametro.</summary>
        [FatoPostgres]
        public async Task AdministradorDeA_RotasSemIdLocadora_IgnoramOParametroDeB()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            VistoriasDaLocacaoA vistorias = await SemearVistoriasAsync(cenario, dados);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);

            foreach (string rota in RotasNovas(dados, vistorias))
            {
                string semParametro = await ObterSo200Async(http, token, rota);
                string comB = await ObterSo200Async(http, token, Com(rota, dados.B.IdEmpresa));
                Assert.True(SemCamposDeExpiracao(semParametro) == SemCamposDeExpiracao(comB), MensagemDetalheMudouComIdLocadora + rota);
            }
        }

        /// <summary>Prova 2: as consultas da equipe (rotas da prova 1 e das listas) nao mudam as tabelas lidas nem as novas.</summary>
        [FatoPostgres]
        public async Task ConsultasDaEquipeCompletas_NaoMudamOBanco()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            VistoriasDaLocacaoA vistorias = await SemearVistoriasAsync(cenario, dados);
            using WebApplicationFactory<Program> fabricaComCotaAlta = cenario.Fabrica.WithWebHostBuilder(builder =>
                builder.ConfigureAppConfiguration((contexto, configuracao) => configuracao.AddInMemoryCollection(new Dictionary<string, string?> { { ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorMinuto, LimiteDoOperadorNaProva2 } })));
            HttpClient http = fabricaComCotaAlta.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            List<string> antes = await FotoDoBancoAsync(cenario);

            foreach (string rota in ConsultaPlataformaListasPgTests.RotasDaEquipe(dados))
            {
                await VerificarAsync(http, token, rota);
                await VerificarAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarAsync(http, token, Com(rota, dados.Operadora.IdEmpresa));
            }

            foreach (string rota in ConsultaPlataformaListasPgTests.RotasDeClienteQueExigemLocadora(dados))
            {
                await VerificarAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarAsync(http, token, Com(rota, dados.B.IdEmpresa));
            }

            foreach (string rota in RotasNovas(dados, vistorias))
            {
                await VerificarAsync(http, token, rota);
                await VerificarAsync(http, token, Com(rota, dados.A.IdEmpresa));
                await VerificarAsync(http, token, Com(rota, dados.Operadora.IdEmpresa));
            }

            string tokenAtendente = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeOutroCargo, Semente.SenhaDeTeste);
            await VerificarAsync(http, tokenAtendente, RotaVeiculosTodos);

            List<string> depois = await FotoDoBancoAsync(cenario);
            Assert.True(antes.SequenceEqual(depois), MensagemBancoMudouNaEquipe + string.Join(" | ", antes.Except(depois)));
        }

        /// <summary>Rotas novas da prova 1 para a locadora A e a vistoria semeada.</summary>
        private static string[] RotasNovas(CenarioConsultaPlataforma dados, VistoriasDaLocacaoA vistorias)
        {
            string locacao = dados.A.IdLocacao.ToString(CultureInfo.InvariantCulture);
            string entrada = vistorias.IdEntrada.ToString(CultureInfo.InvariantCulture);
            string avaria = vistorias.IdAvaria.ToString(CultureInfo.InvariantCulture);

            return new string[]
            {
                "/api/vistorias/" + entrada + "/avarias",
                "/api/vistorias/" + entrada + "/avarias/" + avaria,
                "/api/vistorias/" + entrada + "/avarias/" + avaria + "/foto/url",
                "/api/vistorias/" + entrada + "/avarias/paginadas",
                "/api/locacoes/" + locacao + "/contrato",
                "/api/locacoes/" + locacao + "/multas",
                "/api/locacoes/" + locacao + "/vistorias/entrada",
                "/api/locacoes/" + locacao + "/devolucao",
                "/api/locacoes/" + locacao + "/vistorias/saida"
            };
        }

        /// <summary>Semeia a vistoria de entrada da locacao A (com uma avaria e foto no armazenamento), e a de saida.</summary>
        private static async Task<VistoriasDaLocacaoA> SemearVistoriasAsync(CenarioPostgres cenario, CenarioConsultaPlataforma dados)
        {
            DateTime agora = cenario.Relogio.Agora;
            int idEntrada = 0;
            int idSaida = 0;
            int idAvaria = 0;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                Vistoria entrada = new Vistoria
                {
                    IdLocacao = dados.A.IdLocacao,
                    IdFuncionario = dados.Mundo.IdAtendenteA,
                    Tipo = TipoVistoria.ENTRADA,
                    DataHora = agora,
                    KmRegistrado = 30000,
                    NivelCombustivel = 1m,
                    Observacoes = "Entrada do cenario da consulta",
                    ComparacaoRealizada = false,
                    CreatedAt = agora,
                    UpdatedAt = agora
                };
                db.Vistorias.Add(entrada);
                await db.SaveChangesAsync();
                idEntrada = entrada.IdVistoria;

                Avaria avaria = new Avaria
                {
                    IdVistoria = entrada.IdVistoria,
                    Descricao = "Risco no para-choque do cenario",
                    Gravidade = GravidadeAvaria.LEVE,
                    ValorEstimado = 200m,
                    Angulo = AnguloAvaria.FRENTE,
                    PosX = 10m,
                    PosY = 20m,
                    CreatedAt = agora,
                    UpdatedAt = agora
                };
                db.Avarias.Add(avaria);
                await db.SaveChangesAsync();
                idAvaria = avaria.IdAvaria;

                Vistoria saida = new Vistoria
                {
                    IdLocacao = dados.A.IdLocacao,
                    IdFuncionario = dados.Mundo.IdAtendenteA,
                    Tipo = TipoVistoria.SAIDA,
                    DataHora = agora,
                    KmRegistrado = 30100,
                    NivelCombustivel = 0.5m,
                    Observacoes = "Saida do cenario da consulta",
                    ComparacaoRealizada = true,
                    CreatedAt = agora,
                    UpdatedAt = agora
                };
                db.Vistorias.Add(saida);
                await db.SaveChangesAsync();
                idSaida = saida.IdVistoria;
            }

            string chave = string.Format(CultureInfo.InvariantCulture, FormatoChaveFotoAvaria, idEntrada, idAvaria);
            cenario.Fabrica.Armazenamento.RegistrarObjeto(chave);

            return new VistoriasDaLocacaoA(idEntrada, idSaida, idAvaria);
        }

        /// <summary>Confere uma rota: 200 com no-store, e devolve o corpo.</summary>
        private static async Task<string> VerificarAsync(HttpClient http, string token, string rota)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);

            Assert.True(resposta.StatusCode == HttpStatusCode.OK, ConsultaPlataformaListasPgTests.MensagemRotaSem200 + rota + " (" + (int)resposta.StatusCode + ")");

            IEnumerable<string>? cache;
            bool temCache = resposta.Headers.TryGetValues(ConsultaPlataformaListasPgTests.CabecalhoCache, out cache);
            bool noStore = temCache && cache != null && cache.Any(valor => valor.Contains(ConsultaPlataformaListasPgTests.ValorNoStore, StringComparison.OrdinalIgnoreCase));
            Assert.True(noStore, ConsultaPlataformaListasPgTests.MensagemRotaSemNoStore + rota);

            return await resposta.Content.ReadAsStringAsync();
        }

        /// <summary>Consulta de quem nao e da equipe: confere 200 e devolve o corpo (o no-store vale so para a equipe).</summary>
        private static async Task<string> ObterSo200Async(HttpClient http, string token, string rota)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);

            Assert.True(resposta.StatusCode == HttpStatusCode.OK, ConsultaPlataformaListasPgTests.MensagemRotaSem200 + rota + " (" + (int)resposta.StatusCode + ")");

            return await resposta.Content.ReadAsStringAsync();
        }

        /// <summary>Codigos de locadora (dois digitos da placa CPL + codigo) das linhas da lista, para quem nao recebe o campo idLocadora.</summary>
        private static HashSet<string> CodigosDeLocadora(string corpo)
        {
            HashSet<string> codigos = new HashSet<string>(StringComparer.Ordinal);
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            foreach (JsonElement item in raiz.GetProperty("itens").EnumerateArray())
            {
                string placa = item.GetProperty("placa").GetString() ?? string.Empty;

                if (placa.Length >= 5 && placa.StartsWith(CenarioConsultaPlataformaSemente.PrefixoPlaca, StringComparison.Ordinal))
                {
                    string codigo = placa.Substring(CenarioConsultaPlataformaSemente.PrefixoPlaca.Length, 2);
                    codigos.Add(codigo);
                }
            }

            return codigos;
        }

        /// <summary>Descricao dos codigos de locadora de uma lista, para a mensagem da falha.</summary>
        private static string DescreverCodigos(HashSet<string> codigos)
        {
            return "[" + string.Join(",", codigos.OrderBy(valor => valor, StringComparer.Ordinal)) + "]";
        }

        /// <summary>Corpo sem os campos de expiracao (a URL da foto muda a cada chamada): compara so o resto.</summary>
        private static string SemCamposDeExpiracao(string corpo)
        {
            return System.Text.RegularExpressions.Regex.Replace(corpo, "\"[^\"]*[Ee]xpir[^\"]*\"\\s*:\\s*(\"[^\"]*\"|null|[0-9.eE+\\-]+)", string.Empty);
        }

        /// <summary>Consulta que pode responder 400 (idLocadora sem permissao ou sem linhas): aceita 400 ou 200 sem nenhuma linha.</summary>
        private static async Task SemLinhasOuContratoAsync(HttpClient http, string token, string rota)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, token, null);

            if (resposta.StatusCode == HttpStatusCode.BadRequest)
            {
                return;
            }

            Assert.True(resposta.StatusCode == HttpStatusCode.OK, MensagemLinhasErradas + rota + " (" + (int)resposta.StatusCode + ")");
            string corpo = await resposta.Content.ReadAsStringAsync();
            Assert.True(IdsDeLocadora(corpo).Count == 0, MensagemLinhasErradas + rota);
        }

        /// <summary>Ids das locadoras (campo idLocadora) de cada item da pagina de veiculos.</summary>
        private static HashSet<int> IdsDeLocadora(string corpo)
        {
            HashSet<int> ids = new HashSet<int>();
            JsonElement raiz = JsonSerializer.Deserialize<JsonElement>(corpo);

            foreach (JsonElement item in raiz.GetProperty("itens").EnumerateArray())
            {
                if (item.TryGetProperty("idLocadora", out JsonElement locadora) && locadora.ValueKind == JsonValueKind.Number)
                {
                    ids.Add(locadora.GetInt32());
                }
            }

            return ids;
        }

        private static string Com(string rota, int idLocadora)
        {
            string separador = rota.Contains('?') ? "&" : "?";

            return rota + separador + ConsultaPlataformaListasPgTests.NomeParametroLocadora + "=" + idLocadora.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Contagem e soma de updated_at das tabelas da prova 2 (as lidas pela lista e as novas).</summary>
        private static async Task<List<string>> FotoDoBancoAsync(CenarioPostgres cenario)
        {
            List<string> foto = new List<string>();
            List<string> tabelas = new List<string>(ConsultaPlataformaListasPgTests.TabelasLidas);
            tabelas.AddRange(TabelasDasRotasNovas);

            foreach (string tabela in tabelas)
            {
                long? contagem = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlContagemTabela, tabela));
                long? soma = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlSomaAtualizacaoTabela, tabela));
                foto.Add(tabela + "|" + contagem + "|" + soma);
            }

            return foto;
        }
    }
}
