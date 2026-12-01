using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP de /api/sinistros (P9-BE-02 e P9-BE-03) pelo pipeline real: 401 sem token, 403 para cliente, 400 do
    /// validador e da data futura, 201 com Location, 409 da vigencia, do veiculo e da transicao, 404, 502 da seguradora
    /// e a linha do tempo com o autor. O repositorio de sinistro, o de apolice, a seguradora, o relogio e o log sao fakes;
    /// nenhum PostgreSQL e acessado.
    /// </summary>
    public class SinistroHttpTests : IDisposable
    {
        private const string RotaSinistros = "/api/sinistros";
        private const string MediaProblema = "application/problem+json";
        private const string TipoJson = "application/json";
        private const string VersaoSessaoDeTeste = "versao-de-teste";
        private const string CampoDetalhe = "detail";
        private const string CampoErros = "errors";
        private const string CampoTipo = "tipo";
        private const string CampoValorPrejuizo = "valorPrejuizo";
        private const string CampoStatus = "status";
        private const string CampoIdSinistro = "idSinistro";
        private const string CampoPlaca = "placaVeiculo";
        private const string CampoNumeroApolice = "numeroApolice";
        private const string CampoSeguradora = "seguradora";
        private const string CampoProtocolo = "protocoloSeguradora";
        private const string CampoDataDaAlteracao = "dataAlteracaoStr";
        private const string CampoAutor = "autor";
        private const string CampoStatusNovo = "statusNovo";
        private const string StatusEmAnalise = "EM_ANALISE";
        private const string PlacaDoTeste = "ABC1D23";
        private const string PlacaDeOutroVeiculo = "XYZ9W88";
        private const string ChassiDoTeste = "9BWZZZ377VT004251";
        private const string RenavamDoTeste = "12345678901";
        private const string SeguradoraDoTeste = "Porto Seguro";
        private const string NumeroApoliceVigente = "AP-VIGENTE-1";
        private const string NumeroApoliceVencida = "AP-VENCIDA-1";
        private const string NumeroApoliceDeOutroVeiculo = "AP-OUTRO-1";
        private const string NomeFuncionarioDoToken = "Usuario de teste";
        private const string ObservacaoDaMudanca = "Vistoria marcada";
        private const string DescricaoDaOcorrencia = "Furto no estacionamento";
        private const int IdFuncionarioDoToken = 1;
        private const int IdEmpresaDoToken = 1;
        private const int IdSinistroInexistente = 999;
        private const int IdVeiculoInexistente = 999;
        private const int IdPrimeiroSinistro = 1;
        private const int StatusForaDoEnum = 99;
        private const int QuantidadeRegistrosDaLinhaDoTempo = 2;
        private const string CampoMarcaVeiculo = "marcaVeiculo";
        private const string CampoModeloVeiculo = "modeloVeiculo";
        private const string CampoNomeClienteLocacao = "nomeClienteLocacao";
        private const string MarcaDoVeiculoDoTeste = "Fiat";
        private const string ModeloDoVeiculoDoTeste = "Toro";
        private const string NomeClienteDaLocacao = "Maria Cliente";
        private const int IdLocacaoDoTeste = 7;

        private static readonly DateOnly Hoje = DateOnly.FromDateTime(SinistroWebFactory.AgoraFixa);
        private static readonly DateOnly InicioVigente = new DateOnly(2026, 1, 1);
        private static readonly DateOnly FimVigente = new DateOnly(2027, 1, 1);
        private static readonly DateOnly InicioVencida = new DateOnly(2024, 1, 1);
        private static readonly DateOnly FimVencida = new DateOnly(2025, 1, 1);

        private static readonly JsonSerializerOptions OpcoesJson = new JsonSerializerOptions
        {
            Converters = { new JsonStringEnumConverter() }
        };

        private readonly SinistroWebFactory _fabrica;
        private readonly HttpClient _cliente;

        public SinistroHttpTests()
        {
            _fabrica = new SinistroWebFactory();
            _fabrica.Sessao.Situacao = new SessaoSituacaoVO
            {
                Ativo = true,
                IdEmpresa = IdEmpresaDoToken,
                Cargo = CargoFuncionario.GESTOR_FROTA,
                EmpresaAtiva = true,
                EmpresaOperadora = false
            };
            _fabrica.Sinistros.AdicionarFuncionario(new Funcionario { IdFuncionario = IdFuncionarioDoToken, Nome = NomeFuncionarioDoToken });
            _cliente = _fabrica.CreateClient();
        }

        public void Dispose()
        {
            _cliente.Dispose();
            _fabrica.Dispose();
        }

        public static TheoryData<HttpMethod, string> RotasProtegidas()
        {
            return new TheoryData<HttpMethod, string>
            {
                { HttpMethod.Get, RotaSinistros },
                { HttpMethod.Get, RotaDoSinistro(IdPrimeiroSinistro) },
                { HttpMethod.Post, RotaSinistros },
                { HttpMethod.Patch, RotaStatusDo(IdPrimeiroSinistro) },
                { HttpMethod.Post, RotaSincronizacaoDo(IdPrimeiroSinistro) },
                { HttpMethod.Get, RotaHistoricoDo(IdPrimeiroSinistro) }
            };
        }

        [Theory]
        [MemberData(nameof(RotasProtegidas))]
        public async Task SemToken_Devolve401ProblemJson(HttpMethod metodo, string rota)
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(metodo, rota, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task TokenDeCliente_PostDevolve403ProblemJson()
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, GerarToken(PerfilUsuario.CLIENTE, null), AberturaValida(IdVeiculoInexistente)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task TokenDeCliente_PatchDevolve403ProblemJson()
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaStatusDo(IdSinistroInexistente), GerarToken(PerfilUsuario.CLIENTE, null), new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE }));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task CorpoSemTipo_Devolve400ComOCampoEmErrors()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.Tipo = null;

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroTipoInvalido, corpo.GetProperty(CampoErros).GetProperty(CampoTipo)[0].GetString());
        }

        [Theory]
        [InlineData(0d)]
        [InlineData(-1d)]
        public async Task ValorDoPrejuizoZeroOuNegativo_Devolve400ComOCampoEmErrors(double valor)
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.ValorPrejuizo = (decimal)valor;

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroPrejuizo, corpo.GetProperty(CampoErros).GetProperty(CampoValorPrejuizo)[0].GetString());
        }

        [Fact]
        public async Task DataOcorrenciaFutura_Devolve400ComAMensagemDoCampo()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.DataOcorrencia = Hoje.AddDays(1);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroDataFutura, corpo.GetProperty(CampoDetalhe).GetString());
            // Erro de regra nao e erro interno: o catch (ValidationException) do POST relanca sem log.
            Assert.Empty(_fabrica.Log.Entries);
        }

        [Fact]
        public async Task ApoliceVigente_Devolve201ComLocationEProtocolo()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Seguro seguro = SemearApolice(veiculo, NumeroApoliceVigente, InicioVigente, FimVigente);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.IdSeguro = seguro.IdSeguro;

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            int idSinistro = corpo.GetProperty(CampoIdSinistro).GetInt32();
            Assert.Equal(RotaDoSinistro(idSinistro), resposta.Headers.Location?.AbsolutePath);
            Assert.Equal(PlacaDoTeste, corpo.GetProperty(CampoPlaca).GetString());
            Assert.Equal(NumeroApoliceVigente, corpo.GetProperty(CampoNumeroApolice).GetString());
            Assert.Equal(SeguradoraDoTeste, corpo.GetProperty(CampoSeguradora).GetString());
            Assert.False(string.IsNullOrWhiteSpace(corpo.GetProperty(CampoProtocolo).GetString()));
        }

        [Fact]
        public async Task ApoliceVencidaNaData_Devolve409ComRP16NumeroEDatas()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Seguro seguro = SemearApolice(veiculo, NumeroApoliceVencida, InicioVencida, FimVencida);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.IdSeguro = seguro.IdSeguro;

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            string detalhe = corpo.GetProperty(CampoDetalhe).GetString() ?? string.Empty;
            Assert.Contains("RP-16", detalhe);
            Assert.Equal(
                string.Format(ConstantsMessage.ErroSinistroApoliceForaDaVigencia, NumeroApoliceVencida, StaticMethods.FormateDateToPTBR(InicioVencida), StaticMethods.FormateDateToPTBR(FimVencida)),
                detalhe);
        }

        [Fact]
        public async Task ApoliceDeOutroVeiculo_Devolve409()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Veiculo alheio = SemearVeiculo(PlacaDeOutroVeiculo);
            Seguro seguro = SemearApolice(alheio, NumeroApoliceDeOutroVeiculo, InicioVigente, FimVigente);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.IdSeguro = seguro.IdSeguro;

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), vo));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroApoliceOutroVeiculo, corpo.GetProperty(CampoDetalhe).GetString());
        }

        [Fact]
        public async Task VeiculoInexistente_Devolve404()
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, TokenDeFuncionario(), AberturaValida(IdVeiculoInexistente)));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroVeiculoNaoEncontrado, corpo.GetProperty(CampoDetalhe).GetString());
        }

        [Fact]
        public async Task GetPorIdInexistente_Devolve404ProblemJson()
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Get, RotaDoSinistro(IdSinistroInexistente), TokenDeFuncionario()));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroNaoEncontrado, corpo.GetProperty(CampoDetalhe).GetString());
        }

        /// <summary>
        /// Detalhe (tela 07): traz a marca, o modelo do veiculo e o nome do cliente da locacao ligada ao sinistro.
        /// </summary>
        [Fact]
        public async Task GetPorId_TrazMarcaModeloENomeDoClienteDaLocacao()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            _fabrica.Sinistros.AdicionarLocacao(new Locacao
            {
                IdLocacao = IdLocacaoDoTeste,
                IdVeiculo = veiculo.IdVeiculo,
                Status = StatusLocacao.EM_ANDAMENTO,
                DataRetirada = SinistroWebFactory.AgoraFixa.AddDays(-5),
                Cliente = new Cliente { Nome = NomeClienteDaLocacao }
            });
            Sinistro sinistro = SemearSinistro(veiculo.IdVeiculo, IdLocacaoDoTeste);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Get, RotaDoSinistro(sinistro.IdSinistro), TokenDeFuncionario()));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(MarcaDoVeiculoDoTeste, corpo.GetProperty(CampoMarcaVeiculo).GetString());
            Assert.Equal(ModeloDoVeiculoDoTeste, corpo.GetProperty(CampoModeloVeiculo).GetString());
            Assert.Equal(NomeClienteDaLocacao, corpo.GetProperty(CampoNomeClienteLocacao).GetString());
        }

        /// <summary>Detalhe de sinistro sem locacao: o nome do cliente sai nulo (a marca e o modelo continuam).</summary>
        [Fact]
        public async Task GetPorId_SemLocacao_NomeClienteLocacaoNulo()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Sinistro sinistro = SemearSinistro(veiculo.IdVeiculo, null);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Get, RotaDoSinistro(sinistro.IdSinistro), TokenDeFuncionario()));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(MarcaDoVeiculoDoTeste, corpo.GetProperty(CampoMarcaVeiculo).GetString());
            Assert.Equal(ModeloDoVeiculoDoTeste, corpo.GetProperty(CampoModeloVeiculo).GetString());
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(CampoNomeClienteLocacao).ValueKind);
        }

        /// <summary>
        /// Lista (tela 13): traz a marca e o modelo do veiculo, e o nome do cliente sai nulo. A consulta da listagem nao traz a
        /// locacao (SinistroRepository.ConsultaSinistros). O fake de sinistro anexa a locacao a qualquer sinistro com id, por isso
        /// o caso e semeado sem locacao: a garantia real vem da consulta, que o fake nao reproduz.
        /// </summary>
        [Fact]
        public async Task Lista_TrazMarcaEModeloENomeDoClienteSempreNulo()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            SemearSinistro(veiculo.IdVeiculo, null);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Get, RotaSinistros, TokenDeFuncionario()));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            JsonElement item = corpo.GetProperty("itens")[0];
            Assert.Equal(MarcaDoVeiculoDoTeste, item.GetProperty(CampoMarcaVeiculo).GetString());
            Assert.Equal(ModeloDoVeiculoDoTeste, item.GetProperty(CampoModeloVeiculo).GetString());
            Assert.Equal(JsonValueKind.Null, item.GetProperty(CampoNomeClienteLocacao).ValueKind);
        }

        [Fact]
        public async Task PatchDeAbertoParaEmAnalise_Devolve200ELinhaDoTempoComDoisRegistros()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            string token = TokenDeFuncionario();
            int idSinistro = await AbrirSinistroAsync(AberturaValida(veiculo.IdVeiculo), token);

            using HttpResponseMessage mudanca = await _cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaStatusDo(idSinistro), token, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE, Observacao = ObservacaoDaMudanca }));

            Assert.Equal(HttpStatusCode.OK, mudanca.StatusCode);
            JsonElement sinistro = await LerJsonAsync(mudanca);
            Assert.Equal(StatusEmAnalise, sinistro.GetProperty(CampoStatus).GetString());

            using HttpResponseMessage historico = await _cliente.SendAsync(Requisicao(HttpMethod.Get, RotaHistoricoDo(idSinistro), token));

            Assert.Equal(HttpStatusCode.OK, historico.StatusCode);
            JsonElement linha = await LerJsonAsync(historico);
            Assert.Equal(QuantidadeRegistrosDaLinhaDoTempo, linha.GetArrayLength());
            Assert.Equal(NomeFuncionarioDoToken, linha[0].GetProperty(CampoAutor).GetString());
            Assert.Equal(NomeFuncionarioDoToken, linha[1].GetProperty(CampoAutor).GetString());
            Assert.Equal(StatusEmAnalise, linha[1].GetProperty(CampoStatusNovo).GetString());
            Assert.False(string.IsNullOrWhiteSpace(linha[0].GetProperty(CampoDataDaAlteracao).GetString()));
            Assert.False(string.IsNullOrWhiteSpace(linha[1].GetProperty(CampoDataDaAlteracao).GetString()));
        }

        [Fact]
        public async Task PatchComTransicaoProibida_Devolve409ComOsCaminhos()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            string token = TokenDeFuncionario();
            int idSinistro = await AbrirSinistroAsync(AberturaValida(veiculo.IdVeiculo), token);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaStatusDo(idSinistro), token, new AlteracaoStatusSinistroVO { Status = StatusSinistro.APROVADO }));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(
                string.Format(ConstantsMessage.ErroSinistroTransicaoInvalida, StatusSinistro.ABERTO, StatusSinistro.APROVADO),
                corpo.GetProperty(CampoDetalhe).GetString());
        }

        [Fact]
        public async Task PatchComStatusForaDoEnum_Devolve400ComOCampoEmErrors()
        {
            string token = TokenDeFuncionario();

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaStatusDo(IdSinistroInexistente), token, new { status = StatusForaDoEnum }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroStatusInvalido, corpo.GetProperty(CampoErros).GetProperty(CampoStatus)[0].GetString());
        }

        [Fact]
        public async Task SincronizarComSeguradoraFora_Devolve502ProblemJson()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Seguro seguro = SemearApolice(veiculo, NumeroApoliceVigente, InicioVigente, FimVigente);
            SinistroVO vo = AberturaValida(veiculo.IdVeiculo);
            vo.IdSeguro = seguro.IdSeguro;
            string token = TokenDeFuncionario();
            _fabrica.Seguradora.FalharAbertura = true;
            int idSinistro = await AbrirSinistroAsync(vo, token);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSincronizacaoDo(idSinistro), token));

            Assert.Equal(HttpStatusCode.BadGateway, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.TituloErroIntegracao, corpo.GetProperty("title").GetString());
        }

        [Fact]
        public async Task SincronizarSemApolice_Devolve409()
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            string token = TokenDeFuncionario();
            int idSinistro = await AbrirSinistroAsync(AberturaValida(veiculo.IdVeiculo), token);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSincronizacaoDo(idSinistro), token));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroSinistroSemApolice, corpo.GetProperty(CampoDetalhe).GetString());
        }

        // --- Z7 (30/11/2026): matriz de cargos nas seis rotas de sinistro. Sem cargo da politica: 403 em ProblemDetails. ---

        private const string RotaListarSinistros = "LISTAR";
        private const string RotaDetalheSinistro = "DETALHE";
        private const string RotaAbrirSinistro = "ABRIR";
        private const string RotaMudarStatusSinistro = "STATUS";
        private const string RotaSincronizarSinistro = "SINCRONIZAR";
        private const string RotaHistoricoSinistro = "HISTORICO";

        private static readonly CargoFuncionario[] TodosOsCargosDoSinistro =
        {
            CargoFuncionario.ATENDENTE,
            CargoFuncionario.VENDEDOR,
            CargoFuncionario.GESTOR_FROTA,
            CargoFuncionario.FINANCEIRO,
            CargoFuncionario.ADMINISTRATIVO,
            CargoFuncionario.ADMINISTRADOR
        };

        private static readonly CargoFuncionario[] CargosComAcessoAoSinistro =
        {
            CargoFuncionario.ADMINISTRATIVO,
            CargoFuncionario.GESTOR_FROTA,
            CargoFuncionario.ADMINISTRADOR
        };

        private static readonly string[] TodasAsRotasDoSinistro =
        {
            RotaListarSinistros,
            RotaDetalheSinistro,
            RotaAbrirSinistro,
            RotaMudarStatusSinistro,
            RotaSincronizarSinistro,
            RotaHistoricoSinistro
        };

        public static IEnumerable<object[]> RotasDoSinistro()
        {
            foreach (string rota in TodasAsRotasDoSinistro)
            {
                yield return new object[] { rota };
            }
        }

        public static IEnumerable<object[]> CombinacoesCargoERotaDoSinistro()
        {
            foreach (CargoFuncionario cargo in TodosOsCargosDoSinistro)
            {
                foreach (string rota in TodasAsRotasDoSinistro)
                {
                    yield return new object[] { cargo, rota };
                }
            }
        }

        /// <summary>Cliente (token de cliente) nas seis rotas: 403 em ProblemDetails, sem chegar a acao.</summary>
        [Theory]
        [MemberData(nameof(RotasDoSinistro))]
        public async Task TokenDeCliente_TodasAsRotas_Devolve403ProblemJson(string rota)
        {
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Sinistro sinistro = SemearSinistro(veiculo.IdVeiculo, null);

            using HttpResponseMessage resposta = await _cliente.SendAsync(MontarRequisicaoDoSinistro(rota, veiculo.IdVeiculo, sinistro.IdSinistro, GerarToken(PerfilUsuario.CLIENTE, null)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        /// <summary>
        /// Matriz dos seis cargos nas seis rotas: ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR seguem (200, 201 ou 409 da sincronizacao sem
        /// apolice); ATENDENTE, VENDEDOR e FINANCEIRO recebem 403 em ProblemDetails.
        /// </summary>
        [Theory]
        [MemberData(nameof(CombinacoesCargoERotaDoSinistro))]
        public async Task CargoPorRota_DevolveOStatusDaMatriz(CargoFuncionario cargo, string rota)
        {
            DefinirCargo(cargo);
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);
            Sinistro sinistro = SemearSinistro(veiculo.IdVeiculo, null);

            using HttpResponseMessage resposta = await _cliente.SendAsync(MontarRequisicaoDoSinistro(rota, veiculo.IdVeiculo, sinistro.IdSinistro, GerarToken(PerfilUsuario.FUNCIONARIO, cargo)));

            Assert.Equal(EsperadoNaMatrizDoSinistro(cargo, rota), resposta.StatusCode);

            if (!CargosComAcessoAoSinistro.Contains(cargo))
            {
                Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
                JsonElement corpo = await LerJsonAsync(resposta);
                Assert.Equal(ConstantsMessage.ErroAcessoNegado, corpo.GetProperty(CampoDetalhe).GetString());
            }
        }

        /// <summary>
        /// Cargo vem do banco, nao do token (decisao de 30/11/2026): token de GESTOR_FROTA com a sessao do banco de ATENDENTE
        /// nao abre sinistro (403 em ProblemDetails).
        /// </summary>
        [Fact]
        public async Task TokenDeGestorComSessaoDeAtendente_AbrirSinistroDevolve403()
        {
            DefinirCargo(CargoFuncionario.ATENDENTE);
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.GESTOR_FROTA), AberturaValida(veiculo.IdVeiculo)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        /// <summary>
        /// Inverso (30/11/2026): token de ATENDENTE com a sessao do banco de GESTOR_FROTA abre o sinistro (201). Quem decide e a
        /// sessao do banco, nao o cargo que vem no token.
        /// </summary>
        [Fact]
        public async Task TokenDeAtendenteComSessaoDeGestor_AbrirSinistroDevolve201()
        {
            DefinirCargo(CargoFuncionario.GESTOR_FROTA);
            Veiculo veiculo = SemearVeiculo(PlacaDoTeste);

            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.ATENDENTE), AberturaValida(veiculo.IdVeiculo)));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        }

        /// <summary>Troca a situacao que a conferencia de sessao devolve: cargo do funcionario na locadora do token.</summary>
        private void DefinirCargo(CargoFuncionario cargo)
        {
            _fabrica.Sessao.Situacao = new SessaoSituacaoVO
            {
                Ativo = true,
                IdEmpresa = IdEmpresaDoToken,
                Cargo = cargo,
                EmpresaAtiva = true,
                EmpresaOperadora = false
            };
        }

        private static HttpStatusCode EsperadoNaMatrizDoSinistro(CargoFuncionario cargo, string rota)
        {
            if (!CargosComAcessoAoSinistro.Contains(cargo))
            {
                return HttpStatusCode.Forbidden;
            }

            if (rota == RotaAbrirSinistro)
            {
                return HttpStatusCode.Created;
            }

            if (rota == RotaSincronizarSinistro)
            {
                return HttpStatusCode.Conflict;
            }

            return HttpStatusCode.OK;
        }

        private static HttpRequestMessage MontarRequisicaoDoSinistro(string rota, int idVeiculo, int idSinistro, string token)
        {
            if (rota == RotaListarSinistros)
            {
                return Requisicao(HttpMethod.Get, RotaSinistros, token);
            }

            if (rota == RotaDetalheSinistro)
            {
                return Requisicao(HttpMethod.Get, RotaDoSinistro(idSinistro), token);
            }

            if (rota == RotaAbrirSinistro)
            {
                return Requisicao(HttpMethod.Post, RotaSinistros, token, AberturaValida(idVeiculo));
            }

            if (rota == RotaMudarStatusSinistro)
            {
                return Requisicao(HttpMethod.Patch, RotaStatusDo(idSinistro), token, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE });
            }

            if (rota == RotaSincronizarSinistro)
            {
                return Requisicao(HttpMethod.Post, RotaSincronizacaoDo(idSinistro), token);
            }

            return Requisicao(HttpMethod.Get, RotaHistoricoDo(idSinistro), token);
        }

        /// <summary>Abre um sinistro pela API, confere o 201 e devolve o id.</summary>
        private async Task<int> AbrirSinistroAsync(SinistroVO vo, string token)
        {
            using HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(HttpMethod.Post, RotaSinistros, token, vo));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);

            return corpo.GetProperty(CampoIdSinistro).GetInt32();
        }

        /// <summary>Semeia um sinistro aberto no repositorio de mentira (sem passar pela API), ligado ao veiculo e a locacao informada.</summary>
        private Sinistro SemearSinistro(int idVeiculo, int? idLocacao)
        {
            Sinistro sinistro = new Sinistro
            {
                IdVeiculo = idVeiculo,
                IdLocacao = idLocacao,
                DataOcorrencia = Hoje,
                Tipo = TipoSinistro.FURTO,
                Descricao = DescricaoDaOcorrencia,
                ValorPrejuizo = 1500m,
                Status = StatusSinistro.ABERTO
            };

            return _fabrica.Sinistros.Adicionar(sinistro);
        }

        private Veiculo SemearVeiculo(string placa)
        {
            Veiculo veiculo = new Veiculo
            {
                IdCategoria = _fabrica.CategoriaSuv.IdCategoria,
                Categoria = _fabrica.CategoriaSuv,
                Placa = placa,
                Chassi = ChassiDoTeste,
                Renavam = RenavamDoTeste,
                Marca = "Fiat",
                Modelo = "Toro",
                AnoFabricacao = 2022,
                AnoModelo = 2023,
                ValorDiaria = 150m,
                Status = StatusVeiculo.DISPONIVEL
            };
            _fabrica.Veiculos.Adicionar(veiculo);
            _fabrica.Sinistros.AdicionarVeiculo(veiculo);

            return veiculo;
        }

        /// <summary>Semeia a apolice no repositorio de apolices e no de sinistros (o que o sinistro enxerga pelo Include).</summary>
        private Seguro SemearApolice(Veiculo veiculo, string numeroApolice, DateOnly inicio, DateOnly fim)
        {
            Seguro seguro = new Seguro
            {
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                Seguradora = SeguradoraDoTeste,
                NumeroApolice = numeroApolice,
                DataInicio = inicio,
                DataFim = fim,
                ValorPremio = 900m
            };
            _fabrica.Seguros.Adicionar(seguro);
            _fabrica.Sinistros.AdicionarSeguro(seguro);

            return seguro;
        }

        private static SinistroVO AberturaValida(int idVeiculo)
        {
            return new SinistroVO
            {
                IdVeiculo = idVeiculo,
                DataOcorrencia = Hoje,
                Tipo = TipoSinistro.FURTO,
                Descricao = DescricaoDaOcorrencia,
                ValorPrejuizo = 1500m
            };
        }

        private string GerarToken(PerfilUsuario perfil, CargoFuncionario? cargo)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = VeiculoWebFactory.Emissor,
                Audiencia = VeiculoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = _fabrica.ChaveJwt
            };

            TokenService tokens = new TokenService(opcoes, new FakeLogService());

            return tokens.GerarToken(perfil, IdFuncionarioDoToken, NomeFuncionarioDoToken, cargo, VersaoSessaoDeTeste, false, IdEmpresaDoToken).Token;
        }

        private string TokenDeFuncionario()
        {
            return GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.GESTOR_FROTA);
        }

        private static string RotaDoSinistro(int id)
        {
            return $"{RotaSinistros}/{id}";
        }

        private static string RotaStatusDo(int id)
        {
            return $"{RotaDoSinistro(id)}/status";
        }

        private static string RotaSincronizacaoDo(int id)
        {
            return $"{RotaDoSinistro(id)}/sincronizacao";
        }

        private static string RotaHistoricoDo(int id)
        {
            return $"{RotaDoSinistro(id)}/historico";
        }

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string rota, string? token, object? corpo = null)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, rota);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            if (corpo != null)
            {
                requisicao.Content = new StringContent(JsonSerializer.Serialize(corpo, OpcoesJson), Encoding.UTF8, TipoJson);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }

    /// <summary>
    /// Servidor de teste do sinistro: reaproveita o VeiculoWebFactory (configuracao em memoria, chave JWT, veiculos e
    /// categoria) e troca por fakes o repositorio de sinistro, o de apolice, a seguradora, o relogio (data fixa) e o log.
    /// </summary>
    public class SinistroWebFactory : VeiculoWebFactory
    {
        /// <summary>Instante fixo do servidor de teste: 29/11/2026 10:00.</summary>
        public static readonly DateTime AgoraFixa = new DateTime(2026, 11, 29, 10, 0, 0);

        public SinistroWebFactory()
        {
            Sinistros = new FakeSinistroRepository();
            Seguros = new FakeSeguroRepository();
            Seguradora = new FakeSeguradoraGateway();
            Log = new FakeLogService();
        }

        /// <summary>Repositorio de sinistros em memoria; os testes semeiam veiculos, apolices e funcionarios por aqui.</summary>
        public FakeSinistroRepository Sinistros { get; }

        /// <summary>Repositorio de apolices em memoria.</summary>
        public FakeSeguroRepository Seguros { get; }

        /// <summary>Seguradora em memoria: FalharAbertura simula a seguradora fora do ar.</summary>
        public FakeSeguradoraGateway Seguradora { get; }

        /// <summary>Log em memoria, para o servidor de teste nao gravar em banco.</summary>
        public FakeLogService Log { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<ISinistroRepository>();
                services.AddSingleton<ISinistroRepository>(Sinistros);
                services.RemoveAll<ISeguroRepository>();
                services.AddSingleton<ISeguroRepository>(Seguros);
                services.RemoveAll<ISeguradoraGateway>();
                services.AddSingleton<ISeguradoraGateway>(Seguradora);
                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(new FakeRelogio(AgoraFixa));
                services.RemoveAll<ILogService>();
                services.AddSingleton<ILogService>(Log);
            });
        }
    }
}
