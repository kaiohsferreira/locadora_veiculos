using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rotas de alugueis da plataforma por HTTP (servidor em memoria; repositorio de alugueis trocado por fake): 401 sem token,
    /// 403 para cliente, funcionario comum e atendente da operadora, 200 com Cache-Control no-store, 400 para pagina 6 e periodo
    /// meio informado, 404 do detalhe com a mensagem da constante e 429 da politica de consulta. Fixa o texto bruto das datas
    /// (data pura e data com hora). Nada chega ao PostgreSQL.
    /// </summary>
    public class PlataformaAluguelHttpTests
    {
        private const string RotaReservas = "/api/plataforma/alugueis/reservas";
        private const string RotaLocacoes = "/api/plataforma/alugueis/locacoes";
        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string LimiteCotaBaixa = "2";
        private const string MediaProblema = "application/problem+json";
        private const string TipoJson = "application/json";
        private const string CampoItens = "itens";
        private const string CampoDetail = "detail";
        private const string CampoDe = "de";
        private const string CampoAte = "ate";
        private const string CampoDataReserva = "dataReserva";
        private const string CampoDataReservaStr = "dataReservaStr";
        private const string ChaveLimiteConsulta = "Plataforma:LimiteConsultaPorMinuto";
        private const string ChaveLimiteEscrita = "Plataforma:LimiteEscritaPorMinuto";
        private const int LimiteFolgado = 1000;
        private const int LimiteConsultaBaixo = 2;
        private const string CpfAdminOperadora = "12345678909";
        private const string CpfAdminComum = "39053344705";
        private const string CpfAtendenteOperadora = "52998224725";
        private const string CnpjLocadoraComum = "22222222222222";
        private const string NomeLocadoraComum = "Locadora Comum";
        private const string CpfClienteDeTeste = "11144477735";
        private const string NomeClienteDeTeste = "Cliente de teste";
        private const string PlacaDeTeste = "ABC1D23";
        private const int IdDetalheTeste = 1;

        [Fact]
        public async Task SemToken_Devolve401NasQuatroRotas()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, null));

                Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task AdministradorDeLocadoraComum_Devolve403NasQuatroRotas()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            }
        }

        [Fact]
        public async Task AtendenteDaOperadora_Devolve403NasQuatroRotas()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            foreach (string url in RotasDeTeste())
            {
                HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            }
        }

        /// <summary>Cliente com sessao valida (cadastro aprovado no repositorio de teste) recebe 403 nas quatro rotas, com no-store.</summary>
        [Fact]
        public async Task ClienteComSessaoValida_Devolve403ComNoStoreNasQuatroRotas()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeCliente(fabrica);

            foreach (string url in RotasDeTeste())
            {
                using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, url, token));

                Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
                Assert.True(resposta.Headers.CacheControl?.NoStore);
            }
        }

        [Fact]
        public async Task AdministradorDaOperadora_Devolve200ComNoStore()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Plataforma.Reservas.Add(CriarLinhaReserva(7));
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(1, corpo.GetProperty(CampoItens).GetArrayLength());
        }

        /// <summary>Erro tambem sai com no-store: pagina 6 (400) e detalhe inexistente (404).</summary>
        [Fact]
        public async Task RespostasDeErro_TambemTemNoStore()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage paginaInvalida = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "?pagina=6", token));
            HttpResponseMessage naoEncontrada = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "/999", token));

            Assert.True(paginaInvalida.Headers.CacheControl?.NoStore);
            Assert.True(naoEncontrada.Headers.CacheControl?.NoStore);
        }

        [Fact]
        public async Task PaginaSeis_Devolve400ComProblemDetails()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocacoes + "?pagina=6", token));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        /// <summary>Periodo meio informado (so o de, sem o ate) e 400 com ProblemDetails.</summary>
        [Fact]
        public async Task PeriodoMeio_Devolve400ComProblemDetails()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "?de=2026-01-01", token));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task Detalhe_Inexistente_Devolve404ComAMensagemDaConstante()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "/999", token));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroReservaNaoEncontrada, corpo.GetProperty(CampoDetail).GetString());
        }

        /// <summary>Texto bruto: o periodo da pagina sai como data pura (yyyy-MM-dd) e a data da reserva sai com hora (ISO), e os campos Str em texto PT-BR.</summary>
        [Fact]
        public async Task Datas_TextoBrutoDaDataPuraEDaDataComHora()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Plataforma.Reservas.Add(CriarLinhaReserva(7));
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "?de=2026-01-01&ate=2026-01-31", token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal("2026-01-01", corpo.GetProperty(CampoDe).GetString());
            Assert.Equal("2026-01-31", corpo.GetProperty(CampoAte).GetString());
            JsonElement item = corpo.GetProperty(CampoItens)[0];
            Assert.Equal("2026-05-20T09:00:00", item.GetProperty(CampoDataReserva).GetString());
            Assert.Contains("20/05/2026", item.GetProperty(CampoDataReservaStr).GetString());
        }

        /// <summary>Cota por operador (minuto) de 2: a terceira leitura de reservas e a de locacoes respondem 429 (mesma cota); Locadoras segue 200.</summary>
        [Fact]
        public async Task CotaDoOperadorPorMinuto_Devolve429ParaReservasELocacoes_LocadorasSeguem200()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            fabrica.LimitesCompras[ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = LimiteCotaBaixa;
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocacoes, token));
            HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage quarta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocacoes, token));
            HttpResponseMessage locadoras = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, quarta.StatusCode);
            Assert.Equal(HttpStatusCode.OK, locadoras.StatusCode);
        }

        /// <summary>Cota da operadora inteira (minuto) de 2: a partir da segunda leitura, reservas e locacoes da operadora respondem 429; Locadoras segue 200.</summary>
        [Fact]
        public async Task CotaDaOperadoraPorMinuto_Devolve429ParaReservasELocacoes_LocadorasSeguem200()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            fabrica.LimitesCompras[ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto] = LimiteCotaBaixa;
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocacoes, token));
            HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage locadoras = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, locadoras.StatusCode);
        }

        /// <summary>Cota diaria do operador de 2: a terceira leitura (reserva ou locacao) responde 429; Locadoras segue 200.</summary>
        [Fact]
        public async Task CotaDoOperadorPorDia_Devolve429ParaReservasELocacoes_LocadorasSeguem200()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            fabrica.LimitesCompras[ConstantsValues.ChaveLimiteComprasPorOperadorDia] = LimiteCotaBaixa;
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocacoes, token));
            HttpResponseMessage locadoras = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, locadoras.StatusCode);
        }

        /// <summary>Data com fracao de segundo: o campo cru sai com os microssegundos (ISO) e o irmao Str sai dd/MM/yyyy HH:mm, sem segundos.</summary>
        [Fact]
        public async Task DataComFracao_SaiCruaComMicrossegundosEIrmaoStrSemSegundos()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            PlataformaReservaLinha linha = CriarLinhaReserva(8);
            linha.DataReserva = new DateTime(2026, 5, 20, 9, 0, 0).AddTicks(3055260);
            fabrica.Plataforma.Reservas.Add(linha);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas + "?de=2026-01-01&ate=2026-01-31", token));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement item = (await LerJsonAsync(resposta)).GetProperty(CampoItens)[0];
            Assert.Equal("2026-05-20T09:00:00.305526", item.GetProperty(CampoDataReserva).GetString());
            Assert.Equal("20/05/2026 09:00", item.GetProperty(CampoDataReservaStr).GetString());
        }

        /// <summary>Limite da politica de consulta: a terceira leitura do mesmo IP responde 429.</summary>
        [Fact]
        public async Task Limite429_DaConsulta_EhRealPelaPoliticaPorIp()
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory(LimiteConsultaBaixo);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));
            HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaReservas, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        /// <summary>Metodo que nao e GET nas rotas de alugueis (lista e detalhe) responde 405 com o administrador da operadora.</summary>
        [Theory]
        [InlineData(RotaReservas, "POST")]
        [InlineData(RotaReservas, "PUT")]
        [InlineData(RotaReservas, "PATCH")]
        [InlineData(RotaReservas, "DELETE")]
        [InlineData(RotaReservas + "/1", "POST")]
        [InlineData(RotaReservas + "/1", "PUT")]
        [InlineData(RotaReservas + "/1", "PATCH")]
        [InlineData(RotaReservas + "/1", "DELETE")]
        [InlineData(RotaLocacoes, "POST")]
        [InlineData(RotaLocacoes, "PUT")]
        [InlineData(RotaLocacoes, "PATCH")]
        [InlineData(RotaLocacoes, "DELETE")]
        [InlineData(RotaLocacoes + "/1", "POST")]
        [InlineData(RotaLocacoes + "/1", "PUT")]
        [InlineData(RotaLocacoes + "/1", "PATCH")]
        [InlineData(RotaLocacoes + "/1", "DELETE")]
        public async Task Alugueis_MetodoQueNaoEhGet_Devolve405(string url, string metodo)
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(new HttpMethod(metodo), url, token));

            Assert.Equal(HttpStatusCode.MethodNotAllowed, resposta.StatusCode);
            Assert.Contains(HttpMethod.Get.Method, resposta.Content.Headers.Allow);
            Assert.DoesNotContain(metodo, resposta.Content.Headers.Allow);
        }

        /// <summary>Cota do operador (minuto) de 2 nos detalhes (reserva e locacao): a terceira leitura do detalhe responde 429 e Locadoras segue 200.</summary>
        [Theory]
        [InlineData(RotaReservas)]
        [InlineData(RotaLocacoes)]
        public async Task CotaDoOperadorPorMinuto_Devolve429NosDetalhes(string rotaLista)
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory();
            fabrica.LimitesCompras[ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = LimiteCotaBaixa;
            SemearDetalheTeste(fabrica, rotaLista);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string urlDetalhe = RotaDoDetalheTeste(rotaLista);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage locadoras = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, locadoras.StatusCode);
        }

        /// <summary>Politica de consulta com limite baixo nos detalhes (reserva e locacao): a terceira leitura do detalhe responde 429.</summary>
        [Theory]
        [InlineData(RotaReservas)]
        [InlineData(RotaLocacoes)]
        public async Task Limite429_NosDetalhes_EhRealPelaPolitica(string rotaLista)
        {
            using PlataformaAluguelWebFactory fabrica = new PlataformaAluguelWebFactory(LimiteConsultaBaixo);
            SemearDetalheTeste(fabrica, rotaLista);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string urlDetalhe = RotaDoDetalheTeste(rotaLista);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Get, urlDetalhe, token));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        private static string[] RotasDeTeste()
        {
            return new[] { RotaReservas, RotaReservas + "/1", RotaLocacoes, RotaLocacoes + "/1" };
        }

        /// <summary>Monta a rota do detalhe de teste a partir da rota da lista (uma unica concatenacao).</summary>
        private static string RotaDoDetalheTeste(string rotaLista)
        {
            return rotaLista + "/" + IdDetalheTeste.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Semeia o detalhe de teste da lista informada: reserva para a rota de reservas, locacao para a de locacoes.</summary>
        private static void SemearDetalheTeste(PlataformaAluguelWebFactory fabrica, string rotaLista)
        {
            if (rotaLista == RotaReservas)
            {
                fabrica.Plataforma.DetalhesReservas[IdDetalheTeste] = CriarDetalheReserva(IdDetalheTeste);
            }
            else
            {
                fabrica.Plataforma.DetalhesLocacoes[IdDetalheTeste] = CriarDetalheLocacao(IdDetalheTeste);
            }
        }

        private static PlataformaReservaDetalheLinha CriarDetalheReserva(int id)
        {
            return new PlataformaReservaDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdReserva = id,
                DataReserva = new DateTime(2026, 5, 20, 9, 0, 0),
                DataRetiradaPrevista = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0),
                NomeCategoria = "Economico",
                Situacao = StatusReserva.CANCELADA,
                ValorEstimado = 200m,
                AnoModelo = 2024,
                Cor = "Branca",
                Placa = PlacaDeTeste
            };
        }

        private static PlataformaLocacaoDetalheLinha CriarDetalheLocacao(int id)
        {
            return new PlataformaLocacaoDetalheLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdLocacao = id,
                IdReserva = 7,
                DataRetirada = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0),
                Situacao = StatusLocacao.EM_ANDAMENTO,
                ValorDiaria = 100m,
                ValorTotal = 987.65m,
                AnoModelo = 2024,
                Cor = "Branca",
                Placa = PlacaDeTeste,
                KmSaida = 1000,
                KmChegada = null
            };
        }

        private static PlataformaReservaLinha CriarLinhaReserva(int id)
        {
            return new PlataformaReservaLinha
            {
                IdLocadora = 1,
                NomeLocadora = "Locadora A",
                IdReserva = id,
                DataReserva = new DateTime(2026, 5, 20, 9, 0, 0),
                DataRetiradaPrevista = new DateTime(2026, 6, 1, 10, 0, 0),
                DataDevolucaoPrevista = new DateTime(2026, 6, 3, 10, 0, 0),
                NomeCategoria = "Economico",
                Situacao = StatusReserva.CANCELADA,
                ValorEstimado = 200m
            };
        }

        private static string TokenDeFuncionario(PlataformaAluguelWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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

        /// <summary>Semeia um cliente com cadastro aprovado no repositorio de teste e devolve o token dele (sessao valida).</summary>
        private static string TokenDeCliente(PlataformaAluguelWebFactory fabrica)
        {
            Cliente clienteDeTeste = new Cliente
            {
                Nome = NomeClienteDeTeste,
                Cpf = CpfClienteDeTeste,
                SenhaHash = fabrica.HashSenhaCliente,
                StatusCadastro = StatusCadastroCliente.APROVADO
            };
            fabrica.Repositorio.AdicionarCliente(clienteDeTeste);

            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = fabrica.ChaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string versaoSessao = tokens.CalcularVersaoSessao(fabrica.HashSenhaCliente);

            return tokens.GerarToken(PerfilUsuario.CLIENTE, clienteDeTeste.IdCliente, clienteDeTeste.Nome, null, versaoSessao, false, null).Token;
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string url, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }

        /// <summary>Servidor de teste com o repositorio de alugueis em memoria, a operadora e uma locadora comum.</summary>
        public class PlataformaAluguelWebFactory : AutenticacaoWebFactory
        {
            private readonly int? _limiteConsulta;

            public PlataformaAluguelWebFactory()
                : this(LimiteFolgado)
            {
            }

            /// <summary>Limite por minuto da politica de consulta; nulo = a chave nao e configurada (vale o padrao).</summary>
            public PlataformaAluguelWebFactory(int? limiteConsulta)
                : base(LimiteFolgado, null)
            {
                _limiteConsulta = limiteConsulta;

                Empresa comum = new Empresa
                {
                    RazaoSocial = NomeLocadoraComum + " Ltda",
                    NomeFantasia = NomeLocadoraComum,
                    Cnpj = CnpjLocadoraComum,
                    Ativo = true,
                    Operadora = false
                };

                Repositorio.AdicionarEmpresa(comum);
                EmpresaComum = comum;
                EmpresaOperadora = Repositorio.Empresas.Single(x => x.Operadora);
                AdminOperadora = CriarFuncionario("Admin Operadora", CpfAdminOperadora, CargoFuncionario.ADMINISTRADOR, EmpresaOperadora.IdEmpresa);
                AdminOperadora.Tipo = TipoFuncionario.AUTOVIA;
                AtendenteOperadora = CriarFuncionario("Atendente Operadora", CpfAtendenteOperadora, CargoFuncionario.ATENDENTE, EmpresaOperadora.IdEmpresa);
                AdminComum = CriarFuncionario("Admin Comum", CpfAdminComum, CargoFuncionario.ADMINISTRADOR, EmpresaComum.IdEmpresa);
            }

            public Empresa EmpresaOperadora { get; }

            public Empresa EmpresaComum { get; }

            public Funcionario AdminOperadora { get; }

            public Funcionario AtendenteOperadora { get; }

            public Funcionario AdminComum { get; }

            /// <summary>Repositorio de alugueis em memoria, trocado no servidor de teste.</summary>
            public FakePlataformaAluguelRepository Plataforma { get; } = new FakePlataformaAluguelRepository();

            /// <summary>Limites da particao de compras (chaves de configuracao). Mudam antes do primeiro CreateClient; padrao folgado.</summary>
            public Dictionary<string, string?> LimitesCompras { get; } = new Dictionary<string, string?>
            {
                { ConstantsValues.ChaveLimiteComprasPorOperadorMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorOperadorDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto, LimiteFolgado.ToString(CultureInfo.InvariantCulture) },
                { ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia, LimiteFolgado.ToString(CultureInfo.InvariantCulture) }
            };

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureAppConfiguration((contexto, configuracao) =>
                {
                    Dictionary<string, string?> valores = new Dictionary<string, string?>();

                    if (_limiteConsulta.HasValue)
                    {
                        valores[ChaveLimiteConsulta] = _limiteConsulta.Value.ToString(CultureInfo.InvariantCulture);
                    }

                    valores[ChaveLimiteEscrita] = LimiteFolgado.ToString(CultureInfo.InvariantCulture);

                    foreach (KeyValuePair<string, string?> limite in LimitesCompras)
                    {
                        valores[limite.Key] = limite.Value;
                    }

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPlataformaAluguelRepository>();
                    services.AddSingleton<IPlataformaAluguelRepository>(Plataforma);
                    services.RemoveAll<IPlataformaLocadoraRepository>();
                    services.AddSingleton<IPlataformaLocadoraRepository>(new FakePlataformaLocadoraRepository());
                });
            }

            private Funcionario CriarFuncionario(string nome, string cpf, CargoFuncionario cargo, int idEmpresa)
            {
                Funcionario funcionario = new Funcionario
                {
                    Nome = nome,
                    Cpf = cpf,
                    Matricula = "M-" + cpf,
                    Cargo = cargo,
                    Ativo = true,
                    SenhaHash = HashSenhaFuncionario,
                    IdEmpresa = idEmpresa
                };

                Repositorio.AdicionarFuncionario(funcionario);

                return funcionario;
            }
        }
    }
}
