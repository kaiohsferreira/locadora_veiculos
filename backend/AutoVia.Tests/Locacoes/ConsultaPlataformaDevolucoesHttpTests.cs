using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Api;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Locacoes
{
    /// <summary>
    /// Consulta da plataforma em GET /api/locacoes (devolucoes pendentes, B2), pelo pipeline HTTP: a equipe (funcionario AUTOVIA
    /// da operadora) sem idLocadora, com idLocadora e com 0; a locadora comum com idLocadora de outra locadora (403) e sem o
    /// parametro (como hoje, sem os campos novos). O repositorio de locacoes e o fake, que nao filtra por locadora: o corte por
    /// locadora fica na prova SQL (VisaoPlataformaRepositoriosSqlTests e LocacaoConsultasSqlTests).
    /// </summary>
    public class ConsultaPlataformaDevolucoesHttpTests
    {
        private const string Rota = "/api/locacoes";
        private const string ParametroIdLocadora = "?idLocadora=";
        private const string ParametroIdLocadoraZero = "?idLocadora=0";
        private const string PropriedadeItens = "itens";
        private const string PropriedadeIdLocadora = "idLocadora";
        private const string PropriedadeNomeLocadora = "nomeLocadora";
        private const string PropriedadePlaca = "placa";
        private const string PlacaDaLocadoraComum = "BBB2B22";
        private const string PlacaDaLocadoraOutra = "CCC3C33";

        [Fact]
        public async Task Equipe_SemParametro_Devolve200ComAIdDaLocadoraDeCadaItem()
        {
            using DevolucoesVisaoWebFactory fabrica = new DevolucoesVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Rota, token));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(fabrica.EmpresaComum.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaLocadoraComum));
            Assert.Equal(fabrica.LocadoraOutra.IdEmpresa, IdLocadoraDoItem(corpo, PlacaDaLocadoraOutra));
        }

        [Fact]
        public async Task Equipe_ComIdLocadora_Devolve200()
        {
            using DevolucoesVisaoWebFactory fabrica = new DevolucoesVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Rota + ParametroIdLocadora + fabrica.EmpresaComum.IdEmpresa, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task Equipe_IdLocadoraZero_Devolve400ComIdInvalido()
        {
            using DevolucoesVisaoWebFactory fabrica = new DevolucoesVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Rota + ParametroIdLocadoraZero, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroIdLocadoraInvalido));
        }

        [Fact]
        public async Task LocadoraComum_ComIdLocadora_Devolve403ComSemPermissao()
        {
            using DevolucoesVisaoWebFactory fabrica = new DevolucoesVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Rota + ParametroIdLocadora + fabrica.LocadoraOutra.IdEmpresa, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.True(ContemMensagem(texto, ConstantsMessage.ErroFiltroLocadoraSemPermissao));
        }

        [Fact]
        public async Task LocadoraComum_SemParametro_Devolve200SemOsCamposDeLocadora()
        {
            using DevolucoesVisaoWebFactory fabrica = new DevolucoesVisaoWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(Rota, token));
            string texto = await resposta.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.DoesNotContain(PropriedadeIdLocadora, texto);
            Assert.DoesNotContain(PropriedadeNomeLocadora, texto);
        }

        /// <summary>Id da locadora do item com a placa informada (campo idLocadora ausente devolve null).</summary>
        private static int? IdLocadoraDoItem(JsonElement corpo, string placa)
        {
            foreach (JsonElement item in corpo.GetProperty(PropriedadeItens).EnumerateArray())
            {
                if (item.GetProperty(PropriedadePlaca).GetString() == placa && item.TryGetProperty(PropriedadeIdLocadora, out JsonElement valor))
                {
                    return valor.GetInt32();
                }
            }

            return null;
        }

        private static HttpRequestMessage Requisicao(string caminho, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, caminho);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static bool ContemMensagem(string texto, string mensagem)
        {
            return texto.Contains(mensagem, StringComparison.Ordinal)
                || texto.Contains(JsonEncodedText.Encode(mensagem).Value, StringComparison.Ordinal);
        }

        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario)
        {
            TokenService tokens = CriarTokenService(fabrica);
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, funcionario.Cargo, versaoSessao, false, funcionario.IdEmpresa).Token;
        }

        private static TokenService CriarTokenService(ContextoEmpresaWebFactory fabrica)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };

            return new TokenService(opcoes, new FakeLogService());
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }

    /// <summary>
    /// Servidor de teste da consulta de devolucoes na visao da plataforma: o contexto de empresa (operadora e locadora comum) mais
    /// uma terceira locadora, e o repositorio de locacoes em memoria com uma locacao em aberto de cada locadora comum.
    /// </summary>
    public sealed class DevolucoesVisaoWebFactory : ContextoEmpresaWebFactory
    {
        private const string PlacaDaLocadoraComum = "BBB2B22";
        private const string PlacaDaLocadoraOutra = "CCC3C33";
        private const string RazaoLocadoraOutra = "Locadora Outra Ltda";
        private const string NomeFantasiaLocadoraOutra = "Locadora Outra";
        private const string CnpjLocadoraOutra = "33333333333333";
        private const string NomeDoCliente = "Cliente de teste";
        private const string CpfDoCliente = "52998224725";

        public DevolucoesVisaoWebFactory()
        {
            LocadoraOutra = new Empresa
            {
                RazaoSocial = RazaoLocadoraOutra,
                NomeFantasia = NomeFantasiaLocadoraOutra,
                Cnpj = CnpjLocadoraOutra,
                Ativo = true,
                Operadora = false
            };
            Repositorio.AdicionarEmpresa(LocadoraOutra);

            DateTime agora = DateTime.Now;
            Locacoes = new FakeLocacaoRepository();
            Locacoes.Adicionar(CriarLocacao(1, EmpresaComum, PlacaDaLocadoraComum, agora));
            Locacoes.Adicionar(CriarLocacao(2, LocadoraOutra, PlacaDaLocadoraOutra, agora));
        }

        /// <summary>Locadora comum de terceiro, semeada so para a equipe ver duas locadoras.</summary>
        public Empresa LocadoraOutra { get; }

        /// <summary>Repositorio de locacoes em memoria, trocado no servidor de teste.</summary>
        public FakeLocacaoRepository Locacoes { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<ILocacaoRepository>();
                services.AddSingleton<ILocacaoRepository>(Locacoes);
            });
        }

        private static Locacao CriarLocacao(int idLocacao, Empresa empresa, string placa, DateTime agora)
        {
            Veiculo veiculo = new Veiculo
            {
                IdVeiculo = idLocacao + 40,
                IdEmpresa = empresa.IdEmpresa,
                Empresa = empresa,
                Placa = placa,
                Marca = "Fiat",
                Modelo = "Toro",
                KmAtual = 1500,
                ValorDiaria = 200m,
                AnoModelo = 2024,
                IdCategoria = 3
            };

            return new Locacao
            {
                IdLocacao = idLocacao,
                IdCliente = 30,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                IdFuncionario = 20,
                DataRetirada = agora.AddDays(-1),
                DataDevolucaoPrevista = agora.AddDays(3),
                KmSaida = 1000,
                ValorDiaria = 200m,
                Status = StatusLocacao.EM_ANDAMENTO,
                Cliente = new Cliente { IdCliente = 30, Nome = NomeDoCliente, Cpf = CpfDoCliente }
            };
        }
    }
}
