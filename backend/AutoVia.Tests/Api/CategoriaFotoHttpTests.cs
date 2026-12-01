using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Foto da categoria por HTTP (servidor em memoria, armazenamento e processador trocados por duplos): PUT 200 com fotoCategoria; PUT 400
    /// (sem arquivo, tipo pelos bytes, JPEG declarado como octeto, acima do tamanho); arquivo de exatamente 10 MB passa; PUT 404 (desativada,
    /// inexistente); PUT 502 (armazenamento falhando); 401 sem token e 403 de administrador de locadora comum; DELETE 204 com e sem foto;
    /// leituras publicas com fotoCategoria e com a assinatura falhando. Nada chega ao PostgreSQL.
    /// </summary>
    public sealed class CategoriaFotoHttpTests
    {
        private const string RotaPlataforma = "/api/plataforma/categorias";
        private const string RotaCategorias = "/api/categorias";
        private const string NomeFoto = "Com Foto";
        private const string NomeSemFoto = "Sem Foto";
        private const string NomeDesativada = "Desativada";
        private const string ChaveDeTeste = "categorias/1/foto/0123456789abcdef0123456789abcdef.jpg";
        private const string CampoFotoCategoria = "fotoCategoria";
        private const string CampoErro = "erroFotoCategoria";
        private const string CampoUrl = "url";
        private const string CampoDetail = "detail";
        private const string TipoJpeg = "image/jpeg";
        private const string TipoOctetos = "application/octet-stream";
        private const string TipoJson = "application/json";
        private const string CampoFormulario = "foto";
        private const string NomeArquivo = "foto.jpg";
        private const int TamanhoDezMegabytes = 10 * 1024 * 1024;
        private static readonly byte[] AssinaturaJpeg = { 0xFF, 0xD8, 0xFF, 0xE0 };
        private static readonly byte[] ConteudoExe = { 0x4D, 0x5A, 0x90, 0x00 };

        /// <summary>Fabrica com o armazenamento e o processador trocados por duplos (o restante e o da fabrica de contexto de empresa).</summary>
        public sealed class FotoCategoriaWebFactory : ContextoEmpresaWebFactory
        {
            public FakeArmazenamentoGateway Armazenamento { get; } = new FakeArmazenamentoGateway();

            public FakeProcessadorFotoService Processador { get; } = new FakeProcessadorFotoService();

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IArmazenamentoGateway>();
                    services.AddSingleton<IArmazenamentoGateway>(Armazenamento);
                    services.RemoveAll<IProcessadorFotoService>();
                    services.AddSingleton<IProcessadorFotoService>(Processador);
                });
            }
        }

        /// <summary>PUT com JPEG valido devolve 200 e a categoria com fotoCategoria (URL assinada), sem chave na resposta.</summary>
        [Fact]
        public async Task Put_JpegValido_Devolve200ComFotoCategoria()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria categoria = new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m };
            fabrica.Categorias.Adicionar(categoria);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/" + categoria.IdCategoria + "/foto", token, Formulario(ConteudoJpeg(), TipoJpeg)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);
            JsonElement corpo = documento.RootElement;
            Assert.False(string.IsNullOrWhiteSpace(corpo.GetProperty(CampoFotoCategoria).GetProperty(CampoUrl).GetString()));
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(CampoErro).ValueKind);
            Assert.DoesNotContain("chave", texto, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>PUT sem arquivo responde 400.</summary>
        [Fact]
        public async Task Put_SemArquivo_Devolve400()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", token, new MultipartFormDataContent()));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>PUT com arquivo cujos bytes nao sao JPEG nem PNG responde 400, mesmo declarado como JPEG.</summary>
        [Fact]
        public async Task Put_TipoErradoPelosBytes_Devolve400()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", token, Formulario(ConteudoExe, TipoJpeg)));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>JPEG valido declarado como application/octet-stream responde 400 (o tipo declarado tambem e conferido).</summary>
        [Fact]
        public async Task Put_JpegDeclaradoComoOctetos_Devolve400()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", token, Formulario(ConteudoJpeg(), TipoOctetos)));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>Arquivo acima de 10 MB responde 400 (e nada e enviado).</summary>
        [Fact]
        public async Task Put_AcimaDeDezMegabytes_Devolve400()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", token, Formulario(ConteudoDeTamanho(TamanhoDezMegabytes + 1), TipoJpeg)));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>Arquivo de exatamente 10 MB passa na validacao e responde 200.</summary>
        [Fact]
        public async Task Put_ExatamenteDezMegabytes_Passa()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", token, Formulario(ConteudoDeTamanho(TamanhoDezMegabytes), TipoJpeg)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        /// <summary>PUT de categoria desativada e de id inexistente responde 404 e nao toca no armazenamento.</summary>
        [Fact]
        public async Task Put_DesativadaOuInexistente_Devolve404()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria desativada = new Categoria { Nome = NomeDesativada, ValorDiariaBase = 150m };
            desativada.Disable();
            fabrica.Categorias.Adicionar(desativada);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage naoDesativada = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/" + desativada.IdCategoria + "/foto", token, Formulario(ConteudoJpeg(), TipoJpeg)));
            HttpResponseMessage inexistente = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/999/foto", token, Formulario(ConteudoJpeg(), TipoJpeg)));

            Assert.Equal(HttpStatusCode.NotFound, naoDesativada.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, inexistente.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>Armazenamento falhando no envio responde 502 e nada e gravado na categoria.</summary>
        [Fact]
        public async Task Put_ArmazenamentoFalhando_Devolve502SemGravar()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria categoria = new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m };
            fabrica.Categorias.Adicionar(categoria);
            fabrica.Armazenamento.FalharEnvioIntegracao = true;
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/" + categoria.IdCategoria + "/foto", token, Formulario(ConteudoJpeg(), TipoJpeg)));

            Assert.Equal(HttpStatusCode.BadGateway, resposta.StatusCode);
            Assert.Null(fabrica.Categorias.Armazenados[0].ChaveFoto);
        }

        /// <summary>Sem token o PUT responde 401; administrador de locadora comum responde 403, e nada e enviado.</summary>
        [Fact]
        public async Task Put_SemTokenOuOutraLocadora_Devolve401Ou403()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string tokenComum = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage semToken = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", null, Formulario(ConteudoJpeg(), TipoJpeg)));
            HttpResponseMessage locadoraComum = await cliente.SendAsync(Requisicao(HttpMethod.Put, RotaPlataforma + "/1/foto", tokenComum, Formulario(ConteudoJpeg(), TipoJpeg)));

            Assert.Equal(HttpStatusCode.Unauthorized, semToken.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, locadoraComum.StatusCode);
            Assert.Equal(0, fabrica.Armazenamento.UploadCount);
        }

        /// <summary>DELETE com foto responde 204, apaga o objeto e zera a chave; DELETE sem foto tambem responde 204.</summary>
        [Fact]
        public async Task Delete_ComFotoEMesmoSemFoto_Devolve204()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeFoto, ValorDiariaBase = 150m, ChaveFoto = ChaveDeTeste });
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage comFoto = await cliente.SendAsync(Requisicao(HttpMethod.Delete, RotaPlataforma + "/1/foto", token, null));
            HttpResponseMessage semFoto = await cliente.SendAsync(Requisicao(HttpMethod.Delete, RotaPlataforma + "/2/foto", token, null));

            Assert.Equal(HttpStatusCode.NoContent, comFoto.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, semFoto.StatusCode);
            Assert.Equal(new[] { ChaveDeTeste }, fabrica.Armazenamento.RemoveKeys.ToArray());
            Assert.Null(fabrica.Categorias.Armazenados.Single(x => x.IdCategoria == 1).ChaveFoto);
        }

        /// <summary>As leituras publicas (lista e detalhe) trazem fotoCategoria na categoria com foto e nulo na sem foto.</summary>
        [Fact]
        public async Task Leituras_PublicasTrazemFotoCategoria()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeFoto, ValorDiariaBase = 150m, ChaveFoto = ChaveDeTeste });
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });

            HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaCategorias, null, null));
            HttpResponseMessage detalhe = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaCategorias + "/1", null, null));

            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            Assert.Equal(HttpStatusCode.OK, detalhe.StatusCode);
            JsonElement itens = (await LerJsonAsync(lista)).GetProperty("itens");
            Assert.Equal(JsonValueKind.Object, itens[0].GetProperty(CampoFotoCategoria).ValueKind);
            Assert.Equal(JsonValueKind.Null, itens[1].GetProperty(CampoFotoCategoria).ValueKind);
            JsonElement unico = await LerJsonAsync(detalhe);
            Assert.Equal(JsonValueKind.Object, unico.GetProperty(CampoFotoCategoria).ValueKind);
        }

        /// <summary>Com a assinatura falhando, a lista publica responde 200 com fotoCategoria nulo e erroFotoCategoria so no item com foto.</summary>
        [Fact]
        public async Task Leitura_PublicaComAssinaturaFalhando_Devolve200ComErroSoNoItemComFoto()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeFoto, ValorDiariaBase = 150m, ChaveFoto = ChaveDeTeste });
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeSemFoto, ValorDiariaBase = 150m });
            fabrica.Armazenamento.FalharAssinatura = true;

            HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaCategorias, null, null));

            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            JsonElement itens = (await LerJsonAsync(lista)).GetProperty("itens");
            Assert.Equal(JsonValueKind.Null, itens[0].GetProperty(CampoFotoCategoria).ValueKind);
            Assert.False(string.IsNullOrWhiteSpace(itens[0].GetProperty(CampoErro).GetString()));
            Assert.Equal(JsonValueKind.Null, itens[1].GetProperty(CampoErro).ValueKind);
        }

        /// <summary>DELETE sem token responde 401 e DELETE de administrador de locadora comum responde 403; nada e removido e a foto continua na categoria.</summary>
        [Fact]
        public async Task Delete_SemTokenOuOutraLocadora_Devolve401Ou403()
        {
            using FotoCategoriaWebFactory fabrica = new FotoCategoriaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomeFoto, ValorDiariaBase = 150m, ChaveFoto = ChaveDeTeste });
            string tokenComum = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage semToken = await cliente.SendAsync(Requisicao(HttpMethod.Delete, RotaPlataforma + "/1/foto", null, null));
            HttpResponseMessage locadoraComum = await cliente.SendAsync(Requisicao(HttpMethod.Delete, RotaPlataforma + "/1/foto", tokenComum, null));

            Assert.Equal(HttpStatusCode.Unauthorized, semToken.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, locadoraComum.StatusCode);
            Assert.Empty(fabrica.Armazenamento.RemoveKeys);
            Assert.Equal(ChaveDeTeste, fabrica.Categorias.Armazenados.Single(x => x.IdCategoria == 1).ChaveFoto);
        }

        private static byte[] ConteudoJpeg()
        {
            return ConteudoDeTamanho(64, AssinaturaJpeg);
        }

        private static byte[] ConteudoDeTamanho(int tamanho, byte[]? cabecalho = null)
        {
            byte[] conteudo = new byte[tamanho];
            byte[] inicio = cabecalho ?? AssinaturaJpeg;
            for (int i = 0; i < inicio.Length && i < tamanho; i++)
            {
                conteudo[i] = inicio[i];
            }

            return conteudo;
        }

        private static MultipartFormDataContent Formulario(byte[] conteudo, string tipo)
        {
            MultipartFormDataContent formulario = new MultipartFormDataContent();
            ByteArrayContent arquivo = new ByteArrayContent(conteudo);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue(tipo);
            formulario.Add(arquivo, CampoFormulario, NomeArquivo);

            return formulario;
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string url, string? token, HttpContent? conteudo)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            requisicao.Content = conteudo;

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }

        private static string TokenDeFuncionario(FotoCategoriaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, cargo, versaoSessao, false, idEmpresa).Token;
        }
    }
}
