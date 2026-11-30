using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers.Armazenamento;
using AutoVia.Tests.Api;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SkiaSharp;
using System;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;

namespace AutoVia.Tests.Avarias;

/// <summary>RF19: registro multipart e leitura da foto com API, servico, gateway e disco reais, sem banco ou rede.</summary>
public sealed class AvariaArmazenamentoDiscoHttpTests
{
    private const int IdLocacao = 10;
    private const int IdFuncionario = 1;
    private const int IdEmpresa = 1;
    private const string Rota = "/api/vistorias/14/avarias";
    private const string Descricao = "Arranhao na porta";
    private const string CampoDescricao = "descricao";
    private const string CampoGravidade = "gravidade";
    private const string CampoValor = "valorEstimado";
    private const string CampoFoto = "foto";
    private const string CampoUrl = "url";
    private const string CampoIdAvaria = "idAvaria";
    private const string CampoIdVistoria = "idVistoria";
    private const string CampoErrors = "errors";
    private const string NomeFoto = "foto.jpg";
    private const string ValorFormulario = "150.50";
    private const string GravidadeInvalida = "CRITICA";
    private const string MimeProblema = "application/problem+json";
    private const string SubpastaVistorias = "vistorias";
    private const string SubpastaAvarias = "avarias";
    private const string NomeObjeto = "foto";
    private const decimal ValorEstimado = 150.50m;

    [Theory]
    [InlineData(GravidadeAvaria.LEVE)]
    [InlineData(GravidadeAvaria.MEDIA)]
    [InlineData(GravidadeAvaria.GRAVE)]
    public async Task RegistrarAvariaDevolve201ComVinculoEUrlQueServeImagemGravadaEmDisco(GravidadeAvaria gravidade)
    {
        using FabricaArmazenamentoDisco disco = new FabricaArmazenamentoDisco();
        FakeVistoriaSaidaRepository saidas = new FakeVistoriaSaidaRepository();
        FakeAvariaRepository avarias = new FakeAvariaRepository(saidas);
        using WebApplicationFactory<Program> fabrica = ConfigurarRepositorios(disco, saidas, avarias);
        using HttpClient cliente = fabrica.CreateClient();

        using HttpResponseMessage resposta = await PostarAsync(cliente, TokenDe(disco), gravidade.ToString());

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        using JsonDocument documento = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync());
        JsonElement criada = documento.RootElement;
        int idAvaria = criada.GetProperty(CampoIdAvaria).GetInt32();
        Assert.True(idAvaria > 0);
        Assert.Equal(AvariaHttpTests.IdVistoria, criada.GetProperty(CampoIdVistoria).GetInt32());
        Assert.Equal(Descricao, criada.GetProperty(CampoDescricao).GetString());
        Assert.Equal(gravidade.ToString(), criada.GetProperty(CampoGravidade).GetString());
        Assert.Equal(ValorEstimado, criada.GetProperty(CampoValor).GetDecimal());
        Assert.NotNull(resposta.Headers.Location);
        Assert.EndsWith(Rota + "/" + idAvaria.ToString(CultureInfo.InvariantCulture), resposta.Headers.Location!.ToString());
        Assert.Equal(1, avarias.CriacaoCount);
        Assert.True(avarias.CriadoSobTrava);
        Avaria persistida = Assert.IsType<Avaria>(avarias.UltimaCriada);
        Assert.Equal(idAvaria, persistida.IdAvaria);
        Assert.Equal(AvariaHttpTests.IdVistoria, persistida.IdVistoria);
        Assert.Equal(gravidade, persistida.Gravidade);
        Assert.Equal(ValorEstimado, persistida.ValorEstimado);

        string pasta = Path.Combine(disco.PastaDosArquivos, SubpastaVistorias,
            AvariaHttpTests.IdVistoria.ToString(CultureInfo.InvariantCulture), SubpastaAvarias,
            idAvaria.ToString(CultureInfo.InvariantCulture));
        string arquivo = Assert.Single(Directory.GetFiles(pasta));
        Assert.Equal(NomeObjeto, Path.GetFileName(arquivo));
        byte[] gravado = await File.ReadAllBytesAsync(arquivo);
        Assert.NotEmpty(gravado);
        string? url = criada.GetProperty(CampoFoto).GetProperty(CampoUrl).GetString();
        Assert.False(string.IsNullOrWhiteSpace(url));
        Uri endereco = new Uri(url!, UriKind.Absolute);
        Assert.Equal(cliente.BaseAddress!.Authority, endereco.Authority);

