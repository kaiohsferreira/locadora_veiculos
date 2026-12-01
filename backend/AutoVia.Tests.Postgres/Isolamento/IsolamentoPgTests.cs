using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Isolamento
{
    /// <summary>
    /// Matriz de isolamento por locadora (PostgreSQL real). Com o token de funcionario da locadora B, cada rota que
    /// recebe o id de um registro da locadora A responde 404, ou a lista de B nao traz nada da A. Os registros da A
    /// (venda, veiculo, locacao, ordem de manutencao e cobranca) sao criados pela propria API e pelo DbContext.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class IsolamentoPgTests
    {
        /// <summary>CPF de apoio do gestor de frota da locadora B.</summary>
        public const string CpfGestorB = "00000000191";

        /// <summary>CPF de apoio do financeiro da locadora B.</summary>
        public const string CpfFinanceiroB = "00000000353";

        /// <summary>CPF de apoio do atendente da locadora B.</summary>
        public const string CpfAtendenteB = "00000000434";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Token da locadora B contra os ids da locadora A: 404 em cada rota por id e nenhuma linha da A nas listas da B.</summary>
        [FatoPostgres]
        public async Task TokensDaLocadoraB_NaoAlcancamRegistrosDaA()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenVendedorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenGestorA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfGestorA, Semente.SenhaDeTeste);

            string tokenVendedorB = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorB, Semente.SenhaDeTeste);
            string tokenGestorB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfGestorB, CargoFuncionario.GESTOR_FROTA);
            string tokenFinanceiroB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfFinanceiroB, CargoFuncionario.FINANCEIRO);
            string tokenAtendenteB = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfAtendenteB, CargoFuncionario.ATENDENTE);

            int idVeiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(8000), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idPropostaA = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculoA, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage criada = await AuxiliaresVenda.EfetivarAsync(http, tokenVendedorA, idPropostaA, null);
            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
            int idVendaA = await AuxiliaresVenda.IdDaVendaAsync(criada);

            int idVeiculoAManutencao = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(8001), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            using HttpResponseMessage ordemAberta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/manutencoes", tokenGestorA, new
            {
                idVeiculo = idVeiculoAManutencao,
                tipo = "CORRETIVA",
                oficina = "Oficina Alfa",
                descricao = "Revisao",
                dataEntrada = "2026-11-20"
            });
            Assert.Equal(HttpStatusCode.Created, ordemAberta.StatusCode);
            int idOrdemA = (await ClienteHttp.LerJsonAsync(ordemAberta)).GetProperty("idManutencao").GetInt32();

            int idLocacaoA = await FinanceiroPgTests.CriarLocacaoAsync(cenario, mundo.IdLocadoraA, 61, mundo.IdClienteA1, mundo.IdVendedorA);
            int idCobrancaA = await FinanceiroPgTests.CriarPagamentoAsync(cenario, idLocacaoA, TipoPagamento.DIARIA, StatusPagamento.PENDENTE, new DateOnly(2026, 12, 5), null, 330m);

            using HttpResponseMessage vendaAlheia = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/vendas/" + idVendaA, tokenVendedorB, null);
            Assert.Equal(HttpStatusCode.NotFound, vendaAlheia.StatusCode);

            using HttpResponseMessage documentacaoAlheia = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenVendedorB, idVendaA, AuxiliaresVenda.EstagioEmTransferencia);
            Assert.Equal(HttpStatusCode.NotFound, documentacaoAlheia.StatusCode);

            using HttpResponseMessage efetivacaoAlheia = await AuxiliaresVenda.EfetivarAsync(http, tokenVendedorB, idPropostaA, null);
            Assert.Equal(HttpStatusCode.NotFound, efetivacaoAlheia.StatusCode);

            Assert.False(await ContemIdNaListaAsync(http, tokenVendedorB, "/api/vendas/negociacoes?pagina=1&tamanhoPagina=100", "idPropostaCompra", idPropostaA));

            using HttpResponseMessage veiculoAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/veiculos/" + idVeiculoA, tokenGestorB, null);
            Assert.Equal(HttpStatusCode.NotFound, veiculoAlheio.StatusCode);

            using HttpResponseMessage statusAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, "/api/veiculos/" + idVeiculoA + "/status", tokenGestorB, new { status = "MANUTENCAO" });
            Assert.Equal(HttpStatusCode.NotFound, statusAlheio.StatusCode);

            using HttpResponseMessage locacaoAlheia = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, "/api/locacoes/" + idLocacaoA, tokenAtendenteB, null);
            Assert.Equal(HttpStatusCode.NotFound, locacaoAlheia.StatusCode);

            using HttpResponseMessage encerramentoAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, "/api/manutencoes/" + idOrdemA + "/encerrar", tokenGestorB, new { kmAtual = 30500, dataSaida = "2026-11-25", custo = 10m });
            Assert.Equal(HttpStatusCode.NotFound, encerramentoAlheio.StatusCode);

            Assert.False(await ContemIdNaListaAsync(http, tokenGestorB, "/api/manutencoes", "idManutencao", idOrdemA));

            using HttpResponseMessage baixaAlheia = await ClienteHttp.EnviarAsync(http, HttpMethod.Patch, "/api/pagamentos/" + idCobrancaA + "/baixa", tokenFinanceiroB, new { forma = "DINHEIRO", confirmarBaixaComPixGerado = false });
            Assert.Equal(HttpStatusCode.NotFound, baixaAlheia.StatusCode);

            using HttpResponseMessage pixAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, "/api/pagamentos/" + idCobrancaA + "/pix", tokenFinanceiroB, null);
            Assert.Equal(HttpStatusCode.NotFound, pixAlheio.StatusCode);

            Assert.Null(await cenario.ConsultarEscalarAsync<string>("SELECT id_transacao FROM pagamento WHERE id_pagamento = @p", new NpgsqlParameter("p", idCobrancaA)));
            Assert.Equal(StatusPagamento.PENDENTE.ToString(), await cenario.ConsultarEscalarAsync<string>("SELECT status FROM pagamento WHERE id_pagamento = @p", new NpgsqlParameter("p", idCobrancaA)));
        }

        /// <summary>Verdadeiro quando a lista paginada (campo itens) traz um registro com o id informado na propriedade indicada.</summary>
        private static async Task<bool> ContemIdNaListaAsync(HttpClient http, string token, string url, string propriedadeId, int idProcurado)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            foreach (JsonElement item in json.GetProperty("itens").EnumerateArray())
            {
                if (item.TryGetProperty(propriedadeId, out JsonElement valor) && valor.GetInt32() == idProcurado)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
