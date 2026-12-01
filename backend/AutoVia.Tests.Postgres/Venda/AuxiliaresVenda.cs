using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using System.Text.Json;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>Auxiliares das provas da venda: semear veiculo e proposta, pedir a venda e ler o estado por SQL puro.</summary>
    public static class AuxiliaresVenda
    {
        /// <summary>Rota da efetivacao da venda (POST cria a venda a partir da proposta).</summary>
        public const string RotaVendas = "/api/vendas";

        /// <summary>Rota do resumo dos cartoes (inclui veiculosAVenda).</summary>
        public const string RotaResumoNegociacoes = "/api/vendas/negociacoes/resumo";

        /// <summary>Forma de pagamento usada nas provas (texto do enum FormaPagamentoVenda).</summary>
        public const string FormaAVista = "A_VISTA";

        /// <summary>Estagio inicial da documentacao (texto do enum StatusDocumentacaoVenda).</summary>
        public const string EstagioPendente = "PENDENTE";

        /// <summary>Estagio de transferencia da documentacao.</summary>
        public const string EstagioEmTransferencia = "EM_TRANSFERENCIA";

        /// <summary>Estagio final da documentacao.</summary>
        public const string EstagioConcluida = "CONCLUIDA";

        /// <summary>Valor de venda de referencia dos veiculos das provas.</summary>
        public const decimal ValorVendaReferencia = 50000m;

        /// <summary>Nome da propriedade do id da venda na resposta.</summary>
        public const string PropriedadeIdVenda = "idVenda";

        /// <summary>Nome da propriedade do estagio na resposta da documentacao.</summary>
        public const string PropriedadeStatusDocumentacao = "statusDocumentacao";

        /// <summary>Nome da propriedade do veiculosAVenda no resumo.</summary>
        public const string PropriedadeVeiculosAVenda = "veiculosAVenda";

        /// <summary>Nome da propriedade do detalhe do ProblemDetails.</summary>
        public const string PropriedadeDetalhe = "detail";

        /// <summary>Placa de teste com 7 caracteres, unica por numero.</summary>
        public static string Placa(int numero)
        {
            return "TST" + numero.ToString("D4");
        }

        /// <summary>Cria um veiculo da locadora no status e com o valor de venda informados e devolve o id.</summary>
        public static async Task<int> CriarVeiculoAsync(CenarioPostgres cenario, int idEmpresa, int idCategoria, string placa, StatusVeiculo status, decimal? valorVenda)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.VeiculoAsync(db, idEmpresa, idCategoria, placa, status, valorVenda, cenario.Relogio.Agora);
        }

        /// <summary>Cria uma proposta ENVIADA do cliente para o veiculo e devolve o id.</summary>
        public static async Task<int> CriarPropostaAsync(CenarioPostgres cenario, int idVeiculo, int idCliente, decimal valorVenda)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await Semente.PropostaAsync(db, idVeiculo, idCliente, valorVenda, cenario.Relogio.Agora);
        }

        /// <summary>Pede a efetivacao da venda pela proposta, com o token informado (POST /api/vendas).</summary>
        public static Task<HttpResponseMessage> EfetivarAsync(HttpClient cliente, string token, int idProposta, string? notaFiscal)
        {
            object corpo = new
            {
                idPropostaCompra = idProposta,
                formaPagamento = FormaAVista,
                numeroNotaFiscal = notaFiscal
            };

            return ClienteHttp.EnviarAsync(cliente, HttpMethod.Post, RotaVendas, token, corpo);
        }

        /// <summary>Avanca o estagio da documentacao (PATCH /api/vendas/{id}/documentacao).</summary>
        public static Task<HttpResponseMessage> AvancarDocumentacaoAsync(HttpClient cliente, string token, int idVenda, string estagio)
        {
            object corpo = new
            {
                statusDocumentacao = estagio
            };

            return ClienteHttp.EnviarAsync(cliente, HttpMethod.Patch, RotaVendas + "/" + idVenda + "/documentacao", token, corpo);
        }

        /// <summary>Conta por SQL puro (sem o filtro de locadora). Nulo vira zero.</summary>
        public static async Task<long> ContarAsync(CenarioPostgres cenario, string sql, params NpgsqlParameter[] parametros)
        {
            long? valor = await cenario.ConsultarEscalarAsync<long>(sql, parametros);

            return valor ?? 0L;
        }

        /// <summary>Le o detalhe (campo "detail") de um ProblemDetails.</summary>
        public static async Task<string> DetalheDoProblemaAsync(HttpResponseMessage resposta)
        {
            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            if (json.TryGetProperty(PropriedadeDetalhe, out JsonElement detalhe))
            {
                return detalhe.GetString() ?? string.Empty;
            }

            return string.Empty;
        }

        /// <summary>Le o id da venda criada a partir do corpo 201.</summary>
        public static async Task<int> IdDaVendaAsync(HttpResponseMessage resposta)
        {
            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return json.GetProperty(PropriedadeIdVenda).GetInt32();
        }
    }
}
