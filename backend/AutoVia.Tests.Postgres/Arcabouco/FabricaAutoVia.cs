using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using System.Security.Cryptography;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Servidor da API em memoria, ligado a UM banco de teste do PostgreSQL real.
    /// Troca explicitamente o DbContextOptions (a conexao vem daqui, nao da configuracao), aponta o conteudo para uma
    /// pasta vazia (nenhum appsettings e lido), roda em Development (o provedor de PIX de mentira exige), troca o relogio
    /// por um avancavel e o armazenamento por um de mentira, e captura o log real do ILogService.
    /// </summary>
    public sealed class FabricaAutoVia : WebApplicationFactory<Program>
    {
        private readonly string _conexao;
        private readonly string _pastaVazia;

        /// <summary>Cria a fabrica do banco informado, com o relogio na data inicial.</summary>
        public FabricaAutoVia(string nomeBanco, DateTime agoraInicial, bool provedorPixDeMentira = false, bool identificadorUnicoPorChamada = false)
        {
            NomeBanco = nomeBanco;
            _conexao = ConfiguracaoPostgres.MontarConexaoDoBanco(nomeBanco);
            _pastaVazia = Path.Combine(Path.GetTempPath(), "autovia-pg-conteudo-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(_pastaVazia);
            ChaveJwt = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
            Relogio = new RelogioAvancavel(agoraInicial);
            ProvedorPix = provedorPixDeMentira ? new ProvedorPixDeMentiraUnico(Relogio, identificadorUnicoPorChamada) : null;
        }

        /// <summary>Nome do banco de teste ligado a esta fabrica.</summary>
        public string NomeBanco { get; }

        /// <summary>Captura do log real: os testes conferem se a mensagem chegou ao destino.</summary>
        public CapturaLog Log { get; } = new CapturaLog();

        /// <summary>Relogio controlado pelo teste.</summary>
        public RelogioAvancavel Relogio { get; }

        /// <summary>Provedor de PIX com identificador unico por chamada (so quando o cenario pede); nulo no padrao FAKE.</summary>
        public ProvedorPixDeMentiraUnico? ProvedorPix { get; }

        /// <summary>Armazenamento de mentira (nenhum bucket e nenhum disco).</summary>
        public FakeArmazenamentoGateway Armazenamento { get; } = new FakeArmazenamentoGateway();

        /// <summary>Chave JWT desta instancia (segredo de teste, gerado a cada fabrica).</summary>
        public string ChaveJwt { get; }

        /// <summary>Configura o host: ambiente, conteudo vazio, log capturado, configuracao de teste e servicos trocados.</summary>
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment(ConfiguracaoDeTeste.AmbienteDesenvolvimento);
            builder.UseContentRoot(_pastaVazia);
            builder.ConfigureLogging(logging => logging.AddProvider(Log));

            builder.ConfigureAppConfiguration((contexto, configuracao) =>
            {
                configuracao.AddInMemoryCollection(ConfiguracaoDeTeste.Valores(_conexao, ChaveJwt));
            });

            builder.ConfigureTestServices(services =>
            {
                TrocarContextoDeBanco(services);

                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(Relogio);

                if (ProvedorPix != null)
                {
                    services.RemoveAll<IPixProvider>();
                    services.AddScoped<IPixProvider>(provedor => ProvedorPix);
                }

                services.RemoveAll<IArmazenamentoGateway>();
                services.AddSingleton<IArmazenamentoGateway>(Armazenamento);
            });
        }

        /// <summary>
        /// Apaga as opcoes do EF registradas pela API e registra o AutoViaDbContext com a conexao DESTE banco de teste.
        /// Assim a conexao nao depende da configuracao lida pelo host.
        /// </summary>
        private void TrocarContextoDeBanco(IServiceCollection services)
        {
            services.RemoveAll<IDbContextOptionsConfiguration<AutoViaDbContext>>();
            services.RemoveAll<DbContextOptions<AutoViaDbContext>>();
            services.RemoveAll<DbContextOptions>();

            services.AddDbContext<AutoViaDbContext>(opcoes =>
            {
                opcoes.UseNpgsql(_conexao, npgsql => npgsql.MigrationsAssembly(BancosPostgres.AssemblyDeMigrations));
            });
        }

        /// <summary>Apaga a pasta de conteudo vazia criada para esta fabrica.</summary>
        protected override void Dispose(bool disposing)
        {
            base.Dispose(disposing);

            if (disposing && Directory.Exists(_pastaVazia))
            {
                Directory.Delete(_pastaVazia, true);
            }
        }
    }
}
