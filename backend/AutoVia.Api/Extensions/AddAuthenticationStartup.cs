using AutoVia.Api.Authorization;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Policy;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using System;
using System.Security.Claims;
using System.Text;
using System.Threading.Tasks;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Autenticacao JWT (Bearer, HS256), politicas Funcionario e Cliente, FallbackPolicy
    /// (usuario autenticado) e resposta 401/403 em ProblemDetails. A configuracao JWT e
    /// lida como opcao e validada na subida do host (ValidateOnStart): sem chave com 32
    /// caracteres ou sem emissor/audiencia, a API nao sobe com ErroConfiguracaoJwt. A cada
    /// token validado, a sessao e conferida no ISessaoService (conta ativa e versao sv atual).
    /// </summary>
    public static class AddAuthenticationStartup
    {
        /// <summary>Registra o JWT Bearer, a conferencia de sessao, as politicas de autorizacao e o handler de 401/403 em problem+json.</summary>
        public static IServiceCollection AddAuthenticationJwt(this IServiceCollection services, IConfiguration configuration)
        {
            // Opcoes lidas por IOptions: a leitura acontece quando o host sobe, com toda a configuracao ja aplicada.
            services.AddOptions<JwtOptions>()
                .Bind(configuration.GetSection(ConstantsValues.SecaoJwt))
                .Validate(ConfiguracaoJwtValida, string.Format(ConstantsMessage.ErroConfiguracaoJwt, ConstantsValues.TamanhoMinimoJwtChave))
                .Validate(ExpiracaoLembrarValida, ConstantsMessage.ErroConfiguracaoSessao)
                .ValidateOnStart();

            services.AddOptions<SessaoOptions>()
                .Bind(configuration.GetSection(ConstantsValues.SecaoSessao))
                .Validate(SessaoValida, ConstantsMessage.ErroConfiguracaoSessao)
                .ValidateOnStart();

            services.AddOptions<AdminInicialOptions>()
                .Bind(configuration.GetSection(ConstantsValues.SecaoAdminInicial));

            services.AddSingleton<JwtOptions>(provedor => provedor.GetRequiredService<IOptions<JwtOptions>>().Value);
            services.AddSingleton<SessaoOptions>(provedor => provedor.GetRequiredService<IOptions<SessaoOptions>>().Value);
            services.AddSingleton<AdminInicialOptions>(provedor => provedor.GetRequiredService<IOptions<AdminInicialOptions>>().Value);

            services
                .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer();

            services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
                .Configure<IOptions<JwtOptions>>((options, opcoes) => ConfigurarJwtBearer(options, opcoes.Value));

            services.AddAuthorization(options =>
            {
                options.AddPolicy(ConstantsValues.PoliticaFuncionario, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                });

                options.AddPolicy(ConstantsValues.PoliticaCliente, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.CLIENTE));
                });

                // Politicas por empresa (v3): a regra le o IContextoEmpresa, preenchido com os dados do banco.
                // Politicas por empresa em uso: Administrador (EquipeController), Operadora (CategoriaController),
                // VerificadorCadastro (ClienteController) e GestorFrota (VeiculoController, troca manual de status).
                options.AddPolicy(ConstantsValues.PoliticaAdministrador, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoAdministrador());
                });

                options.AddPolicy(ConstantsValues.PoliticaOperadora, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoOperadora());
                });

                // Equipe da plataforma (consulta, telas padrao, lista de locadoras): funcionario AUTOVIA de empresa operadora, qualquer cargo.
                options.AddPolicy(ConstantsValues.PoliticaEquipePlataforma, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoEquipePlataforma());
                });

                // Verificacao do cadastro do cliente pela locadora (T-BE-06): ATENDENTE ou ADMINISTRADOR da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaVerificadorCadastro, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoVerificadorCadastro());
                });

                // Troca manual de status do veiculo (P1-BE-04): GESTOR_FROTA ou ADMINISTRADOR da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaGestorFrota, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoGestorFrota());
                });

                // Cobranca da locadora (RF-31): FINANCEIRO ou ADMINISTRADOR da locadora do contexto (IContextoEmpresa.PodeVerValores).
                options.AddPolicy(ConstantsValues.PoliticaFinanceiro, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoFinanceiro());
                });

                // Simulacao e apuracao das cobrancas extras (mudanca B3, 24/11/2026): ATENDENTE ou ADMINISTRADOR da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaApuradorCobrancasExtras, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoApuradorCobrancasExtras());
                });

                // Encerramento da locacao (P5-BE-04, D6): ATENDENTE ou ADMINISTRADOR da locadora do contexto (cargo lido do banco).
                options.AddPolicy(ConstantsValues.PoliticaEncerramentoLocacao, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoEncerramentoLocacao());
                });

                // Abertura da locacao (decisao 4 de 24/11/2026): com caucao exigida, ATENDENTE ou ADMINISTRADOR da locadora do
                // contexto; sem caucao exigida, qualquer funcionario (RF-17 como hoje). Aplicada so na acao do POST.
                options.AddPolicy(ConstantsValues.PoliticaAberturaLocacao, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoAberturaLocacao());
                });

                // Contrato digital da locacao (contrato-locacao v5, RF-21): ATENDENTE ou ADMINISTRADOR da locadora do contexto (cargo lido do banco).
                options.AddPolicy(ConstantsValues.PoliticaContratoLocacao, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoContratoLocacao());
                });

                // Venda de seminovo (M1, 30/11/2026): operar (efetivar e mudar o estagio) so VENDEDOR ou ADMINISTRADOR da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaOperadorVendas, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoOperadorVendas());
                });

                // Venda de seminovo (M1, 30/11/2026): ler (lista, resumo e detalhe) VENDEDOR, ADMINISTRADOR ou FINANCEIRO da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaLeituraVendas, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoLeituraVendas());
                });

                // Sinistros e leitura das apolices (Z7, 30/11/2026): ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR da locadora do contexto.
                options.AddPolicy(ConstantsValues.PoliticaAcessoSeguros, policy =>
                {
                    policy.RequireAuthenticatedUser();
                    policy.RequireRole(nameof(PerfilUsuario.FUNCIONARIO));
                    policy.AddRequirements(new RequisitoAcessoSeguros());
                });

                // Rota sem nenhuma declaracao exige usuario autenticado (o teste de guarda AutorizacaoRotasTests reprova rota sem declaracao).
                options.FallbackPolicy = new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .Build();
            });

            services.AddSingleton<IAuthorizationMiddlewareResultHandler, ProblemDetailsAuthorizationResultHandler>();

            // Handlers das politicas por empresa: Scoped, porque leem o IContextoEmpresa da requisicao.
            services.AddScoped<IAuthorizationHandler, AutorizacaoAdministradorHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoOperadoraHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoEquipePlataformaHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoVerificadorCadastroHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoGestorFrotaHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoFinanceiroHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoEncerramentoLocacaoHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoApuradorCobrancasExtrasHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoAberturaLocacaoHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoContratoLocacaoHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoOperadorVendasHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoLeituraVendasHandler>();
            services.AddScoped<IAuthorizationHandler, AutorizacaoAcessoSegurosHandler>();

            return services;
        }

        /// <summary>Regras de validacao da configuracao JWT: chave com no minimo 32 caracteres, emissor, audiencia e validade positiva.</summary>
        private static bool ConfiguracaoJwtValida(JwtOptions jwt)
        {
            bool chaveValida = !string.IsNullOrWhiteSpace(jwt.Chave) && jwt.Chave.Length >= ConstantsValues.TamanhoMinimoJwtChave;
            bool emissorValido = !string.IsNullOrWhiteSpace(jwt.Emissor);
            bool audienciaValida = !string.IsNullOrWhiteSpace(jwt.Audiencia);
            bool expiracaoValida = jwt.ExpiracaoMinutos > 0;

            return chaveValida && emissorValido && audienciaValida && expiracaoValida;
        }

        /// <summary>Validade do "lembrar de mim" entre 1 e 90 dias (ErroConfiguracaoSessao na subida).</summary>
        private static bool ExpiracaoLembrarValida(JwtOptions jwt)
        {
            return jwt.ExpiracaoLembrarDias > 0 && jwt.ExpiracaoLembrarDias <= ConstantsValues.ExpiracaoLembrarDiasMaximo;
        }

        /// <summary>Tempo de cache da sessao entre 1 e 300 segundos (ErroConfiguracaoSessao na subida).</summary>
        private static bool SessaoValida(SessaoOptions sessao)
        {
            return sessao.CacheSegundos >= ConstantsValues.SessaoCacheSegundosMinimo
                && sessao.CacheSegundos <= ConstantsValues.SessaoCacheSegundosMaximo;
        }

        /// <summary>Parametros de validacao do token: assinatura HS256, emissor, audiencia, validade, tolerancia de relogio de 30 s e conferencia de sessao.</summary>
        private static void ConfigurarJwtBearer(JwtBearerOptions options, JwtOptions jwt)
        {
            // Mantem as claims do token com os nomes de ClaimTypes (sub vira NameIdentifier, role vira Role).
            options.MapInboundClaims = true;

            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = jwt.Emissor,
                ValidateAudience = true,
                ValidAudience = jwt.Audiencia,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Chave)),
                ValidAlgorithms = new string[] { SecurityAlgorithms.HmacSha256 },
                RequireSignedTokens = true,
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.FromSeconds(ConstantsValues.ToleranciaRelogioSegundos)
            };

            options.Events = new JwtBearerEvents
            {
                OnTokenValidated = ValidarSessaoAsync
            };
        }

        /// <summary>
        /// Conferencia de sessao depois da assinatura: sub numerico, role conhecida e sv presente, e
        /// ISessaoService confirma conta ativa e versao atual. Para FUNCIONARIO (v3), a claim emp e
        /// obrigatoria e precisa bater com a empresa do banco; o contexto de empresa e preenchido com os
        /// valores do banco. Para CLIENTE, o id conferido vai para o IContextoEmpresa (IdCliente) e a empresa fica zerada.
        /// Qualquer recusa ou excecao vira 401 (fail-closed).
        /// </summary>
        private static async Task ValidarSessaoAsync(TokenValidatedContext contexto)
        {
            try
            {
                ClaimsPrincipal? principal = contexto.Principal;
                string? idTexto = principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                string? perfilTexto = principal?.FindFirst(ClaimTypes.Role)?.Value;
                string? versaoSessao = principal?.FindFirst(ConstantsValues.ClaimVersaoSessao)?.Value;

                bool idValido = int.TryParse(idTexto, out int idUsuario);
                bool perfilValido = Enum.TryParse<PerfilUsuario>(perfilTexto, out PerfilUsuario perfil) && Enum.IsDefined<PerfilUsuario>(perfil);

                if (!idValido || !perfilValido || string.IsNullOrWhiteSpace(versaoSessao))
                {
                    contexto.Fail(ConstantsMessage.ErroSessaoInvalida);
                    return;
                }

                int? idEmpresaToken = null;

                if (perfil == PerfilUsuario.FUNCIONARIO)
                {
                    idEmpresaToken = LerEmpresaDoToken(principal);

                    if (!idEmpresaToken.HasValue)
                    {
                        contexto.Fail(ConstantsMessage.ErroSessaoInvalida);
                        return;
                    }
                }

                ISessaoService sessaoService = contexto.HttpContext.RequestServices.GetRequiredService<ISessaoService>();
                bool sessaoValida = await sessaoService.SessaoValidaAsync(perfil, idUsuario, versaoSessao);

                if (!sessaoValida)
                {
                    contexto.Fail(ConstantsMessage.ErroSessaoInvalida);
                    return;
                }

                if (perfil == PerfilUsuario.FUNCIONARIO)
                {
                    bool contextoDefinido = await DefinirContextoFuncionarioAsync(contexto, sessaoService, idUsuario, idEmpresaToken);

                    if (!contextoDefinido)
                    {
                        contexto.Fail(ConstantsMessage.ErroSessaoInvalida);
                    }
                }
                else if (perfil == PerfilUsuario.CLIENTE)
                {
                    // SessaoValidaAsync acabou de conferir no banco que a conta do cliente esta ativa; o id vai para o contexto.
                    IContextoEmpresa contextoEmpresa = contexto.HttpContext.RequestServices.GetRequiredService<IContextoEmpresa>();
                    contextoEmpresa.DefinirCliente(idUsuario);
                }
            }
            catch (Exception ex)
            {
                contexto.Fail(ConstantsMessage.ErroValidarSessao);

                ILogService? logService = contexto.HttpContext.RequestServices.GetService<ILogService>();
                logService?.Write(ex, ConstantsMessage.ErroValidarSessao, nameof(AddAuthenticationStartup));
            }
        }

        /// <summary>Le a claim emp do token de funcionario. Nulo quando ausente ou quando nao e um id positivo.</summary>
        private static int? LerEmpresaDoToken(ClaimsPrincipal? principal)
        {
            string? empresaTexto = principal?.FindFirst(ConstantsValues.ClaimEmpresa)?.Value;
            bool empresaValida = int.TryParse(empresaTexto, out int idEmpresa) && idEmpresa > 0;

            return empresaValida ? (int?)idEmpresa : null;
        }

        /// <summary>
        /// Confere a conta do funcionario no banco (via cache da sessao): ativa, com cargo, e com a empresa
        /// igual a da claim emp. Se conferir, preenche o IContextoEmpresa com os valores do banco. Devolve false se recusar.
        /// </summary>
        private static async Task<bool> DefinirContextoFuncionarioAsync(TokenValidatedContext contexto, ISessaoService sessaoService, int idUsuario, int? idEmpresaToken)
        {
            SessaoSituacaoVO situacao = await sessaoService.ObterSituacaoAsync(PerfilUsuario.FUNCIONARIO, idUsuario);

            bool conferido = situacao.Ativo
                && situacao.Cargo.HasValue
                && situacao.IdEmpresa.HasValue
                && situacao.IdEmpresa == idEmpresaToken;

            if (!conferido)
            {
                return false;
            }

            IContextoEmpresa contextoEmpresa = contexto.HttpContext.RequestServices.GetRequiredService<IContextoEmpresa>();
            contextoEmpresa.Definir(situacao.IdEmpresa!.Value, idUsuario, situacao.Cargo!.Value, situacao.EmpresaOperadora, situacao.Tipo ?? TipoFuncionario.LOCADORA);

            return true;
        }
    }
}
