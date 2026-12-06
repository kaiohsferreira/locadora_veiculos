using AutoVia.Api.Filters;
using AutoVia.Api.Middleware;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using System.Text.Json.Serialization;

namespace AutoVia.Api.Extensions
{
    public static class AddCustomResponseStartup
    {
        /// <summary>
        /// Controllers, JSON e formato de erro.
        /// - enums trafegam como texto ("DISPONIVEL"), igual ao banco;
        /// - todo erro sai como ProblemDetails (RFC 7807) com mensagem em portugues;
        /// - o FluentValidationActionFilter roda antes de cada action.
        /// </summary>
        public static IServiceCollection AddCustomResponse(this IServiceCollection services)
        {
            services
                .AddControllers(options =>
                {
                    options.Filters.AddService<FluentValidationActionFilter>();
                    // Recusa global de gravacao da equipe da plataforma (filtro de recurso: depois da politica, antes do model binding).
                    options.Filters.AddService<RecusarGravacaoDaPlataformaFilter>();
                    // Enum dos filtros da plataforma: so o nome exato do membro (antes do binder padrao, que aceita numero).
                    options.ModelBinderProviders.Insert(0, new EnumNomeExatoModelBinderProvider());
                })
                .AddJsonOptions(options =>
                {
                    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
                })
                .ConfigureApiBehaviorOptions(options =>
                {
                    // Erro de model binding (JSON malformado, tipo errado): mesmo
                    // formato ProblemDetails, com mensagens em portugues.
                    options.InvalidModelStateResponseFactory = context =>
                    {
                        Dictionary<string, string[]> errors = new Dictionary<string, string[]>();

                        foreach (KeyValuePair<string, ModelStateEntry> entry in context.ModelState)
                        {
                            if (entry.Value.Errors.Count == 0)
                                continue;

                            string field = string.IsNullOrWhiteSpace(entry.Key) ? "corpo" : entry.Key.TrimStart('$', '.');
                            errors[field] = new string[] { string.Format(ConstantsMessage.ErroCampoInvalido, field) };
                        }

                        ValidationProblemDetails problem = new ValidationProblemDetails(errors)
                        {
                            Title = ConstantsMessage.TituloErroValidacao,
                            Detail = ConstantsMessage.ErroRequisicaoInvalida,
                            Status = StatusCodes.Status400BadRequest,
                            Instance = context.HttpContext.Request.Path
                        };

                        ProblemDetailsWriter.PreencherTipoETraceId(problem, context.HttpContext, StatusCodes.Status400BadRequest);

                        BadRequestObjectResult result = new BadRequestObjectResult(problem);
                        result.ContentTypes.Add("application/problem+json");
                        return result;
                    };
                });

            services.AddProblemDetails();

            return services;
        }
    }
}
