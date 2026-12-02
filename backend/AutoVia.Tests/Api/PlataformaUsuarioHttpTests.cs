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
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rotas de usuarios da area da plataforma por HTTP (servidor em memoria; repositorios de login e de usuarios trocados por fakes):
    /// 401 sem token, 403 para administrador de locadora comum, no-store nas buscas, 400 sem eco do termo (e pagina 6 com 400), busca
    /// de clientes sem termo com 400, 404 no PATCH de quem nao esta no alcance, 429 por IP e 429 por operador (dois operadores nao se
    /// afetam). Nada chega ao PostgreSQL.
    /// </summary>
    public class PlataformaUsuarioHttpTests
    {
        private const string RotaFuncionarios = "/api/plataforma/funcionarios";
        private const string RotaClientes = "/api/plataforma/clientes";
        private const string RotaBuscaFuncionarios = RotaFuncionarios + "/busca";
        private const string RotaBuscaClientes = RotaClientes + "/busca";
        private const string CampoDetail = "detail";
        private const string CampoItens = "itens";
        private const string CampoTotal = "total";
        private const string CampoTermo = "termo";
        private const string CampoPagina = "pagina";
        private const string CabecalhoCache = "Cache-Control";
        private const string ValorNoStore = "no-store";
        private const string TipoJson = "application/json";
        private const string MediaProblema = "application/problem+json";
        private const string TermoDeTeste = "xy";
        private const string NomeFuncionarioDeTeste = "Ana Souza Lima";
        private const string CpfAdminOperadora = "12345678909";
        private const string CpfOutroOperador = "98765432100";
        private const string CpfAdminComum = "39053344705";
        private const string CnpjLocadoraComum = "22222222222222";
        private const string NomeLocadoraComum = "Locadora Comum";
        private const string ChaveLimiteConsulta = "Plataforma:LimiteConsultaPorMinuto";
        private const string ChaveLimiteEscrita = "Plataforma:LimiteEscritaPorMinuto";
        private const string ChaveLimiteLeituraPessoas = "Plataforma:LimiteLeituraPessoasPorOperadorMinuto";
        private const string ChaveLimiteEscritaPessoas = "Plataforma:LimiteEscritaPorOperadorMinuto";
        private const string ChaveLimiteBuscaClientesMinuto = ConstantsValues.ChaveLimiteBuscaClientesPorOperadorMinuto;
        private const string ChaveLimiteBuscaClientesDia = ConstantsValues.ChaveLimiteBuscaClientesPorOperadorDia;
        private const string ChaveLimiteBuscaClientesEmpresaMinuto = ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto;
        private const string ChaveLimiteBuscaClientesEmpresaDia = ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraDia;
        private const string TetoAtingidoEmpresaMinuto = "BUSCA_CLIENTES_OPERADORA_MINUTO";
        private const string TetoAtingidoEmpresaDia = "BUSCA_CLIENTES_OPERADORA_DIA";
        private const string NomeAdminOperadora = "Admin Operadora";
        private const string ChaveLimiteLeituraLocadoras = ConstantsValues.ChaveLimiteLeituraLocadorasPorOperadorMinuto;
        private const string RotaLocadoras = "/api/plataforma/locadoras";
        private const string CampoDetailHttp = "detail";
        private const string TermoNomeDeTeste = "Ana Souza";
        private const int LimiteFolgado = 1000;
        private const int IdLocadoraDoFuncionarioDeTeste = 2;
        private const int IdFuncionarioInexistente = 999;
        private const int IdClienteDeTeste = 7;
        private const string NomeClienteDeTeste = "Bruno Cliente";
        private const string CpfClienteDeTeste = "52998224725";
        private const string EmailClienteDeTeste = "bruno@cliente.example";

        /// <summary>Chaves do item da lista de clientes (VO ReturnPlataformaClienteVO), em camelCase como saem no JSON.</summary>
        private static readonly string[] ChavesDoItemDeCliente = { "idCliente", "nome", "cpfMascarado", "email", "emailMascarado", "dataCadastro", "vinculosAprovados", "vinculosPendentes", "vinculosRecusados", "ativo" };

        /// <summary>Dados que so o cadastro do cliente tem: nunca saem no item da busca.</summary>
        private static readonly string[] ChavesProibidasNoItemDeCliente = { "cpf", "cpfStr", "cnhNumero", "telefone", "logradouro", "dataNascimentoStr" };

        /// <summary>Chaves do item da lista de funcionarios (VO ReturnPlataformaFuncionarioVO), em camelCase como saem no JSON.</summary>
        private static readonly string[] ChavesDoItemDeFuncionario = { "idFuncionario", "nome", "cpfMascarado", "matricula", "cargo", "email", "emailMascarado", "ativo", "idLocadora", "locadoraNomeFantasia", "locadoraAtiva" };

        /// <summary>CPF sem mascara nunca sai no item de funcionario.</summary>
        private static readonly string[] ChavesProibidasNoItemDeFuncionario = { "cpf", "cpfStr" };

        [Fact]
        public async Task SemToken_Devolve401NasTresRotas()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            using HttpResponseMessage funcionarios = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, null, new { }));
            using HttpResponseMessage clientes = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, null, new { termo = NomeFuncionarioDeTeste }));
            using HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", null, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Unauthorized, funcionarios.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, clientes.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, situacao.StatusCode);
        }

        [Fact]
        public async Task AdministradorDeLocadoraComum_Devolve403NaBuscaEnaTroca()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            using HttpResponseMessage busca = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));
            using HttpResponseMessage clientes = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = NomeFuncionarioDeTeste }));
            using HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Forbidden, busca.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, clientes.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
        }

        [Fact]
        public async Task BuscaDeFuncionarios_TemCabecalhoNoStore_E200ComOTipoDaBusca()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            fabrica.Usuarios.Funcionarios.Add(CriarLinha(10, NomeFuncionarioDeTeste, "ana@alfa.example"));
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { termo = "Ana Souza" }));
            JsonElement corpo = await LerJsonAsync(resposta);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Contains(ValorNoStore, resposta.Headers.CacheControl?.ToString() ?? string.Empty);
            Assert.Equal(1, corpo.GetProperty(CampoTotal).GetInt32());
            Assert.Equal(1, corpo.GetProperty(CampoItens).GetArrayLength());
        }

        [Fact]
        public async Task TermoInvalido_Devolve400SemEcoDoTermo()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage funcionarios = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { termo = TermoDeTeste }));
            using HttpResponseMessage clientes = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = TermoDeTeste }));
            string corpoFuncionarios = await funcionarios.Content.ReadAsStringAsync();
            string corpoClientes = await clientes.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.BadRequest, funcionarios.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, clientes.StatusCode);
            Assert.Equal(ConstantsMessage.ErroPlataformaBuscaTermoInvalido, (await LerJsonAsync(funcionarios)).GetProperty(CampoDetail).GetString());
            Assert.DoesNotContain(TermoDeTeste, corpoFuncionarios);
            Assert.DoesNotContain(TermoDeTeste, corpoClientes);
        }

        [Fact]
        public async Task PaginaAcimaDeCinco_Devolve400()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { pagina = 6, tamanhoPagina = 20 }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task BuscaDeClientesSemTermo_Devolve400()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task TrocaDeFuncionarioForaDoAlcance_Devolve404()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage inexistente = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/" + IdFuncionarioInexistente + "/situacao", token, new { ativo = false }));
            using HttpResponseMessage daOperadora = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/" + fabrica.AdminOperadora.IdFuncionario + "/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.NotFound, inexistente.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, daOperadora.StatusCode);
            Assert.Equal(ConstantsMessage.ErroEquipeFuncionarioNaoEncontrado, (await LerJsonAsync(inexistente)).GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task TrocaSemAtivo_Devolve400()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", token, new { }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        [Fact]
        public async Task LimitePorIp_DaBuscaRespondeCom429()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteConsulta: 2);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));

            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            Assert.Equal((HttpStatusCode)429, terceira.StatusCode);
        }

        [Fact]
        public async Task LimitePorOperador_DaLeituraRespondeCom429_EOutroOperadorNaoSeAfeta()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteLeituraPessoas: 2);
            using HttpClient cliente = fabrica.CreateClient();
            string tokenUm = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenDois = TokenDeFuncionario(fabrica, fabrica.OutroOperador, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, tokenUm, new { }));
            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, tokenUm, new { }));
            using HttpResponseMessage terceiraDoPrimeiro = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, tokenUm, new { }));
            using HttpResponseMessage primeiraDoSegundo = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, tokenDois, new { }));

            Assert.Equal((HttpStatusCode)429, terceiraDoPrimeiro.StatusCode);
            Assert.Equal(HttpStatusCode.OK, primeiraDoSegundo.StatusCode);
            Assert.Equal(MediaProblema, terceiraDoPrimeiro.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task LimitePorOperador_DaEscritaRespondeCom429()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteEscritaPessoas: 1);
            fabrica.Usuarios.Funcionarios.Add(CriarLinha(10, NomeFuncionarioDeTeste, "ana@alfa.example"));
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", token, new { ativo = false }));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", token, new { ativo = true }));

            Assert.Equal(HttpStatusCode.NoContent, primeira.StatusCode);
            Assert.Equal((HttpStatusCode)429, segunda.StatusCode);
        }

        [Fact]
        public async Task SextaBuscaDeClientesNoMinuto_Responde429_EnquantoABuscaDeFuncionariosSegue()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteBuscaClientesMinuto: 5);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            for (int indice = 0; indice < 5; indice++)
            {
                using HttpResponseMessage ok = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));
                Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
            }

            using HttpResponseMessage sexta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));
            using HttpResponseMessage funcionarios = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));

            Assert.Equal((HttpStatusCode)429, sexta.StatusCode);
            Assert.Equal(HttpStatusCode.OK, funcionarios.StatusCode);
            Assert.Contains("TETO_ATINGIDO", string.Join("|", fabrica.Log.Snapshot()));
            Assert.Contains("BUSCA_CLIENTES_MINUTO", string.Join("|", fabrica.Log.Snapshot()));
        }

        [Fact]
        public async Task BuscaDeClientesPorDia_Responde429DepoisDoLimiteDiario()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteBuscaClientesDia: 2);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));
            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));

            Assert.Equal((HttpStatusCode)429, terceira.StatusCode);
            Assert.Contains("BUSCA_CLIENTES_DIA", string.Join("|", fabrica.Log.Snapshot()));
        }

        /// <summary>Dois operadores da mesma operadora dividem o teto de busca de clientes da operadora inteira: a sexta busca no minuto responde 429, e o registro nao tem dado pessoal.</summary>
        [Fact]
        public async Task DoisOperadoresDaMesmaOperadora_DividemOTetoDeBuscaDeClientesNoMinuto()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteBuscaClientesEmpresaMinuto: 5);
            using HttpClient cliente = fabrica.CreateClient();
            string tokenUm = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenDois = TokenDeFuncionario(fabrica, fabrica.OutroOperador, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            for (int indice = 0; indice < 5; indice++)
            {
                string token = indice % 2 == 0 ? tokenUm : tokenDois;
                using HttpResponseMessage ok = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfAdminOperadora }));
                Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
            }

            using HttpResponseMessage sexta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, tokenDois, new { termo = CpfAdminOperadora }));
            string registros = string.Join("|", fabrica.Log.Snapshot());

            Assert.Equal((HttpStatusCode)429, sexta.StatusCode);
            Assert.Contains(TetoAtingidoEmpresaMinuto, registros);
            Assert.DoesNotContain(CpfAdminOperadora, registros);
            Assert.DoesNotContain(CpfOutroOperador, registros);
            Assert.DoesNotContain(NomeAdminOperadora, registros);
        }

        /// <summary>O teto diario da operadora inteira (24 horas) responde 429 mesmo com o teto diario de cada funcionario livre.</summary>
        [Fact]
        public async Task BuscaDeClientesPorDiaDaOperadora_Responde429NoLimiteDaOperadoraInteira()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteBuscaClientesEmpresaDia: 2);
            using HttpClient cliente = fabrica.CreateClient();
            string tokenUm = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string tokenDois = TokenDeFuncionario(fabrica, fabrica.OutroOperador, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, tokenUm, new { termo = CpfAdminOperadora }));
            await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, tokenDois, new { termo = CpfAdminOperadora }));
            using HttpResponseMessage terceira = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, tokenUm, new { termo = CpfAdminOperadora }));

            Assert.Equal((HttpStatusCode)429, terceira.StatusCode);
            Assert.Contains(TetoAtingidoEmpresaDia, string.Join("|", fabrica.Log.Snapshot()));
        }

        [Fact]
        public async Task PedidoInvalido_TambemConsomeOTetoDeEscrita()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteEscritaPessoas: 1);
            fabrica.Usuarios.Funcionarios.Add(CriarLinha(10, NomeFuncionarioDeTeste, "ana@alfa.example"));
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage invalido = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaLocadoras + "/2/situacao", token, new { }));
            using HttpResponseMessage depois = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaFuncionarios + "/10/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.BadRequest, invalido.StatusCode);
            Assert.Equal((HttpStatusCode)429, depois.StatusCode);
        }

        [Fact]
        public async Task LeituraDeLocadoras_TemTetoProprio_ComOQueSobraDaBuscaDeFuncionarios()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory(limiteLeituraLocadoras: 1);
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage primeira = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "?pagina=0", token, null));
            using HttpResponseMessage segunda = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaLocadoras + "?pagina=0", token, null));
            using HttpResponseMessage buscaFuncionarios = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { }));

            Assert.NotEqual((HttpStatusCode)429, primeira.StatusCode);
            Assert.Equal((HttpStatusCode)429, segunda.StatusCode);
            Assert.Equal(HttpStatusCode.OK, buscaFuncionarios.StatusCode);
        }

        [Fact]
        public async Task ErrosDaPlataforma_TemNoStore()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage semToken = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, null, new { }));
            using HttpResponseMessage invalido = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { termo = TermoDeTeste }));
            using HttpResponseMessage metodoNaoAceito = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaBuscaFuncionarios, token, null));
            using HttpResponseMessage rotaInexistente = await cliente.SendAsync(Requisicao(HttpMethod.Get, "/api/plataforma/inexistente", token, null));

            Assert.Equal(HttpStatusCode.Unauthorized, semToken.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, invalido.StatusCode);
            Assert.Contains(ValorNoStore, semToken.Headers.CacheControl?.ToString() ?? string.Empty);
            Assert.Contains(ValorNoStore, invalido.Headers.CacheControl?.ToString() ?? string.Empty);
            Assert.Contains(ValorNoStore, metodoNaoAceito.Headers.CacheControl?.ToString() ?? string.Empty);
            Assert.Contains(ValorNoStore, rotaInexistente.Headers.CacheControl?.ToString() ?? string.Empty);
        }

        [Fact]
        public async Task BuscaDeClientesPorNome_Responde400ComAFraseDeClienteSemRepetirONome()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = TermoNomeDeTeste }));
            string corpo = await resposta.Content.ReadAsStringAsync();
            JsonElement problema = JsonSerializer.Deserialize<JsonElement>(corpo);

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroPlataformaBuscaClienteTermoInvalido, problema.GetProperty(CampoDetailHttp).GetString());
            Assert.DoesNotContain(TermoNomeDeTeste, corpo);
        }

        /// <summary>Busca de cliente por CPF completo: o item tem exatamente as chaves do VO de lista e nenhum dado que so o cadastro tem.</summary>
        [Fact]
        public async Task BuscaDeClientes_ItemTemExatamenteAsChavesDoVoDeLista()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            fabrica.Usuarios.Clientes.Add(new ClienteGestaoLinha { IdCliente = IdClienteDeTeste, Nome = NomeClienteDeTeste, Cpf = CpfClienteDeTeste, Email = EmailClienteDeTeste, DataCadastro = new DateTime(2026, 11, 1), Ativo = true });
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaClientes, token, new { termo = CpfClienteDeTeste }));
            JsonElement corpo = await LerJsonAsync(resposta);
            JsonElement item = corpo.GetProperty(CampoItens)[0];

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(OrdenarChaves(ChavesDoItemDeCliente), OrdenarChaves(NomesDasChaves(item)));
            foreach (string proibida in ChavesProibidasNoItemDeCliente)
            {
                Assert.False(item.TryGetProperty(proibida, out _), proibida);
            }
        }

        /// <summary>Busca de funcionarios: o item tem exatamente as chaves do VO de lista e nenhum CPF sem mascara.</summary>
        [Fact]
        public async Task BuscaDeFuncionarios_ItemTemExatamenteAsChavesDoVoDeLista()
        {
            using PlataformaUsuarioWebFactory fabrica = new PlataformaUsuarioWebFactory();
            fabrica.Usuarios.Funcionarios.Add(CriarLinha(10, NomeFuncionarioDeTeste, "ana@alfa.example"));
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            using HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Post, RotaBuscaFuncionarios, token, new { termo = "Ana Souza" }));
            JsonElement corpo = await LerJsonAsync(resposta);
            JsonElement item = corpo.GetProperty(CampoItens)[0];

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Equal(OrdenarChaves(ChavesDoItemDeFuncionario), OrdenarChaves(NomesDasChaves(item)));
            foreach (string proibida in ChavesProibidasNoItemDeFuncionario)
            {
                Assert.False(item.TryGetProperty(proibida, out _), proibida);
            }
        }

        private static string[] OrdenarChaves(IEnumerable<string> chaves)
        {
            return chaves.OrderBy(chave => chave, StringComparer.Ordinal).ToArray();
        }

        private static IEnumerable<string> NomesDasChaves(JsonElement item)
        {
            return item.EnumerateObject().Select(propriedade => propriedade.Name);
        }

        /// <summary>Servidor de teste com os repositorios de login e de usuarios em memoria, e limites configuraveis por chave.</summary>
        public class PlataformaUsuarioWebFactory : AutenticacaoWebFactory
        {
            private readonly Dictionary<string, int> _limites = new Dictionary<string, int>();

            public PlataformaUsuarioWebFactory(
                int? limiteConsulta = null,
                int? limiteLeituraPessoas = null,
                int? limiteEscritaPessoas = null,
                int? limiteBuscaClientesMinuto = null,
                int? limiteBuscaClientesDia = null,
                int? limiteLeituraLocadoras = null,
                int? limiteBuscaClientesEmpresaMinuto = null,
                int? limiteBuscaClientesEmpresaDia = null)
                : base(LimiteFolgado, null)
            {
                DefinirLimite(ChaveLimiteConsulta, limiteConsulta ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteEscrita, LimiteFolgado);
                DefinirLimite(ChaveLimiteLeituraPessoas, limiteLeituraPessoas ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteEscritaPessoas, limiteEscritaPessoas ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteBuscaClientesMinuto, limiteBuscaClientesMinuto ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteBuscaClientesDia, limiteBuscaClientesDia ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteLeituraLocadoras, limiteLeituraLocadoras ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteBuscaClientesEmpresaMinuto, limiteBuscaClientesEmpresaMinuto ?? LimiteFolgado);
                DefinirLimite(ChaveLimiteBuscaClientesEmpresaDia, limiteBuscaClientesEmpresaDia ?? LimiteFolgado);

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
                AdminOperadora = CriarFuncionario("Admin Operadora", CpfAdminOperadora, EmpresaOperadora.IdEmpresa);
                OutroOperador = CriarFuncionario("Outro Operador", CpfOutroOperador, EmpresaOperadora.IdEmpresa);
                AdminComum = CriarFuncionario("Admin Comum", CpfAdminComum, EmpresaComum.IdEmpresa);
            }

            public Empresa EmpresaOperadora { get; }

            public Empresa EmpresaComum { get; }

            public Funcionario AdminOperadora { get; }

            public Funcionario OutroOperador { get; }

            public Funcionario AdminComum { get; }

            /// <summary>Repositorio de usuarios da plataforma em memoria, trocado no servidor de teste.</summary>
            public FakePlataformaUsuarioRepository Usuarios { get; } = new FakePlataformaUsuarioRepository();

            /// <summary>Log em memoria do servidor de teste: confere os registros de teto atingido e de recusa.</summary>
            public FakeLogService Log { get; } = new FakeLogService();

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureAppConfiguration((contexto, configuracao) =>
                {
                    Dictionary<string, string?> valores = new Dictionary<string, string?>();

                    foreach (KeyValuePair<string, int> limite in _limites)
                    {
                        valores[limite.Key] = limite.Value.ToString(CultureInfo.InvariantCulture);
                    }

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPlataformaUsuarioRepository>();
                    services.AddSingleton<IPlataformaUsuarioRepository>(Usuarios);
                    services.RemoveAll<ILogService>();
                    services.AddSingleton<ILogService>(Log);
                });
            }

            private void DefinirLimite(string chave, int valor)
            {
                _limites[chave] = valor;
            }

            private Funcionario CriarFuncionario(string nome, string cpf, int idEmpresa)
            {
                Funcionario funcionario = new Funcionario
                {
                    Nome = nome,
                    Cpf = cpf,
                    Matricula = "M-" + cpf,
                    Cargo = CargoFuncionario.ADMINISTRADOR,
                    Ativo = true,
                    SenhaHash = HashSenhaFuncionario,
                    IdEmpresa = idEmpresa
                };

                Repositorio.AdicionarFuncionario(funcionario);

                return funcionario;
            }
        }

        private static FuncionarioGestaoLinha CriarLinha(int id, string nome, string email)
        {
            return new FuncionarioGestaoLinha
            {
                IdFuncionario = id,
                Nome = nome,
                Cpf = "12345678909",
                Matricula = "M" + id,
                Cargo = CargoFuncionario.ATENDENTE,
                Email = email,
                Ativo = true,
                IdEmpresa = IdLocadoraDoFuncionarioDeTeste,
                NomeFantasiaEmpresa = NomeLocadoraComum,
                EmpresaAtiva = true
            };
        }

        /// <summary>Token de um funcionario com o cargo e a locadora informados, assinado pelo servidor de teste.</summary>
        private static string TokenDeFuncionario(PlataformaUsuarioWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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

        private static HttpRequestMessage Requisicao(HttpMethod metodo, string url, string? token, object? corpo)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            if (corpo != null)
            {
                requisicao.Content = new StringContent(JsonSerializer.Serialize(corpo), Encoding.UTF8, TipoJson);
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
}
