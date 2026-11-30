using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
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
    /// Testes HTTP da venda de seminovo (M1, 30/11/2026) com o servidor em memoria e o repositorio de venda trocado pelo
    /// FakeVendaRepository. Cobre 401 sem token; 403 para token de cliente, para cargo sem permissao e para cargo rebaixado
    /// no banco; a matriz dos seis cargos nas cinco rotas; 201 e 200 de VENDEDOR e ADMINISTRADOR; leitura de FINANCEIRO; 409 do
    /// RP-11; e 400 de corpo invalido com o campo em errors. Nada e gravado nos 403, e o cargo sem permissao recebe 403 mesmo
    /// com corpo invalido (a recusa sai antes do validador), sem chamar o repositorio. Com token da locadora B, a proposta e a
    /// venda da A devolvem 404: o teste so prova que a aplicacao responde 404 quando o repositorio fake nao acha, com a locadora
    /// B fixada a mao no fake; que a locadora do token chega ao filtro da consulta e provado em VendaConsultasSqlTests. Nenhum
    /// PostgreSQL e acessado.
    /// </summary>
    public class VendaHttpTests : IDisposable
    {
        private const string RotaVendas = "/api/vendas";
        private const string MediaProblema = "application/problem+json";
        private const string VersaoSessaoDeTeste = "versao-de-teste";
        private const string TipoJson = "application/json";
        private const int IdEmpresaDoTeste = 1;
        private const int IdEmpresaOutraLocadora = 2;
        private const int IdFuncionarioDoTeste = 1;
        private const int IdClienteDoTeste = 7;
        private const int IdVeiculoDisponivel = 1;
        private const int IdVeiculoVendido = 2;
        private const int IdPropostaEnviada = 1;
        private const int IdPropostaAceita = 2;
        private const int IdVendaSemeada = 1;
        private const string CorpoEfetivar = "{\"idPropostaCompra\":1,\"formaPagamento\":\"A_VISTA\"}";
        private const string CorpoDocumentacao = "{\"statusDocumentacao\":\"EM_TRANSFERENCIA\"}";
        private const string RotaListar = "LISTAR";
        private const string RotaResumo = "RESUMO";
        private const string RotaDetalhe = "DETALHE";
        private const string RotaEfetivar = "EFETIVAR";
        private const string RotaDocumentar = "DOCUMENTAR";
        private static readonly DateTime MomentoFixo = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly CargoFuncionario[] TodosOsCargos =
        {
            CargoFuncionario.ATENDENTE,
            CargoFuncionario.VENDEDOR,
            CargoFuncionario.GESTOR_FROTA,
            CargoFuncionario.FINANCEIRO,
            CargoFuncionario.ADMINISTRATIVO,
            CargoFuncionario.ADMINISTRADOR
        };
        private static readonly CargoFuncionario[] CargosQueOperam = { CargoFuncionario.VENDEDOR, CargoFuncionario.ADMINISTRADOR };
        private static readonly CargoFuncionario[] CargosQueLeem = { CargoFuncionario.VENDEDOR, CargoFuncionario.ADMINISTRADOR, CargoFuncionario.FINANCEIRO };

        private readonly VendaWebFactory _fabrica;
        private readonly HttpClient _cliente;

        public VendaHttpTests()
        {
            _fabrica = new VendaWebFactory();
            _fabrica.Vendas.IdEmpresaDoContexto = IdEmpresaDoTeste;
            SemearCenario();
            DefinirCargo(CargoFuncionario.VENDEDOR);
            _cliente = _fabrica.CreateClient();
        }

        public void Dispose()
        {
            _cliente.Dispose();
            _fabrica.Dispose();
        }

        /// <summary>Matriz dos cargos nas cinco rotas, com o status esperado: 403 quando o cargo nao tem a politica da rota.</summary>
        public static IEnumerable<object[]> CombinacoesSemPermissao()
        {
            foreach (CargoFuncionario cargo in TodosOsCargos)
            {
                foreach (string rota in new[] { RotaListar, RotaResumo, RotaDetalhe })
                {
                    if (!CargosQueLeem.Contains(cargo))
                    {
                        yield return new object[] { cargo, rota };
                    }
                }

                foreach (string rota in new[] { RotaEfetivar, RotaDocumentar })
                {
                    if (!CargosQueOperam.Contains(cargo))
                    {
                        yield return new object[] { cargo, rota };
                    }
                }
            }
        }

        /// <summary>Matriz dos cargos nas cinco rotas, para os cargos que tem a politica da rota.</summary>
        public static IEnumerable<object[]> CombinacoesComPermissao()
        {
            foreach (CargoFuncionario cargo in TodosOsCargos)
            {
                foreach (string rota in new[] { RotaListar, RotaResumo, RotaDetalhe })
                {
                    if (CargosQueLeem.Contains(cargo))
                    {
                        yield return new object[] { cargo, rota, EsperadoDaRota(rota) };
                    }
                }

                foreach (string rota in new[] { RotaEfetivar, RotaDocumentar })
                {
                    if (CargosQueOperam.Contains(cargo))
                    {
                        yield return new object[] { cargo, rota, EsperadoDaRota(rota) };
                    }
                }
            }
        }

        [Theory]
        [InlineData(RotaListar)]
        [InlineData(RotaResumo)]
        [InlineData(RotaDetalhe)]
        [InlineData(RotaEfetivar)]
        [InlineData(RotaDocumentar)]
        public async Task SemToken_Devolve401ProblemJson(string rota)
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(rota, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroNaoAutenticado, corpo.GetProperty("detail").GetString());
            AfirmarNadaGravado();
        }

        [Theory]
        [InlineData(RotaListar)]
        [InlineData(RotaResumo)]
        [InlineData(RotaDetalhe)]
        [InlineData(RotaEfetivar)]
        [InlineData(RotaDocumentar)]
        public async Task TokenDeCliente_Devolve403ProblemJson(string rota)
        {
            string tokenCliente = GerarToken(PerfilUsuario.CLIENTE, null);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(rota, tokenCliente));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.TituloAcessoNegado, corpo.GetProperty("title").GetString());
            Assert.Equal(ConstantsMessage.ErroAcessoNegado, corpo.GetProperty("detail").GetString());
        }

        /// <summary>Cargo sem a politica da rota: 403 em ProblemDetails, e nada e gravado.</summary>
        [Theory]
        [MemberData(nameof(CombinacoesSemPermissao))]
        public async Task CargoSemPermissao_Devolve403ProblemJsonENaoGrava(CargoFuncionario cargo, string rota)
        {
            DefinirCargo(cargo);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(rota, GerarToken(PerfilUsuario.FUNCIONARIO, cargo)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.TituloAcessoNegado, corpo.GetProperty("title").GetString());
            Assert.Equal(ConstantsMessage.ErroAcessoNegado, corpo.GetProperty("detail").GetString());
            Assert.Equal(0, _fabrica.Vendas.ChamadasAoRepositorio);
            AfirmarNadaGravado();
        }

        /// <summary>Cargo com a politica da rota: 200 na leitura, 201 na efetivacao e 200 no estagio, como a matriz manda.</summary>
        [Theory]
        [MemberData(nameof(CombinacoesComPermissao))]
        public async Task CargoComPermissao_DevolveOSucessoDaRota(CargoFuncionario cargo, string rota, HttpStatusCode esperado)
        {
            DefinirCargo(cargo);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(rota, GerarToken(PerfilUsuario.FUNCIONARIO, cargo)));

            Assert.Equal(esperado, resposta.StatusCode);
        }

        /// <summary>VENDEDOR e ADMINISTRADOR efetivam (201 com Location) e avancam o estagio (200).</summary>
        [Theory]
        [InlineData(CargoFuncionario.VENDEDOR)]
        [InlineData(CargoFuncionario.ADMINISTRADOR)]
        public async Task VendedorEAdministrador_Efetivam201EAvancamAoDocumentacao200(CargoFuncionario cargo)
        {
            DefinirCargo(cargo);
            string token = GerarToken(PerfilUsuario.FUNCIONARIO, cargo);

            HttpResponseMessage criada = await _cliente.SendAsync(Requisicao(RotaEfetivar, token));

            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
            Assert.Equal($"{RotaVendas}/2", criada.Headers.Location?.AbsolutePath);
            JsonElement corpoCriada = await LerJsonAsync(criada);
            Assert.Equal("PENDENTE", corpoCriada.GetProperty("statusDocumentacao").GetString());
            int idNova = corpoCriada.GetProperty("idVenda").GetInt32();

            HttpRequestMessage patch = new HttpRequestMessage(HttpMethod.Patch, $"{RotaVendas}/{idNova}/documentacao");
            patch.Content = new StringContent(CorpoDocumentacao, Encoding.UTF8, TipoJson);
            patch.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);

            HttpResponseMessage alterada = await _cliente.SendAsync(patch);

            Assert.Equal(HttpStatusCode.OK, alterada.StatusCode);
            JsonElement corpoAlterada = await LerJsonAsync(alterada);
            Assert.Equal("EM_TRANSFERENCIA", corpoAlterada.GetProperty("statusDocumentacao").GetString());
        }

        /// <summary>FINANCEIRO le a lista (200) e nao efetiva nem muda o estagio (403, sem gravar).</summary>
        [Fact]
        public async Task Financeiro_Le200EOperaCom403()
        {
            DefinirCargo(CargoFuncionario.FINANCEIRO);
            string token = GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.FINANCEIRO);

            HttpResponseMessage lista = await _cliente.SendAsync(Requisicao(RotaListar, token));
            HttpResponseMessage efetiva = await _cliente.SendAsync(Requisicao(RotaEfetivar, token));
            HttpResponseMessage documenta = await _cliente.SendAsync(Requisicao(RotaDocumentar, token));

            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, efetiva.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, documenta.StatusCode);
            AfirmarNadaGravado();
        }

        /// <summary>
        /// Token diz VENDEDOR, mas o cargo do banco (sessao) e ATENDENTE: a politica usa o cargo do banco, entao 403 e nada e gravado.
        /// </summary>
        [Fact]
        public async Task CargoRebaixadoNoBanco_ComTokenAntigo_Devolve403()
        {
            DefinirCargo(CargoFuncionario.ATENDENTE);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(RotaEfetivar, GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.VENDEDOR)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Equal(0, _fabrica.Vendas.ChamadasAoRepositorio);
            AfirmarNadaGravado();
        }

        /// <summary>Cargos sem a politica de operacao (efetivar e mudar o estagio): a recusa de cargo vem antes do validador do corpo.</summary>
        public static IEnumerable<object[]> CargosSemOperacao()
        {
            foreach (CargoFuncionario cargo in TodosOsCargos)
            {
                if (!CargosQueOperam.Contains(cargo))
                {
                    yield return new object[] { cargo };
                }
            }
        }

        /// <summary>
        /// Corpo que falharia na validacao (sem a forma de pagamento) enviado por cargo sem permissao: 403 e nao 400, e o
        /// repositorio nao e chamado. Quem pode operar recebe 400 pelo mesmo corpo (CorpoSemFormaPagamento_Devolve400ComOCampoEmErrors).
        /// </summary>
        [Theory]
        [MemberData(nameof(CargosSemOperacao))]
        public async Task CargoSemPermissaoComCorpoInvalidoNoPost_Devolve403SemValidar(CargoFuncionario cargo)
        {
            DefinirCargo(cargo);
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, RotaVendas);
            requisicao.Content = new StringContent("{\"idPropostaCompra\":1}", Encoding.UTF8, TipoJson);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, GerarToken(PerfilUsuario.FUNCIONARIO, cargo));

            HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            await AfirmarRecusaDeAcessoSemGravar(resposta);
        }

        /// <summary>Corpo sem o estagio (vazio, falharia na validacao) por cargo sem permissao: 403 e nao 400, e o repositorio nao e chamado.</summary>
        [Theory]
        [MemberData(nameof(CargosSemOperacao))]
        public async Task CargoSemPermissaoComCorpoInvalidoNoPatch_Devolve403SemValidar(CargoFuncionario cargo)
        {
            DefinirCargo(cargo);
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Patch, $"{RotaVendas}/{IdVendaSemeada}/documentacao");
            requisicao.Content = new StringContent("{}", Encoding.UTF8, TipoJson);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, GerarToken(PerfilUsuario.FUNCIONARIO, cargo));

            HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            await AfirmarRecusaDeAcessoSemGravar(resposta);
        }

        /// <summary>Prova de que o corpo do PATCH e invalido de verdade: com cargo que opera, o mesmo corpo devolve 400 com o campo em errors.</summary>
        [Fact]
        public async Task CorpoVazioNoPatch_ComCargoQueOpera_Devolve400ComOCampoEmErrors()
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Patch, $"{RotaVendas}/{IdVendaSemeada}/documentacao");
            requisicao.Content = new StringContent("{}", Encoding.UTF8, TipoJson);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, TokenDeFuncionario());

            HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroVendaDocumentacaoInvalida, corpo.GetProperty("errors").GetProperty("statusDocumentacao")[0].GetString());
            AfirmarNadaGravado();
        }

        /// <summary>
        /// Token da locadora B (VENDEDOR la) contra a proposta e a venda da locadora A: 404 nos tres pontos, em ProblemDetails, e
        /// nada e gravado. A locadora B e fixada a mao no fake (IdEmpresaDoContexto = 2). O teste prova que a aplicacao devolve 404
        /// quando o repositorio nao acha a proposta ou a venda. Nao prova que a locadora do token chega ao filtro da consulta: isso
        /// e provado em VendaConsultasSqlTests (parametro da locadora no SQL).
        /// </summary>
        [Fact]
        public async Task LocadoraB_NaoEnxergaPropostaNemVendaDaA_Devolve404NosTresPontos()
        {
            DefinirCargo(CargoFuncionario.VENDEDOR, IdEmpresaOutraLocadora);
            _fabrica.Vendas.IdEmpresaDoContexto = IdEmpresaOutraLocadora;
            string tokenB = GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.VENDEDOR, IdEmpresaOutraLocadora);

            HttpResponseMessage efetivada = await _cliente.SendAsync(Requisicao(RotaEfetivar, tokenB));
            HttpResponseMessage lida = await _cliente.SendAsync(Requisicao(RotaDetalhe, tokenB));
            HttpResponseMessage alterada = await _cliente.SendAsync(Requisicao(RotaDocumentar, tokenB));

            Assert.Equal(HttpStatusCode.NotFound, efetivada.StatusCode);
            Assert.Equal(MediaProblema, efetivada.Content.Headers.ContentType?.MediaType);
            Assert.Equal(ConstantsMessage.ErroPropostaNaoEncontrada, (await LerJsonAsync(efetivada)).GetProperty("detail").GetString());
            Assert.Equal(HttpStatusCode.NotFound, lida.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, (await LerJsonAsync(lida)).GetProperty("detail").GetString());
            Assert.Equal(HttpStatusCode.NotFound, alterada.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, (await LerJsonAsync(alterada)).GetProperty("detail").GetString());
            AfirmarNadaGravado();
        }

        /// <summary>403 de cargo sem permissao: ProblemDetails com a recusa, nenhuma chamada ao repositorio e nada gravado.</summary>
        private async Task AfirmarRecusaDeAcessoSemGravar(HttpResponseMessage resposta)
        {
            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroAcessoNegado, corpo.GetProperty("detail").GetString());
            Assert.Equal(0, _fabrica.Vendas.ChamadasAoRepositorio);
            AfirmarNadaGravado();
        }

        /// <summary>Veiculo com locacao em andamento: 409 em ProblemDetails, citando a RP-11 (RF-28), e nada e gravado.</summary>
        [Fact]
        public async Task Efetivar_ComVeiculoLocado_Devolve409CitandoRP11ComProblemJson()
        {
            _fabrica.Vendas.Locacoes.Add(new Locacao { IdLocacao = 1, IdVeiculo = IdVeiculoDisponivel, Status = StatusLocacao.EM_ANDAMENTO });

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(RotaEfetivar, TokenDeFuncionario()));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoLocado, corpo.GetProperty("detail").GetString());
            Assert.Contains("RP-11", corpo.GetProperty("detail").GetString());
            Assert.Equal(StatusPropostaCompra.ENVIADA, _fabrica.Vendas.Propostas.Single(x => x.IdPropostaCompra == IdPropostaEnviada).Status);
        }

        /// <summary>Corpo sem a forma de pagamento: 400 em ProblemDetails, com o campo em errors.</summary>
        [Fact]
        public async Task CorpoSemFormaPagamento_Devolve400ComOCampoEmErrors()
        {
            HttpRequestMessage requisicao = Requisicao(RotaEfetivar, TokenDeFuncionario());
            requisicao.Content = new StringContent("{\"idPropostaCompra\":1}", Encoding.UTF8, TipoJson);

            HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroVendaFormaPagamentoInvalida, corpo.GetProperty("errors").GetProperty("formaPagamento")[0].GetString());
            AfirmarNadaGravado();
        }

        /// <summary>Nota fiscal com 21 caracteres: 400 em ProblemDetails, com o campo em errors.</summary>
        [Fact]
        public async Task NotaFiscalComVinteEUmCaracteres_Devolve400ComOCampoEmErrors()
        {
            HttpRequestMessage requisicao = Requisicao(RotaEfetivar, TokenDeFuncionario());
            requisicao.Content = new StringContent(
                "{\"idPropostaCompra\":1,\"formaPagamento\":\"A_VISTA\",\"numeroNotaFiscal\":\"NF-123456789012345678\"}",
                Encoding.UTF8,
                TipoJson);

            HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            string mensagem = string.Format(ConstantsMessage.ErroVendaNotaFiscalTamanho, ConstantsValues.TamanhoMaximoNotaFiscal);
            Assert.Equal(mensagem, corpo.GetProperty("errors").GetProperty("numeroNotaFiscal")[0].GetString());
            AfirmarNadaGravado();
        }

        /// <summary>Esperado da rota para quem tem a politica: 200 na leitura e no estagio, 201 na efetivacao.</summary>
        private static HttpStatusCode EsperadoDaRota(string rota)
        {
            HttpStatusCode esperado = rota == RotaEfetivar ? HttpStatusCode.Created : HttpStatusCode.OK;

            return esperado;
        }

        /// <summary>Estado semeado: nenhuma venda nova, proposta 1 ainda ENVIADA, veiculo 1 ainda DISPONIVEL e venda 1 ainda PENDENTE.</summary>
        private void AfirmarNadaGravado()
        {
            Assert.Single(_fabrica.Vendas.Vendas);
            Assert.Equal(StatusPropostaCompra.ENVIADA, _fabrica.Vendas.Propostas.Single(x => x.IdPropostaCompra == IdPropostaEnviada).Status);
            Assert.Equal(StatusVeiculo.DISPONIVEL, _fabrica.Vendas.Veiculos.Single(x => x.IdVeiculo == IdVeiculoDisponivel).Status);
            Assert.Equal(StatusDocumentacaoVenda.PENDENTE, _fabrica.Vendas.Vendas.Single(x => x.IdVenda == IdVendaSemeada).StatusDocumentacao);
        }

        /// <summary>
        /// Semeia a locadora do teste: um cliente, o funcionario do token (id 1), o veiculo 1 disponivel com a proposta 1 enviada
        /// e o veiculo 2 vendido com a proposta 2 aceita e a venda 1 pendente.
        /// </summary>
        private void SemearCenario()
        {
            _fabrica.Vendas.Clientes.Add(new Cliente { IdCliente = IdClienteDoTeste, Nome = "Maria Cliente", Cpf = "12345678909" });
            _fabrica.Vendas.Funcionarios.Add(new Funcionario { IdFuncionario = IdFuncionarioDoTeste, Nome = "Ana Souza" });
            _fabrica.Vendas.Veiculos.Add(new Veiculo
            {
                IdVeiculo = IdVeiculoDisponivel,
                IdEmpresa = IdEmpresaDoTeste,
                Placa = "ABC1D23",
                Marca = "Jeep",
                Modelo = "Renegade",
                AnoFabricacao = 2022,
                AnoModelo = 2023,
                Cor = "Preto",
                Status = StatusVeiculo.DISPONIVEL
            });
            _fabrica.Vendas.Veiculos.Add(new Veiculo
            {
                IdVeiculo = IdVeiculoVendido,
                IdEmpresa = IdEmpresaDoTeste,
                Placa = "DEF2G34",
                Marca = "Fiat",
                Modelo = "Toro",
                AnoFabricacao = 2021,
                AnoModelo = 2021,
                Cor = "Branco",
                Status = StatusVeiculo.VENDIDO
            });
            _fabrica.Vendas.Propostas.Add(CriarProposta(IdPropostaEnviada, IdVeiculoDisponivel, StatusPropostaCompra.ENVIADA));
            _fabrica.Vendas.Propostas.Add(CriarProposta(IdPropostaAceita, IdVeiculoVendido, StatusPropostaCompra.ACEITA));
            _fabrica.Vendas.AdicionarVenda(new Venda
            {
                IdVeiculo = IdVeiculoVendido,
                IdCliente = IdClienteDoTeste,
                IdFuncionario = IdFuncionarioDoTeste,
                DataVenda = new DateOnly(2026, 11, 30),
                ValorVenda = 104500m,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                NumeroNotaFiscal = null,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = MomentoFixo,
                UpdatedAt = MomentoFixo
            });
        }

        private static PropostaCompra CriarProposta(int id, int idVeiculo, StatusPropostaCompra status)
        {
            PropostaCompra proposta = new PropostaCompra
            {
                IdPropostaCompra = id,
                IdVeiculo = idVeiculo,
                IdCliente = IdClienteDoTeste,
                ValorVenda = 104500m,
                ValorEntrada = 31350m,
                NumeroParcelas = 48,
                ValorParcela = 1523.95m,
                ValorUltimaParcela = 1524.15m,
                Status = status,
                CreatedAt = MomentoFixo.AddDays(-id)
            };

            return proposta;
        }

        private string GerarToken(PerfilUsuario perfil, CargoFuncionario? cargo, int idEmpresa = IdEmpresaDoTeste)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = VeiculoWebFactory.Emissor,
                Audiencia = VeiculoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = _fabrica.ChaveJwt
            };

            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string token = tokens.GerarToken(perfil, IdFuncionarioDoTeste, "Usuario de teste", cargo, VersaoSessaoDeTeste, false, idEmpresa).Token;

            return token;
        }

        private string TokenDeFuncionario()
        {
            return GerarToken(PerfilUsuario.FUNCIONARIO, CargoFuncionario.VENDEDOR);
        }

        /// <summary>Troca a situacao que a conferencia de sessao devolve: cargo do funcionario na locadora informada (a do teste por padrao).</summary>
        private void DefinirCargo(CargoFuncionario cargo, int idEmpresa = IdEmpresaDoTeste)
        {
            _fabrica.Sessao.Situacao = new SessaoSituacaoVO
            {
                Ativo = true,
                IdEmpresa = idEmpresa,
                Cargo = cargo,
                EmpresaAtiva = true,
                EmpresaOperadora = false
            };
        }

        private static HttpRequestMessage Requisicao(string rota, string? token)
        {
            HttpRequestMessage requisicao = CriarRequisicao(rota);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static HttpRequestMessage CriarRequisicao(string rota)
        {
            if (rota == RotaListar)
            {
                return new HttpRequestMessage(HttpMethod.Get, $"{RotaVendas}/negociacoes");
            }

            if (rota == RotaResumo)
            {
                return new HttpRequestMessage(HttpMethod.Get, $"{RotaVendas}/negociacoes/resumo");
            }

            if (rota == RotaDetalhe)
            {
                return new HttpRequestMessage(HttpMethod.Get, $"{RotaVendas}/{IdVendaSemeada}");
            }

            if (rota == RotaEfetivar)
            {
                HttpRequestMessage efetivar = new HttpRequestMessage(HttpMethod.Post, RotaVendas);
                efetivar.Content = new StringContent(CorpoEfetivar, Encoding.UTF8, TipoJson);

                return efetivar;
            }

            HttpRequestMessage documentar = new HttpRequestMessage(HttpMethod.Patch, $"{RotaVendas}/{IdVendaSemeada}/documentacao");
            documentar.Content = new StringContent(CorpoDocumentacao, Encoding.UTF8, TipoJson);

            return documentar;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }
    }

    /// <summary>
    /// Servidor de teste da venda: reaproveita o VeiculoWebFactory (configuracao em memoria, chave JWT e sessao trocavel) e troca
    /// por fakes o repositorio de venda, o relogio (data fixa) e o log. Nao acessa o PostgreSQL.
    /// </summary>
    public class VendaWebFactory : VeiculoWebFactory
    {
        public VendaWebFactory()
        {
            Vendas = new FakeVendaRepository();
            Log = new FakeLogService();
        }

        /// <summary>Repositorio de venda em memoria; os testes semeiam veiculos, propostas e vendas por aqui.</summary>
        public FakeVendaRepository Vendas { get; }

        /// <summary>Log em memoria, para o servidor de teste nao gravar em banco.</summary>
        public FakeLogService Log { get; }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IVendaRepository>();
                services.AddSingleton<IVendaRepository>(Vendas);
                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(new FakeRelogio(new DateTime(2026, 11, 30, 10, 0, 0)));
                services.RemoveAll<ILogService>();
                services.AddSingleton<ILogService>(Log);
            });
        }
    }
}
