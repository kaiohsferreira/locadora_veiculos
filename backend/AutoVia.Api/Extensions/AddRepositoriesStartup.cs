using AutoVia.Infrastructure.Repositories;
using AutoVia.Integrations.Interfaces;
using AutoVia.Core.RepositoriesInterface;
using Microsoft.Extensions.DependencyInjection;

namespace AutoVia.Api.Extensions
{
    public static class AddRepositoriesStartup
    {
        /// <summary>
        /// Registro dos repositorios (Scoped: um por requisicao, junto com o DbContext).
        /// Cada modulo acrescenta aqui: services.AddScoped&lt;IVeiculoRepository, VeiculoRepository&gt;();
        /// </summary>
        public static IServiceCollection AddRepositories(this IServiceCollection services)
        {
            // --- Biblioteca de integracoes ---
            services.AddScoped<IIntegrationRepository, IntegrationRepository>();

            // --- Modulos (Prompt 3) ---
            services.AddScoped<ICategoriaRepository, CategoriaRepository>();
            services.AddScoped<IPlataformaLocadoraRepository, PlataformaLocadoraRepository>();
            services.AddScoped<IPlataformaUsuarioRepository, PlataformaUsuarioRepository>();
            services.AddScoped<IPlataformaAluguelRepository, PlataformaAluguelRepository>();
            services.AddScoped<IPlataformaVendaRepository, PlataformaVendaRepository>();
            services.AddScoped<IPlataformaVisaoGeralRepository, PlataformaVisaoGeralRepository>();

            // --- Fotos do veiculo (Scoped: um repositorio por requisicao, junto com o DbContext) ---
            services.AddScoped<IVeiculoFotoRepository, VeiculoFotoRepository>();

            // --- Cliente ---
            services.AddScoped<IClienteRepository, ClienteRepository>();
            services.AddScoped<IClienteLocadoraRepository, ClienteLocadoraRepository>();
            // Documentos do cliente (RF-08): Scoped, junto com o DbContext.
            services.AddScoped<IClienteDocumentoRepository, ClienteDocumentoRepository>();

            // --- Locadora (cadastro publico, P10-BE-01) ---
            services.AddScoped<IEmpresaRepository, EmpresaRepository>();

            // --- Equipe da locadora (P10-BE-03) ---
            services.AddScoped<IFuncionarioRepository, FuncionarioRepository>();

            // --- Veiculo (SEAM: base comum das tarefas P1-BE-02 e P1-BE-03) ---
            services.AddScoped<IVeiculoRepository, VeiculoRepository>();

            // --- Painel da locadora (visao geral, P11-BE-01 e P11-BE-02) ---
            services.AddScoped<IPainelRepository, PainelRepository>();
            services.AddScoped<IPainelFinanceiroRepository, PainelFinanceiroRepository>();
            services.AddScoped<IResultadoFrotaRepository, ResultadoFrotaRepository>();

            // --- Reserva ---
            services.AddScoped<IReservaRepository, ReservaRepository>();

            // --- Proposta de compra (P6-BE-02) ---
            services.AddScoped<IPropostaCompraRepository, PropostaCompraRepository>();

            // --- Painel operacional ---
            services.AddScoped<IPainelOperacionalRepository, PainelOperacionalRepository>();

            // --- Locacao ---
            services.AddScoped<ILocacaoRepository, LocacaoRepository>();
            services.AddScoped<IMultasLocacaoRepository, MultasLocacaoRepository>();
            services.AddScoped<IVistoriaRepository, VistoriaRepository>();
            services.AddScoped<IContratoLocacaoRepository, ContratoLocacaoRepository>();
            services.AddScoped<IAvariaRepository, AvariaRepository>();
            services.AddScoped<IAvariaPaginacaoRepository>(provider => (IAvariaPaginacaoRepository)provider.GetRequiredService<IAvariaRepository>());

            // --- Autenticacao ---
            services.AddScoped<IAutenticacaoRepository, AutenticacaoRepository>();

            // --- Seguros (P9-BE-01) ---
            services.AddScoped<ISeguroRepository, SeguroRepository>();

            // --- Sinistros (P9-BE-02 e P9-BE-03) ---
            services.AddScoped<ISinistroRepository, SinistroRepository>();

            // --- Venda de seminovo (P6-BE-03 e P6-BE-04) ---
            services.AddScoped<IVendaRepository, VendaRepository>();

            // --- Manutencao (P8-BE-01, P8-BE-02 e P8-BE-03) ---
            services.AddScoped<IManutencaoRepository, ManutencaoRepository>();

            // --- Cobranca da locadora e do cliente (RF-31 e RF-36) ---
            services.AddScoped<IPagamentoRepository, PagamentoRepository>();

            // --- Vistoria de saida e cobrancas extras (semana 2 do Eduardo) ---
            services.AddScoped<IVistoriaSaidaRepository, VistoriaSaidaRepository>();

            services.AddScoped<ICobrancasExtrasRepository, CobrancasExtrasRepository>();
            return services;
        }
    }
}
