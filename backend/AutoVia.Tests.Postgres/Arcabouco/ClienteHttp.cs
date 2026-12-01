using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Auxiliares HTTP da suite: login REAL por POST /api/auth/login, envio com corpo JSON (enum como texto, como a
    /// API espera) e disparo de varias requisicoes ao mesmo tempo (barreira), para a concorrencia ser de verdade.
    /// </summary>
    public static class ClienteHttp
    {
        /// <summary>Rota do login real.</summary>
        public const string RotaLogin = "/api/auth/login";

        /// <summary>Perfil de funcionario no corpo do login (nome do membro do enum PerfilUsuario).</summary>
        public const string PerfilFuncionario = "FUNCIONARIO";

        /// <summary>Nome da propriedade do token na resposta do login.</summary>
        public const string PropriedadeToken = "token";

        /// <summary>Tipo de conteudo JSON.</summary>
        public const string TipoJson = "application/json";

        /// <summary>Opcoes de JSON: nomes em camelCase e enums como texto (como a API).</summary>
        public static readonly JsonSerializerOptions Opcoes = CriarOpcoes();

        /// <summary>Perfil de cliente no corpo do login (nome do membro do enum PerfilUsuario).</summary>
        public const string PerfilCliente = "CLIENTE";

        /// <summary>Faz login de funcionario pelo CPF e senha de teste e devolve o token Bearer.</summary>
        public static Task<string> LoginFuncionarioAsync(HttpClient cliente, string cpf, string senha)
        {
            return LoginAsync(cliente, PerfilFuncionario, cpf, senha);
        }

        /// <summary>Faz login de cliente pelo CPF e senha de teste e devolve o token Bearer.</summary>
        public static Task<string> LoginClienteAsync(HttpClient cliente, string cpf, string senha)
        {
            return LoginAsync(cliente, PerfilCliente, cpf, senha);
        }

        /// <summary>Login REAL por POST /api/auth/login com o perfil informado; devolve o token Bearer.</summary>
        public static async Task<string> LoginAsync(HttpClient cliente, string perfil, string cpf, string senha)
        {
            object corpo = new
            {
                perfil = perfil,
                cpf = cpf,
                senha = senha,
                lembrar = false
            };

            HttpResponseMessage resposta = await EnviarAsync(cliente, HttpMethod.Post, RotaLogin, null, corpo);

            if (!resposta.IsSuccessStatusCode)
            {
                throw new InvalidOperationException("Login de teste recusado: " + (int)resposta.StatusCode);
            }

            JsonElement json = await LerJsonAsync(resposta);

            return json.GetProperty(PropriedadeToken).GetString() ?? string.Empty;
        }

        /// <summary>Envia uma requisicao; o corpo, se houver, vai como JSON. O token, se houver, vai no cabecalho Bearer.</summary>
        public static async Task<HttpResponseMessage> EnviarAsync(HttpClient cliente, HttpMethod metodo, string url, string? token, object? corpo)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(metodo, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }

            if (corpo != null)
            {
                string json = JsonSerializer.Serialize(corpo, Opcoes);
                requisicao.Content = new StringContent(json, Encoding.UTF8, TipoJson);
            }

            return await cliente.SendAsync(requisicao);
        }

        /// <summary>Le o corpo da resposta como JSON (propriedades em camelCase).</summary>
        public static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();

            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }

        /// <summary>
        /// Dispara todos os pedidos ao mesmo tempo: cada um espera uma barreira e so depois envia. Devolve as respostas
        /// na mesma ordem dos pedidos. A barreira faz as requisicoes chegarem juntas ao servidor (concorrencia real).
        /// </summary>
        public static async Task<HttpResponseMessage[]> ExecutarJuntosAsync(params Func<Task<HttpResponseMessage>>[] pedidos)
        {
            TaskCompletionSource<bool> partida = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            List<Task<HttpResponseMessage>> tarefas = new List<Task<HttpResponseMessage>>();

            foreach (Func<Task<HttpResponseMessage>> pedido in pedidos)
            {
                Func<Task<HttpResponseMessage>> pedidoAtual = pedido;

                tarefas.Add(Task.Run(async () =>
                {
                    await partida.Task;
                    return await pedidoAtual();
                }));
            }

            partida.SetResult(true);

            HttpResponseMessage[] respostas = await Task.WhenAll(tarefas);

            return respostas;
        }

        private static JsonSerializerOptions CriarOpcoes()
        {
            JsonSerializerOptions opcoes = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            opcoes.Converters.Add(new JsonStringEnumConverter());

            return opcoes;
        }
    }
}