        // Usa a URL devolvida; HttpClient do TestServer nao abre conexao de rede.
        using HttpResponseMessage leitura = await cliente.GetAsync(endereco);
        Assert.Equal(HttpStatusCode.OK, leitura.StatusCode);
        Assert.Equal(ConstantsArmazenamento.MimeJpeg, leitura.Content.Headers.ContentType?.MediaType);
        byte[] recebido = await leitura.Content.ReadAsByteArrayAsync();
        Assert.Equal(gravado, recebido);
        using SKBitmap? imagem = SKBitmap.Decode(recebido);
        Assert.NotNull(imagem);
        Assert.Equal(1, imagem!.Width);
        Assert.Equal(1, imagem.Height);
    }

    [Fact]
    public async Task GravidadeInvalidaDevolve400ProblemSemGravarAvariaNemArquivo()
    {
        using FabricaArmazenamentoDisco disco = new FabricaArmazenamentoDisco();
        FakeVistoriaSaidaRepository saidas = new FakeVistoriaSaidaRepository();
        FakeAvariaRepository avarias = new FakeAvariaRepository(saidas);
        using WebApplicationFactory<Program> fabrica = ConfigurarRepositorios(disco, saidas, avarias);
        using HttpClient cliente = fabrica.CreateClient();

        using HttpResponseMessage resposta = await PostarAsync(cliente, TokenDe(disco), GravidadeInvalida);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal(MimeProblema, resposta.Content.Headers.ContentType?.MediaType);
        using JsonDocument documento = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync());
        Assert.Equal(ConstantsMessage.ErroAvariaGravidadeInvalida,
            documento.RootElement.GetProperty(CampoErrors).GetProperty(CampoGravidade)[0].GetString());
        Assert.Equal(0, avarias.CriacaoCount);
        Assert.Null(avarias.UltimaCriada);
        Assert.False(Directory.Exists(disco.Raiz));
    }

    private static WebApplicationFactory<Program> ConfigurarRepositorios(FabricaArmazenamentoDisco disco,
        FakeVistoriaSaidaRepository saidas, FakeAvariaRepository avarias)
    {
        saidas.Vistorias.Vistorias.Add(new Vistoria
        {
            IdVistoria = AvariaHttpTests.IdVistoria, IdLocacao = IdLocacao, Tipo = TipoVistoria.ENTRADA,
            Locacao = new Locacao
            {
                IdLocacao = IdLocacao, Status = StatusLocacao.EM_ANDAMENTO,
                Veiculo = new Veiculo { IdEmpresa = IdEmpresa }
            }
        });
        // Conserva gateway, provider e assinatura reais; relogio controlado e limpeza pertencem a fabrica original.
        return disco.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IAvariaRepository>();
            services.RemoveAll<IVistoriaRepository>();
            services.RemoveAll<IVistoriaSaidaRepository>();
            services.AddSingleton<IAvariaRepository>(new AvariaHttpTests.RepositorioAvariaComEscopoEmpresa(avarias, IdEmpresa));
            services.AddSingleton<IVistoriaRepository>(saidas.Vistorias);
            services.AddSingleton<IVistoriaSaidaRepository>(saidas);
        }));
    }

    private static string TokenDe(FabricaArmazenamentoDisco disco)
    {
        JwtOptions opcoes = new JwtOptions
        {
            Emissor = AutenticacaoWebFactory.Emissor, Audiencia = AutenticacaoWebFactory.Audiencia,
            ExpiracaoMinutos = 120, Chave = disco.ChaveJwt
        };
        TokenService tokens = new TokenService(opcoes, new FakeLogService());
        string versao = tokens.CalcularVersaoSessao(disco.HashSenhaFuncionario);
        return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, IdFuncionario, Descricao, CargoFuncionario.ATENDENTE,
            versao, false, IdEmpresa).Token;
    }

    private static async Task<HttpResponseMessage> PostarAsync(HttpClient cliente, string token, string gravidade)
    {
        using HttpRequestMessage pedido = new HttpRequestMessage(HttpMethod.Post, Rota);
        pedido.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
        MultipartFormDataContent formulario = new MultipartFormDataContent();
        formulario.Add(new StringContent(Descricao), CampoDescricao);
        formulario.Add(new StringContent(gravidade), CampoGravidade);
        formulario.Add(new StringContent(ValorFormulario), CampoValor);
        ByteArrayContent foto = new ByteArrayContent(AvariaHttpTests.JpegValido());
        foto.Headers.ContentType = new MediaTypeHeaderValue(ConstantsArmazenamento.MimeJpeg);
        formulario.Add(foto, CampoFoto, NomeFoto);
        pedido.Content = formulario;
        return await cliente.SendAsync(pedido);
    }
}
