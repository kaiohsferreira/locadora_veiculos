using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// Regras da venda em PostgreSQL real que nao dependem de corrida: isolamento por locadora (token de outra
    /// locadora da 404 e nao muda nada), veiculosAVenda por locadora (com a semente de cada caso), estagio da
    /// documentacao em sequencia e com salto invalido (409), e o log do erro chegando ao capturador.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class VendaRegrasPgTests
    {
        /// <summary>Rota de leitura do detalhe de uma venda.</summary>
        public const string RotaVendaPorId = "/api/vendas/";

        /// <summary>Consulta: estagio atual da documentacao de uma venda.</summary>
        public const string SqlEstagioDaVenda = "SELECT status_documentacao FROM venda WHERE id_venda = @v";

        /// <summary>Consulta: veiculos ativos de uma locadora com o status informado.</summary>
        public const string SqlVeiculosDaLocadoraComStatus = "SELECT COUNT(*) FROM veiculo WHERE id_empresa = @e AND status = @s AND disabled_at IS NULL";

        /// <summary>Quantidade de veiculos a venda esperada na locadora A (3 disponiveis com valor).</summary>
        public const long VeiculosAVendaLocadoraA = 3L;

        /// <summary>Quantidade de veiculos a venda esperada na locadora B (2 disponiveis com valor).</summary>
        public const long VeiculosAVendaLocadoraB = 2L;

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Token de outra locadora: efetivar, mudar o estagio e ler o detalhe dao 404, o log do 404 chega e a venda nao muda.</summary>
        [FatoPostgres]
        public async Task TokenDeOutraLocadora_DaNotFoundEmEfetivarMudarEstagioELerDetalhe()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenB = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorB, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(700), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            long logAntes = cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda);

            using (HttpResponseMessage efetivacaoAlheia = await AuxiliaresVenda.EfetivarAsync(http, tokenB, idProposta, null))
            {
                Assert.Equal(HttpStatusCode.NotFound, efetivacaoAlheia.StatusCode);
                string detalhe = await AuxiliaresVenda.DetalheDoProblemaAsync(efetivacaoAlheia);
                Assert.True(detalhe == ConstantsMessage.ErroPropostaNaoEncontrada || detalhe == ConstantsMessage.ErroVeiculoNaoEncontrado);
            }

            Assert.True(cenario.Fabrica.Log.ContarErrosComTexto(ConstantsMessage.ErroEfetivarVenda) > logAntes);
            Assert.Equal(0L, await AuxiliaresVenda.ContarAsync(cenario, "SELECT COUNT(*) FROM venda WHERE id_veiculo = @v", new NpgsqlParameter("v", idVeiculo)));

            using HttpResponseMessage vendaDaLocadoraA = await AuxiliaresVenda.EfetivarAsync(http, tokenA, idProposta, null);
            Assert.Equal(HttpStatusCode.Created, vendaDaLocadoraA.StatusCode);
            int idVenda = await AuxiliaresVenda.IdDaVendaAsync(vendaDaLocadoraA);

            using HttpResponseMessage estagioAlheio = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenB, idVenda, AuxiliaresVenda.EstagioEmTransferencia);
            Assert.Equal(HttpStatusCode.NotFound, estagioAlheio.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, await AuxiliaresVenda.DetalheDoProblemaAsync(estagioAlheio));
            Assert.Equal(AuxiliaresVenda.EstagioPendente, await cenario.ConsultarEscalarAsync<string>(SqlEstagioDaVenda, new NpgsqlParameter("v", idVenda)));

            using HttpResponseMessage detalheAlheio = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaVendaPorId + idVenda, tokenB, null);
            Assert.Equal(HttpStatusCode.NotFound, detalheAlheio.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, await AuxiliaresVenda.DetalheDoProblemaAsync(detalheAlheio));
        }

        /// <summary>veiculosAVenda por locadora: A tem 3 (sem os sem valor, em manutencao e desativados); B tem 2; sem locadora no contexto, 0.</summary>
        [FatoPostgres]
        public async Task VeiculosAVenda_PorLocadora_SemLocadoraDa0()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);
            string tokenB = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorB, Semente.SenhaDeTeste);

            for (int numero = 800; numero < 803; numero++)
            {
                await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(numero), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            }

            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(803), StatusVeiculo.DISPONIVEL, null);
            await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(804), StatusVeiculo.MANUTENCAO, AuxiliaresVenda.ValorVendaReferencia);
            int idDesativado = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(805), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            await cenario.ExecutarSqlAsync("UPDATE veiculo SET disabled_at = now() WHERE id_veiculo = @v", new NpgsqlParameter("v", idDesativado));

            for (int numero = 810; numero < 812; numero++)
            {
                await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, AuxiliaresVenda.Placa(numero), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            }

            Assert.Equal(VeiculosAVendaLocadoraA, await LerVeiculosAVendaPelaApiAsync(http, tokenA));
            Assert.Equal(VeiculosAVendaLocadoraB, await LerVeiculosAVendaPelaApiAsync(http, tokenB));

            await using AutoViaDbContext contextoDaA = cenario.CriarContextoDaLocadora(mundo.IdLocadoraA);
            VendaRepository repositorioDaA = new VendaRepository(contextoDaA, new LogService(NullLogger<LogService>.Instance));
            ResumoNegociacoesRegistro resumoDaA = await repositorioDaA.ResumoAsync(new DateOnly(2026, 11, 1));
            Assert.Equal(VeiculosAVendaLocadoraA, resumoDaA.VeiculosAVenda);
            Assert.Equal(await repositorioDaA.CountNegociacoesAsync(null), resumoDaA.QuantidadeTodas);
            Assert.Equal(await repositorioDaA.CountNegociacoesAsync(EtapaNegociacaoVenda.PROPOSTA_ENVIADA), resumoDaA.QuantidadePropostaEnviada);
            Assert.Equal(await repositorioDaA.CountNegociacoesAsync(EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE), resumoDaA.QuantidadeDocumentacaoPendente);
            Assert.Equal(await repositorioDaA.CountNegociacoesAsync(EtapaNegociacaoVenda.EM_TRANSFERENCIA), resumoDaA.QuantidadeEmTransferencia);
            Assert.Equal(await repositorioDaA.CountNegociacoesAsync(EtapaNegociacaoVenda.CONCLUIDA), resumoDaA.QuantidadeConcluida);

            await using AutoViaDbContext contextoSemLocadora = cenario.CriarContextoSemEscopo();
            VendaRepository repositorioSemLocadora = new VendaRepository(contextoSemLocadora, new LogService(NullLogger<LogService>.Instance));
            ResumoNegociacoesRegistro resumoSemLocadora = await repositorioSemLocadora.ResumoAsync(new DateOnly(2026, 11, 1));
            Assert.Equal(0L, resumoSemLocadora.VeiculosAVenda);
        }

        /// <summary>Estagio da documentacao em sequencia (PENDENTE, EM_TRANSFERENCIA, CONCLUIDA); salto invalido e volta dao 409 com a mensagem de transicao.</summary>
        [FatoPostgres]
        public async Task EstagioDaDocumentacaoEmSequenciaESaltoInvalidoDa409()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int idVeiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(900), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int idProposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, idVeiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage criada = await AuxiliaresVenda.EfetivarAsync(http, tokenA, idProposta, null);
            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
            int idVenda = await AuxiliaresVenda.IdDaVendaAsync(criada);

            using HttpResponseMessage saltoInicial = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenA, idVenda, AuxiliaresVenda.EstagioConcluida);
            Assert.Equal(HttpStatusCode.Conflict, saltoInicial.StatusCode);
            Assert.Equal(
                string.Format(ConstantsMessage.ErroVendaDocumentacaoTransicao, AuxiliaresVenda.EstagioPendente, AuxiliaresVenda.EstagioConcluida),
                await AuxiliaresVenda.DetalheDoProblemaAsync(saltoInicial));
            Assert.Equal(AuxiliaresVenda.EstagioPendente, await cenario.ConsultarEscalarAsync<string>(SqlEstagioDaVenda, new NpgsqlParameter("v", idVenda)));

            using HttpResponseMessage emTransferencia = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenA, idVenda, AuxiliaresVenda.EstagioEmTransferencia);
            Assert.Equal(HttpStatusCode.OK, emTransferencia.StatusCode);
            Assert.Equal(AuxiliaresVenda.EstagioEmTransferencia, await EstagioDaRespostaAsync(emTransferencia));

            using HttpResponseMessage concluida = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenA, idVenda, AuxiliaresVenda.EstagioConcluida);
            Assert.Equal(HttpStatusCode.OK, concluida.StatusCode);
            Assert.Equal(AuxiliaresVenda.EstagioConcluida, await EstagioDaRespostaAsync(concluida));

            using HttpResponseMessage voltaParaTransferencia = await AuxiliaresVenda.AvancarDocumentacaoAsync(http, tokenA, idVenda, AuxiliaresVenda.EstagioEmTransferencia);
            Assert.Equal(HttpStatusCode.Conflict, voltaParaTransferencia.StatusCode);
            Assert.Equal(
                string.Format(ConstantsMessage.ErroVendaDocumentacaoTransicao, AuxiliaresVenda.EstagioConcluida, AuxiliaresVenda.EstagioEmTransferencia),
                await AuxiliaresVenda.DetalheDoProblemaAsync(voltaParaTransferencia));

            Assert.Equal(AuxiliaresVenda.EstagioConcluida, await cenario.ConsultarEscalarAsync<string>(SqlEstagioDaVenda, new NpgsqlParameter("v", idVenda)));
        }

        /// <summary>Le veiculosAVenda do resumo dos cartoes com o token informado.</summary>
        private static async Task<long> LerVeiculosAVendaPelaApiAsync(HttpClient http, string token)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, AuxiliaresVenda.RotaResumoNegociacoes, token, null);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return json.GetProperty(AuxiliaresVenda.PropriedadeVeiculosAVenda).GetInt64();
        }

        /// <summary>Le o estagio da documentacao da resposta da venda.</summary>
        private static async Task<string> EstagioDaRespostaAsync(HttpResponseMessage resposta)
        {
            JsonElement json = await ClienteHttp.LerJsonAsync(resposta);

            return json.GetProperty(AuxiliaresVenda.PropriedadeStatusDocumentacao).GetString() ?? string.Empty;
        }
    }
}
