using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Integrations.Communication.Caucao;
using AutoVia.Integrations.Helpers.Caucao;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Globalization;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 14: o cartao da retirada (sem o atributo de consulta) nao devolve dado da locadora A para a equipe e nao consulta o gateway
    /// de caucao. O gateway e um falso que conta as chamadas, trocado so nesta prova (sem mudar o Arcabouco).
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaCartaoPgTests
    {
        /// <summary>Rota do cartao da retirada.</summary>
        public const string RotaCartaoRetirada = "/api/locacoes/retirada/{0}/cartao";

        /// <summary>Chave da configuracao que torna a caucao exigida (exigida = valor maior que zero).</summary>
        public const string ChaveValorCaucao = "Pagamentos:ValorCaucao";

        /// <summary>Valor da caucao usado nas provas: exige caucao, como a operacao real.</summary>
        public const string ValorCaucaoExigido = "150.00";

        /// <summary>Chave publica falsa que o gateway devolve: se ela aparecer na resposta, o cartao consultou o gateway.</summary>
        public const string ChavePublicaFalsa = "CHAVE-FALSA-PROVA-14";

        /// <summary>Mensagem quando a equipe recebe o cartao da reserva de A.</summary>
        public const string MensagemCartaoDeAParaEquipe = "A equipe recebeu o cartao da reserva de A: ";

        /// <summary>Mensagem quando o gateway foi consultado pela equipe.</summary>
        public const string MensagemGatewayConsultadoPelaEquipe = "A equipe consultou o gateway de caucao: ";

        /// <summary>Controle positivo: o administrador de A (dono da reserva) chega ao gateway, para provar que o falso conta.</summary>
        public const string MensagemControleSemGateway = "Controle: o administrador de A nao chegou ao gateway do cartao: ";

        [FatoPostgres]
        public async Task CartaoDaRetirada_ParaAEquipe_NaoDevolveDadoDeA_NemConsultaOGateway()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            ContadorCaucaoFalso falso = new ContadorCaucaoFalso();
            HttpClient http = cenario.Fabrica.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration(configuracao => configuracao.AddInMemoryCollection(new Dictionary<string, string?> { { ChaveValorCaucao, ValorCaucaoExigido } })).ConfigureServices(servicos =>
            {
                servicos.RemoveAll<ICaucaoGateway>();
                servicos.AddSingleton<ICaucaoGateway>(falso);
            })).CreateClient();
            string rota = string.Format(CultureInfo.InvariantCulture, RotaCartaoRetirada, dados.A.IdReserva);

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                Veiculo veiculo = await db.Veiculos.IgnoreQueryFilters().SingleAsync(x => x.IdVeiculo == dados.A.IdVeiculoReserva);
                veiculo.Status = StatusVeiculo.RESERVADO;
                await db.SaveChangesAsync();
            }

            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            using HttpResponseMessage daEquipe = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, tokenEquipe, null);
            string corpoEquipe = await daEquipe.Content.ReadAsStringAsync();

            Assert.True(daEquipe.StatusCode == HttpStatusCode.NotFound, MensagemCartaoDeAParaEquipe + (int)daEquipe.StatusCode);
            Assert.False(corpoEquipe.Contains(ChavePublicaFalsa, StringComparison.Ordinal), MensagemCartaoDeAParaEquipe + "chave do gateway na resposta");
            Assert.Equal(0, falso.ChamadasConfiguracao);
        }

        /// <summary>Controle: com a mesma rota, o administrador de A chega ao gateway (o falso conta a chamada).</summary>
        [FatoPostgres]
        public async Task ControleDoFalso_AdministradorDeA_ChegaAoGateway()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            ContadorCaucaoFalso falso = new ContadorCaucaoFalso();
            HttpClient http = cenario.Fabrica.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration(configuracao => configuracao.AddInMemoryCollection(new Dictionary<string, string?> { { ChaveValorCaucao, ValorCaucaoExigido } })).ConfigureServices(servicos =>
            {
                servicos.RemoveAll<ICaucaoGateway>();
                servicos.AddSingleton<ICaucaoGateway>(falso);
            })).CreateClient();
            string rota = string.Format(CultureInfo.InvariantCulture, RotaCartaoRetirada, dados.A.IdReserva);

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                Veiculo veiculo = await db.Veiculos.IgnoreQueryFilters().SingleAsync(x => x.IdVeiculo == dados.A.IdVeiculoReserva);
                veiculo.Status = StatusVeiculo.RESERVADO;
                await db.SaveChangesAsync();
            }

            string tokenA = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);
            using HttpResponseMessage daA = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, rota, tokenA, null);
            string corpoA = await daA.Content.ReadAsStringAsync();

            Assert.True(falso.ChamadasConfiguracao == 1, MensagemControleSemGateway + "chamadas " + falso.ChamadasConfiguracao.ToString(CultureInfo.InvariantCulture) + " (status " + (int)daA.StatusCode + ": " + corpoA + ")");
        }

        /// <summary>Gateway falso de caucao: conta so a configuracao do cartao; as outras operacoes nao podem ser chamadas nesta prova.</summary>
        private sealed class ContadorCaucaoFalso : ICaucaoGateway
        {
            public int ChamadasConfiguracao { get; private set; }

            public Task<CaucaoConfiguracaoCartao> ObterConfiguracaoCartaoAsync(CancellationToken cancellationToken = default)
            {
                ChamadasConfiguracao++;

                return Task.FromResult(new CaucaoConfiguracaoCartao
                {
                    Provedor = "FALSO-PROVA-14",
                    ChavePublica = ChavePublicaFalsa,
                    ModoSimulacao = true
                });
            }

            public Task<CaucaoResultado> PreAutorizarAsync(CaucaoSolicitacao solicitacao, CancellationToken cancellationToken = default)
            {
                throw new NotSupportedException("Nao usado na prova 14.");
            }

            public Task<CaucaoResultado> ConsultarAsync(string identificadorProvedor, CancellationToken cancellationToken = default)
            {
                throw new NotSupportedException("Nao usado na prova 14.");
            }

            public Task<CaucaoResultado> CapturarAsync(string identificadorProvedor, decimal? valor = null, CancellationToken cancellationToken = default)
            {
                throw new NotSupportedException("Nao usado na prova 14.");
            }

            public Task<CaucaoResultado> CancelarAsync(string identificadorProvedor, CancellationToken cancellationToken = default)
            {
                throw new NotSupportedException("Nao usado na prova 14.");
            }
        }
    }
}
