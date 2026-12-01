using AutoVia.Api.Controllers;
using AutoVia.Api.Extensions;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Documento;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rota publica da leitura da CNH (P2-BE-04, lote 4 de 30/11/2026) com o GATEWAY REAL e o provedor de teste (sem mentira):
    /// 200 com os dados sugeridos; nome em branco aceito (200); 400 em campo, sem texto do framework (vazio, acima do limite,
    /// sem arquivo, nao e imagem); 502 sem o nome do arquivo na resposta nem no log (crua e codificada); 429 por IP (sem
    /// afetar outro IP), pelo teto geral e pela concorrencia; liberacao da concorrencia depois de falha.
    /// </summary>
    public sealed class LeituraCnhHttpTests
    {
        private const string Rota = "/api/clientes/leitura-cnh";
        private const string CampoArquivo = "arquivo";
        private const string TipoJpeg = "image/jpeg";
        private const string NomeCnh = "cnh.jpg";
        private const string NomeComEspacos = "qx7k2m silva.jpg";
        private const string NomeComEspacosCodificado = "qx7k2m%20silva.jpg";
        private const string NomeDeBaixaConfianca = "cnh-baixa-confianca.jpg";
        private const string NomeEmBranco = " ";
        private const string ProvedorQueFalha = "FALHO";
        private const string ModeloDeTeste = "modelo-teste-da-leitura";
        private const string CabecalhoIp = AutenticacaoWebFactory.CabecalhoIpClienteDeTeste;
        private const string CampoTitle = "title";
        private const string CampoDetail = "detail";
        private const string TextoDoFrameworkVazio = "non-empty";
        private const string ChaveApiKeyDeTeste = "chave-de-teste-da-leitura";

        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        /// <summary>
        /// Provedor de teste que FALHA com o nome do arquivo na mensagem, em forma crua e codificada em URL. Registrado so nesta
        /// fabrica, para provar que o nome nao sai nem no log nem na resposta (o gateway e que mascara).
        /// </summary>
        public sealed class ProvedorQueFalhaComONome : IDocumentoOcrProvider
        {
            public string Nome => ProvedorQueFalha;

            public Task<CnhOcrBruto> AnalisarCnhAsync(ConfiguracaoIntegracao configuracao, CnhImagem imagem, CancellationToken cancellationToken = default)
            {
                throw new InvalidOperationException("arquivo " + imagem.NomeArquivo + " e " + Uri.EscapeDataString(imagem.NomeArquivo) + " nao lido");
            }
        }

        /// <summary>
        /// Servidor de teste com o gateway de documento REAL, a integracao DOCUMENTO em memoria (provedor, modelo e confianca
        /// minima como no seed) e o log em memoria. Os limites podem ser informados por chave de configuracao.
        /// </summary>
        private sealed class LeituraCnhWebFactory : AutenticacaoWebFactory
        {
            private readonly string _provedor;
            private readonly Dictionary<string, string?> _limites;

            public LeituraCnhWebFactory(string provedor = ConstantsDocumento.ProvedorFake, Dictionary<string, string?>? limites = null)
            {
                _provedor = provedor;
                _limites = limites ?? new Dictionary<string, string?>();
            }

            public FakeLogService Log { get; } = new FakeLogService();

            protected override void AjustarConfiguracao(Dictionary<string, string?> valores)
            {
                base.AjustarConfiguracao(valores);
                valores[ConstantsValues.ChaveLimiteLeituraCnh] = "1000";

                foreach (KeyValuePair<string, string?> limite in _limites)
                {
                    valores[limite.Key] = limite.Value;
                }
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<ILogService>();
                    services.AddSingleton<ILogService>(Log);
                    services.RemoveAll<IIntegrationResolver>();
                    services.AddSingleton<IIntegrationResolver>(new IntegrationResolver(CriarRepositorioDocumento(_provedor), new MemoryCache(new MemoryCacheOptions()), Log));
                    services.AddScoped<IDocumentoOcrProvider, ProvedorQueFalhaComONome>();
                });
            }
        }

        /// <summary>Integracao DOCUMENTO em memoria, com a mesma configuracao do seed de SANDBOX.</summary>
        private static FakeIntegrationRepository CriarRepositorioDocumento(string provedor)
        {
            Integration integration = new Integration
            {
                IdIntegration = 1,
                Codigo = ConstantsIntegration.Documento,
                Nome = "Documento de teste",
                Ambiente = AmbienteIntegracao.SANDBOX,
                BaseUrl = "https://sandbox.exemplo.com.br",
                TimeoutMs = 15000,
                Ativo = true
            };

            Dictionary<string, string> valores = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                { ConstantsDocumento.ChaveProvedor, provedor },
                { ConstantsDocumento.ChaveModeloOcr, ModeloDeTeste },
                { ConstantsDocumento.ChaveConfiancaMinima, "0.85" },
                { ConstantsDocumento.ChaveApiKey, ChaveApiKeyDeTeste }
            };

            foreach (KeyValuePair<string, string> item in valores)
            {
                integration.Settings.Add(new IntegrationSetting
                {
                    Chave = item.Key,
                    Valor = item.Value,
                    Protegido = item.Key == ConstantsDocumento.ChaveApiKey
                });
            }

            FakeIntegrationRepository repositorio = new FakeIntegrationRepository();
            repositorio.Add(integration);

            return repositorio;
        }

        private static MultipartFormDataContent Formulario(byte[]? conteudo, string nome)
        {
            MultipartFormDataContent formulario = new MultipartFormDataContent();

            if (conteudo != null)
            {
                ByteArrayContent arquivo = new ByteArrayContent(conteudo);
                arquivo.Headers.ContentType = new MediaTypeHeaderValue(TipoJpeg);
                formulario.Add(arquivo, CampoArquivo, nome);
            }

            return formulario;
        }

        /// <summary>
        /// Corpo multipart montado a mao com o nome do arquivo cru (o cliente do .NET recusa nome so com espacos). Usado para
        /// provar o caso filename=" " que chega ao servidor.
        /// </summary>
        private static ByteArrayContent CorpoComNomeBruto(string nomeBruto)
        {
            const string fronteira = "limite-cnh-bruto";
            const string quebra = "\r\n";

            string cabecalho = "--" + fronteira + quebra
                + "Content-Disposition: form-data; name=\"" + CampoArquivo + "\"; filename=\"" + nomeBruto + "\"" + quebra
                + "Content-Type: " + TipoJpeg + quebra
                + quebra;
            string fim = quebra + "--" + fronteira + "--" + quebra;

            using MemoryStream corpo = new MemoryStream();
            byte[] inicioBytes = Encoding.ASCII.GetBytes(cabecalho);
            corpo.Write(inicioBytes, 0, inicioBytes.Length);
            corpo.Write(JpegValido, 0, JpegValido.Length);
            byte[] fimBytes = Encoding.ASCII.GetBytes(fim);
            corpo.Write(fimBytes, 0, fimBytes.Length);

            ByteArrayContent conteudo = new ByteArrayContent(corpo.ToArray());
            conteudo.Headers.ContentType = MediaTypeHeaderValue.Parse("multipart/form-data; boundary=" + fronteira);

            return conteudo;
        }

        private static async Task<HttpResponseMessage> EnviarComIpAsync(HttpClient cliente, string ip, MultipartFormDataContent formulario)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, Rota) { Content = formulario };
            requisicao.Headers.Add(CabecalhoIp, ip);

            return await cliente.SendAsync(requisicao);
        }

        [Fact]
        public async Task LerCnh_SemToken_Devolve200ComOsDadosSugeridos()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(JpegValido, NomeCnh);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync()).RootElement;
            Assert.Equal("12345678901", corpo.GetProperty("numeroCnh").GetString());
            Assert.Equal("B", corpo.GetProperty("categoria").GetString());
            Assert.Equal("31/12/2030", corpo.GetProperty("validadeStr").GetString());
            Assert.False(corpo.GetProperty("requerConferenciaManual").GetBoolean());
        }

        [Fact]
        public async Task LerCnh_ConfiancaBaixaPeloNome_PedeConferenciaManual()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(JpegValido, NomeDeBaixaConfianca);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync()).RootElement;
            Assert.True(corpo.GetProperty("requerConferenciaManual").GetBoolean());
            Assert.Equal(0.60m, corpo.GetProperty("confiancaGeral").GetDecimal());
        }

        /// <summary>M1 (30/11/2026): nome de arquivo so com espacos nao vira 409: vai um nome neutro ao provedor e a leitura segue (200).</summary>
        [Fact]
        public async Task LerCnh_NomeDoArquivoSoComEspacos_Devolve200ComNomeNeutro()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using ByteArrayContent corpo = CorpoComNomeBruto(NomeEmBranco);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, corpo);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task LerCnh_SemArquivo_Devolve400SemTextoDoFramework()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(null, NomeCnh);
            formulario.Add(new StringContent("sem-arquivo"), "outro");

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Contains(ConstantsMessage.ErroDocumentoImagemObrigatoria, await resposta.Content.ReadAsStringAsync());
        }

        [Fact]
        public async Task LerCnh_ConteudoQueNaoEImagem_Devolve400ComOTextoDeTipo()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(Encoding.ASCII.GetBytes("%PDF-1.4 texto"), NomeCnh);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Contains(ConstantsMessage.ErroDocumentoImagemTipo, await resposta.Content.ReadAsStringAsync());
        }

        /// <summary>P4 (30/11/2026): multipart malformado com o tamanho do limite responde 400 no formato do projeto, sem texto do framework. Nao prova o teto de corpo: isso e do teste no Kestrel (LeituraCnhKestrelHttpTests).</summary>
        [Fact]
        public async Task LerCnh_MultipartMalformadoDoTamanhoDoLimite_Devolve400SemTextoDoFramework()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            int limite = ConstantsDocumento.TamanhoMaximoBytes + ConstantsValues.FolgaCorpoMultipartFotoVeiculo;
            using ByteArrayContent corpo = new ByteArrayContent(new byte[limite + 1]);
            corpo.Headers.ContentType = MediaTypeHeaderValue.Parse("multipart/form-data; boundary=limite");

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, corpo);
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.DoesNotContain("Request body", texto, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>M5 (30/11/2026): corpo totalmente vazio responde 400 no formato do projeto, sem o texto do framework.</summary>
        [Fact]
        public async Task LerCnh_CorpoTotalmenteVazio_Devolve400SemTextoDoFramework()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using ByteArrayContent corpo = new ByteArrayContent(new byte[0]);
            corpo.Headers.ContentType = MediaTypeHeaderValue.Parse("multipart/form-data; boundary=limite");

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, corpo);
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.DoesNotContain(TextoDoFrameworkVazio, texto, StringComparison.OrdinalIgnoreCase);
        }

        [Fact]
        public async Task LerCnh_RespostaNaoTrazNomeDeProvedorNemDeModelo()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(JpegValido, NomeCnh);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.DoesNotContain(ConstantsDocumento.ProvedorFake, texto);
            Assert.DoesNotContain(ModeloDeTeste, texto);
            Assert.DoesNotContain("provedor", texto, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("modeloOcr", texto, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>
        /// M5/M4 (30/11/2026): o provedor falha citando o nome do arquivo, cru e codificado. A resposta (502) e o log nao trazem
        /// o nome em nenhuma das formas, e o teto de concorrencia volta a ter as quatro leituras (a falha nao o prende).
        /// </summary>
        [Fact]
        public async Task LerCnh_FalhaDoProvedorComONomeDoArquivo_Devolve502SemONomeNaRespostaNemNoLog()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory(ProvedorQueFalha);
            using HttpClient cliente = fabrica.CreateClient();
            using MultipartFormDataContent formulario = Formulario(JpegValido, NomeComEspacos);

            using HttpResponseMessage resposta = await cliente.PostAsync(Rota, formulario);
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadGateway, resposta.StatusCode);
            Assert.DoesNotContain("qx7k2m", texto, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(NomeComEspacosCodificado, texto, StringComparison.OrdinalIgnoreCase);

            foreach (string entrada in fabrica.Log.Entries.Concat(fabrica.Log.Erros))
            {
                Assert.DoesNotContain(NomeComEspacos, entrada);
                Assert.DoesNotContain(NomeComEspacosCodificado, entrada, StringComparison.OrdinalIgnoreCase);
            }

            TetoLeituraCnh teto = fabrica.Services.GetRequiredService<TetoLeituraCnh>();
            for (int i = 0; i < ConstantsValues.LeiturasCnhSimultaneasPadrao; i++)
            {
                Assert.True(teto.TentarOcupar());
            }
        }

        /// <summary>M5 (30/11/2026): dentro do limite responde 200 em todas; acima, 429; outro IP nao e afetado.</summary>
        [Fact]
        public async Task LerCnh_AcimaDoLimitePorIp_Devolve429ESemAfetarOutroIp()
        {
            Dictionary<string, string?> limites = new Dictionary<string, string?> { { ConstantsValues.ChaveLimiteLeituraCnh, "2" } };
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory(limites: limites);
            using HttpClient cliente = fabrica.CreateClient();

            using HttpResponseMessage primeira = await EnviarComIpAsync(cliente, "10.0.0.1", Formulario(JpegValido, NomeCnh));
            using HttpResponseMessage segunda = await EnviarComIpAsync(cliente, "10.0.0.1", Formulario(JpegValido, NomeCnh));
            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);

            using HttpResponseMessage excedido = await EnviarComIpAsync(cliente, "10.0.0.1", Formulario(JpegValido, NomeCnh));
            JsonElement corpo = JsonDocument.Parse(await excedido.Content.ReadAsStringAsync()).RootElement;
            Assert.Equal(HttpStatusCode.TooManyRequests, excedido.StatusCode);
            Assert.Equal(ConstantsMessage.TituloLimiteRequisicoes, corpo.GetProperty(CampoTitle).GetString());
            Assert.Equal(ConstantsMessage.ErroLimiteRequisicoes, corpo.GetProperty(CampoDetail).GetString());

            using HttpResponseMessage outroIp = await EnviarComIpAsync(cliente, "10.0.0.2", Formulario(JpegValido, NomeCnh));
            Assert.Equal(HttpStatusCode.OK, outroIp.StatusCode);
        }

        /// <summary>M3 (30/11/2026): o teto geral por minuto vale mesmo com IPs diferentes; a recusa vem depois do limite por IP.</summary>
        [Fact]
        public async Task LerCnh_AcimaDoTetoGeralPorMinuto_Devolve429MesmoComIpsDiferentes()
        {
            Dictionary<string, string?> limites = new Dictionary<string, string?> { { ConstantsValues.ChaveTetoLeituraCnhPorMinuto, "3" } };
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory(limites: limites);
            using HttpClient cliente = fabrica.CreateClient();

            for (int i = 1; i <= 3; i++)
            {
                using HttpResponseMessage dentro = await EnviarComIpAsync(cliente, "10.1.0." + i.ToString(CultureInfo.InvariantCulture), Formulario(JpegValido, NomeCnh));
                Assert.Equal(HttpStatusCode.OK, dentro.StatusCode);
            }

            using HttpResponseMessage excedido = await EnviarComIpAsync(cliente, "10.1.0.9", Formulario(JpegValido, NomeCnh));
            Assert.Equal(HttpStatusCode.TooManyRequests, excedido.StatusCode);
        }

        /// <summary>M3 (30/11/2026): a quinta leitura simultanea responde 429; liberada uma, a leitura seguinte volta a passar.</summary>
        [Fact]
        public async Task LerCnh_QuintaLeituraSimultanea_Devolve429_E_LiberadaUmaVoltaAPassar()
        {
            using LeituraCnhWebFactory fabrica = new LeituraCnhWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            TetoLeituraCnh teto = fabrica.Services.GetRequiredService<TetoLeituraCnh>();

            for (int i = 0; i < ConstantsValues.LeiturasCnhSimultaneasPadrao; i++)
            {
                Assert.True(teto.TentarOcupar());
            }

            using HttpResponseMessage recusada = await cliente.PostAsync(Rota, Formulario(JpegValido, NomeCnh));
            Assert.Equal(HttpStatusCode.TooManyRequests, recusada.StatusCode);

            teto.Liberar();

            using HttpResponseMessage volta = await cliente.PostAsync(Rota, Formulario(JpegValido, NomeCnh));
            Assert.Equal(HttpStatusCode.OK, volta.StatusCode);
        }

        /// <summary>M5 (30/11/2026): o atributo de limite de corpo da acao confere o valor (teto da imagem mais a folga multipart).</summary>
        [Fact]
        public void LerCnh_TemORequestSizeLimitDoTamanhoDaImagemMaisAFolga()
        {
            System.Reflection.MethodInfo acao = typeof(ClienteCnhLeituraController).GetMethod(nameof(ClienteCnhLeituraController.LerCnh))!;
            RequestSizeLimitAttribute? limite = acao.GetCustomAttributes(typeof(RequestSizeLimitAttribute), false).Cast<RequestSizeLimitAttribute>().SingleOrDefault();

            Assert.NotNull(limite);
            long esperado = ConstantsDocumento.TamanhoMaximoBytes + ConstantsValues.FolgaCorpoMultipartFotoVeiculo;
            IRequestSizeLimitMetadata metadado = limite!;
            Assert.Equal<long?>(esperado, metadado.MaxRequestBodySize);
        }
    }
}
