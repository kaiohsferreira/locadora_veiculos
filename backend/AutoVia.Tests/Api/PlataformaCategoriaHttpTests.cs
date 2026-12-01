using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Rotas da plataforma de categorias por HTTP (servidor em memoria, categorias trocadas por fake): 401 sem token, 403 para
    /// atendente da operadora e administrador de locadora comum, 200 na listagem, 409 em uso, 204 sem uso, e a categoria
    /// desativada some da rota publica de categorias e volta ao reativar. Nada chega ao PostgreSQL.
    /// </summary>
    public class PlataformaCategoriaHttpTests
    {
        private const string RotaPlataforma = "/api/plataforma/categorias";
        private const string RotaCategorias = "/api/categorias";
        private const string MediaProblema = "application/problem+json";
        private const string TipoJson = "application/json";
        private const string CampoItens = "itens";
        private const string CampoIdCategoria = "idCategoria";
        private const string CampoDetail = "detail";
        private const string CampoAtiva = "ativa";
        private const string CampoTotalVeiculos = "totalVeiculosAtivos";
        private const string NomeHatch = "Hatch";
        private const string NomePickup = "Pickup";
        private const string NomeAntiga = "Antiga";
        private const decimal ValorDiariaBaseDeTeste = 150m;

        /// <summary>Sem token a listagem responde 401 (a politica Operadora nao deixa anonimo).</summary>
        [Fact]
        public async Task Listagem_SemToken_Devolve401()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma, null, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        /// <summary>Atendente da operadora (cargo sem administracao) responde 403 na listagem.</summary>
        [Fact]
        public async Task Listagem_AtendenteDaOperadora_Devolve403()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AtendenteOperadora, CargoFuncionario.ATENDENTE, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma, token, null));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        /// <summary>Administrador de outra locadora (nao a operadora) responde 403 na listagem e na situacao.</summary>
        [Fact]
        public async Task Plataforma_AdministradorDeLocadoraComum_Devolve403NaListagemENaSituacao()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomePickup, ValorDiariaBase = ValorDiariaBaseDeTeste });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminComum, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaComum.IdEmpresa);

            HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma, token, null));
            HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/1/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Forbidden, lista.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
            Assert.Single(fabrica.Categorias.Armazenados);
            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        /// <summary>Administrador da operadora lista so as desativadas, com a situacao e a contagem de veiculos ativos.</summary>
        [Fact]
        public async Task Listagem_AdministradorDaOperadora_DevolveAPaginaComSituacaoETotal()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = ValorDiariaBaseDeTeste };
            fabrica.Categorias.Adicionar(sedan);
            fabrica.Categorias.DefinirVeiculosAtivos(sedan.IdCategoria, 3);
            Categoria antiga = new Categoria { Nome = NomeAntiga, ValorDiariaBase = ValorDiariaBaseDeTeste };
            antiga.Disable();
            fabrica.Categorias.Adicionar(antiga);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma + "?situacao=DESATIVADAS", token, null));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            JsonElement itens = corpo.GetProperty(CampoItens);
            Assert.Equal(1, itens.GetArrayLength());
            Assert.Equal(NomeAntiga, itens[0].GetProperty("nome").GetString());
            Assert.False(itens[0].GetProperty(CampoAtiva).GetBoolean());
            Assert.Equal(0, itens[0].GetProperty(CampoTotalVeiculos).GetInt32());
        }

        /// <summary>Sem token a situacao responde 401 e nada muda.</summary>
        [Fact]
        public async Task Situacao_SemToken_Devolve401()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomePickup, ValorDiariaBase = ValorDiariaBaseDeTeste });

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/1/situacao", null, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        /// <summary>Desativar categoria com veiculo ativo responde 409 com o texto de uso e a categoria continua ativa.</summary>
        [Fact]
        public async Task Situacao_ComVeiculoAtivo_Devolve409ComDetailDeUso()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria hatch = new Categoria { Nome = NomeHatch, ValorDiariaBase = ValorDiariaBaseDeTeste };
            fabrica.Categorias.Adicionar(hatch);
            fabrica.Categorias.DefinirVeiculosAtivos(hatch.IdCategoria, 1);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/" + hatch.IdCategoria + "/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroCategoriaEmUso, corpo.GetProperty(CampoDetail).GetString());
            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        /// <summary>Desativar sem veiculo responde 204; a categoria some da rota publica e volta ao reativar.</summary>
        [Fact]
        public async Task Situacao_SemVeiculo_SomeDaRotaPublicaEVoltaAoReativar()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria pickup = new Categoria { Nome = NomePickup, ValorDiariaBase = ValorDiariaBaseDeTeste };
            fabrica.Categorias.Adicionar(pickup);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);
            string rotaSituacao = RotaPlataforma + "/" + pickup.IdCategoria + "/situacao";

            HttpResponseMessage desativar = await cliente.SendAsync(Requisicao(HttpMethod.Patch, rotaSituacao, token, new { ativo = false }));
            HttpResponseMessage publicaSemPickup = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaCategorias, null, null));

            Assert.Equal(HttpStatusCode.NoContent, desativar.StatusCode);
            Assert.False(ContemIdNaLista(await LerJsonAsync(publicaSemPickup), pickup.IdCategoria));

            HttpResponseMessage reativar = await cliente.SendAsync(Requisicao(HttpMethod.Patch, rotaSituacao, token, new { ativo = true }));
            HttpResponseMessage publicaComPickup = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaCategorias, null, null));

            Assert.Equal(HttpStatusCode.NoContent, reativar.StatusCode);
            Assert.True(ContemIdNaLista(await LerJsonAsync(publicaComPickup), pickup.IdCategoria));
        }

        /// <summary>Situacao sem o campo ativo responde 400 (validador) e nada muda.</summary>
        [Fact]
        public async Task Situacao_AtivoAusente_Devolve400()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = NomePickup, ValorDiariaBase = ValorDiariaBaseDeTeste });
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/1/situacao", token, new { }));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        /// <summary>Filtro de situacao fora do enum responde 400.</summary>
        [Fact]
        public async Task Listagem_SituacaoForaDoEnum_Devolve400()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma + "?situacao=XPTO", token, null));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        }

        /// <summary>PATCH de id inexistente responde 404.</summary>
        [Fact]
        public async Task Situacao_IdInexistente_Devolve404()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/999/situacao", token, new { ativo = false }));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        }

        /// <summary>Ativar categoria ja ativa responde 204 e nao muda nada.</summary>
        [Fact]
        public async Task Situacao_MesmoEstado_Devolve204SemEfeito()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = ValorDiariaBaseDeTeste };
            fabrica.Categorias.Adicionar(sedan);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/" + sedan.IdCategoria + "/situacao", token, new { ativo = true }));

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        /// <summary>Reativar categoria cujo nome, sem acento e sem caixa, ja e de uma ativa responde 409 com o texto de nome repetido.</summary>
        [Fact]
        public async Task Situacao_ReativarComNomeRepetido_Devolve409()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Categorias.Adicionar(new Categoria { Nome = "Utilitário", ValorDiariaBase = ValorDiariaBaseDeTeste });
            Categoria desativada = new Categoria { Nome = "utilitario", ValorDiariaBase = ValorDiariaBaseDeTeste };
            desativada.Disable();
            fabrica.Categorias.Adicionar(desativada);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/" + desativada.IdCategoria + "/situacao", token, new { ativo = true }));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, corpo.GetProperty(CampoDetail).GetString());
            Assert.NotNull(fabrica.Categorias.Armazenados.Single(x => x.IdCategoria == desativada.IdCategoria).DisabledAt);
        }

        /// <summary>PUT de categoria desativada responde 404 (para editar, reative antes), mesmo com o administrador da operadora.</summary>
        [Fact]
        public async Task Put_CategoriaDesativada_Devolve404()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria antiga = new Categoria { Nome = NomeAntiga, ValorDiariaBase = ValorDiariaBaseDeTeste };
            antiga.Disable();
            fabrica.Categorias.Adicionar(antiga);
            string token = TokenDeFuncionario(fabrica, fabrica.AdminOperadora, CargoFuncionario.ADMINISTRADOR, fabrica.EmpresaOperadora.IdEmpresa);

            HttpResponseMessage resposta = await cliente.SendAsync(Requisicao(HttpMethod.Put, "/api/categorias/" + antiga.IdCategoria, token, new { nome = "Nova", descricao = "Descricao", valorDiariaBase = 150m }));

            Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        }

        /// <summary>Os cargos da operadora que nao administram (GESTOR_FROTA, FINANCEIRO, VENDEDOR, ADMINISTRATIVO) recebem 403 na listagem e na situacao.</summary>
        [Fact]
        public async Task Plataforma_OutrosCargosDaOperadora_Devolve403()
        {
            using ContextoEmpresaWebFactory fabrica = new ContextoEmpresaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            Categoria pickup = new Categoria { Nome = NomePickup, ValorDiariaBase = ValorDiariaBaseDeTeste };
            fabrica.Categorias.Adicionar(pickup);
            Funcionario gestor = fabrica.CriarFuncionarioDaOperadora("Gestor Operadora", "52998224725", CargoFuncionario.GESTOR_FROTA);
            Funcionario financeiro = fabrica.CriarFuncionarioDaOperadora("Financeiro Operadora", "11144477735", CargoFuncionario.FINANCEIRO);
            Funcionario vendedor = fabrica.CriarFuncionarioDaOperadora("Vendedor Operadora", "93541134780", CargoFuncionario.VENDEDOR);
            Funcionario administrativo = fabrica.CriarFuncionarioDaOperadora("Administrativo Operadora", "71428793860", CargoFuncionario.ADMINISTRATIVO);
            List<Funcionario> outros = new List<Funcionario> { gestor, financeiro, vendedor, administrativo };

            foreach (Funcionario funcionario in outros)
            {
                string token = TokenDeFuncionario(fabrica, funcionario, funcionario.Cargo, fabrica.EmpresaOperadora.IdEmpresa);

                HttpResponseMessage lista = await cliente.SendAsync(Requisicao(HttpMethod.Get, RotaPlataforma, token, null));
                HttpResponseMessage situacao = await cliente.SendAsync(Requisicao(HttpMethod.Patch, RotaPlataforma + "/" + pickup.IdCategoria + "/situacao", token, new { ativo = false }));

                Assert.Equal(HttpStatusCode.Forbidden, lista.StatusCode);
                Assert.Equal(HttpStatusCode.Forbidden, situacao.StatusCode);
            }

            Assert.Null(fabrica.Categorias.Armazenados[0].DisabledAt);
        }

        private static bool ContemIdNaLista(JsonElement corpo, int idCategoria)
        {
            foreach (JsonElement item in corpo.GetProperty(CampoItens).EnumerateArray())
            {
                if (item.GetProperty(CampoIdCategoria).GetInt32() == idCategoria)
                {
                    return true;
                }
            }

            return false;
        }

        /// <summary>Token de um funcionario com o cargo e a locadora informados, assinado pelo servidor de teste.</summary>
        private static string TokenDeFuncionario(ContextoEmpresaWebFactory fabrica, Funcionario funcionario, CargoFuncionario cargo, int idEmpresa)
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
