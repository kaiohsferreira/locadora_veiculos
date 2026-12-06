using AutoVia.Api.Extensions;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Net.Http.Headers;
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Filtro da consulta da plataforma (criado por ConsultaDaPlataformaAttribute). Dois momentos:
    /// (1) RECURSO, antes do model binding: para a equipe, aplica o no-store e a cota TetoConsultaPadrao (quatro janelas; recusa 429 e nao gasta).
    /// (2) ACAO, depois do FluentValidation: le o filtro de locadora (IFiltroPorLocadora.IdLocadora ou o parametro idLocadora).
    /// idLocadora menor que 1 vira 400. Quem nao e da equipe que envia idLocadora recebe 403 e um registro so com ids. A equipe liga
    /// DefinirVisaoPlataforma com o filtro lido e, depois que a acao roda sem excecao, registra a leitura (operador, rota com nome
    /// fixo, TODAS ou o id, e o numero de itens). Nunca registra dado pessoal. Quem nao e da equipe e sem filtro recebe a resposta de hoje.
    /// </summary>
    public sealed class FiltroConsultaDaPlataformaFilter : IAsyncResourceFilter, IAsyncActionFilter
    {
        private readonly TetoConsultaPadrao _teto;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public FiltroConsultaDaPlataformaFilter(TetoConsultaPadrao teto, IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _teto = teto;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>
        /// Para a equipe: no-store e cota da consulta padrao (429 na recusa, sem executar a acao). O no-store tambem sobrevive
        /// ao escritor de erro: o callback de OnStarting regrava o cabecalho depois do Clear() dele, entao o 404, o 429, o 400 e o 500 saem com no-store.
        /// </summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                if (_contextoEmpresa.EquipeSuporteAutovia)
                {
                    context.HttpContext.Response.Headers[HeaderNames.CacheControl] = ConstantsValues.CacheControlSemArmazenamento;

                    context.HttpContext.Response.OnStarting(() =>
                    {
                        context.HttpContext.Response.Headers[HeaderNames.CacheControl] = ConstantsValues.CacheControlSemArmazenamento;
                        return Task.CompletedTask;
                    });

                    string chaveFuncionario = ConstantsValues.PrefixoChaveOperadorPessoas + _contextoEmpresa.IdFuncionario.ToString(CultureInfo.InvariantCulture);
                    string chaveEmpresa = ConstantsValues.PrefixoChaveEmpresaOperadora + _contextoEmpresa.IdEmpresa.ToString(CultureInfo.InvariantCulture);

                    string? tetoRecusado = _teto.TentarConsulta(chaveFuncionario, chaveEmpresa);

                    if (tetoRecusado != null)
                    {
                        _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, _contextoEmpresa.IdFuncionario, tetoRecusado), GetType().ToString());

                        throw new LimiteExcedidoException(ConstantsMessage.ErroLimiteRequisicoes);
                    }
                }
            }
            catch (LimiteExcedidoException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaTelas, GetType().ToString());
                throw;
            }

            await next();
        }

        /// <summary>Valida o filtro de locadora, liga a visao da equipe e registra a leitura quando a acao termina sem excecao.</summary>
        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            bool equipe = false;
            int? idLocadora = null;

            try
            {
                idLocadora = LerIdLocadora(context.ActionArguments);

                if (idLocadora.HasValue && idLocadora.Value < 1)
                {
                    List<ValidationFailure> falhas = new List<ValidationFailure>
                    {
                        new ValidationFailure(ConstantsValues.NomeParametroIdLocadora, ConstantsMessage.ErroIdLocadoraInvalido)
                    };

                    throw new ValidationException(falhas);
                }

                equipe = _contextoEmpresa.EquipeSuporteAutovia;

                if (!equipe && idLocadora.HasValue)
                {
                    _logService.WriteInfo(string.Format(ConstantsMessage.LogFiltroLocadoraRecusado, _contextoEmpresa.IdFuncionario, NomeDaRota(context), idLocadora.Value.ToString(CultureInfo.InvariantCulture)), GetType().ToString());

                    throw new AcessoNegadoException(ConstantsMessage.ErroFiltroLocadoraSemPermissao);
                }

                if (equipe)
                {
                    _contextoEmpresa.DefinirVisaoPlataforma(idLocadora);
                }
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (AcessoNegadoException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaTelas, GetType().ToString());
                throw;
            }

            ActionExecutedContext executado = await next();

            if (equipe && executado.Exception == null)
            {
                RegistrarLeitura(context, executado, idLocadora);
            }
        }

        /// <summary>Le o filtro de locadora: pelo VO que implementa IFiltroPorLocadora, ou pelo parametro idLocadora. Nulo quando nao ha filtro.</summary>
        private static int? LerIdLocadora(IDictionary<string, object?> argumentos)
        {
            foreach (KeyValuePair<string, object?> argumento in argumentos)
            {
                if (argumento.Value is IFiltroPorLocadora filtro)
                {
                    return filtro.IdLocadora;
                }
            }

            object? valor;

            if (argumentos.TryGetValue(ConstantsValues.NomeParametroIdLocadora, out valor) && valor is int idLocadoraDireto)
            {
                return idLocadoraDireto;
            }

            return null;
        }

        /// <summary>Registra a leitura da equipe: operador, rota com nome fixo, TODAS ou o id da locadora, e o numero de itens devolvidos.</summary>
        private void RegistrarLeitura(ActionExecutingContext context, ActionExecutedContext executado, int? idLocadora)
        {
            try
            {
                string locadora = idLocadora.HasValue ? idLocadora.Value.ToString(CultureInfo.InvariantCulture) : ConstantsValues.LocadoraTodasNoRegistro;
                int itens = executado.Result is ObjectResult resultado ? ContarItens(resultado.Value) : 0;

                _logService.WriteInfo(string.Format(ConstantsMessage.LogConsultaPlataformaLeitura, _contextoEmpresa.IdFuncionario, NomeDaRota(context), locadora, itens.ToString(CultureInfo.InvariantCulture)), GetType().ToString());
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaTelas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Nome fixo da rota no registro: controller e acao, vindos dos valores de rota (nunca do corpo ou da query).</summary>
        private static string NomeDaRota(ActionContext context)
        {
            string controller = context.RouteData.Values.TryGetValue(ConstantsValues.NomeRotaController, out object? valorController) ? valorController?.ToString() ?? string.Empty : string.Empty;
            string acao = context.RouteData.Values.TryGetValue(ConstantsValues.NomeRotaAction, out object? valorAcao) ? valorAcao?.ToString() ?? string.Empty : string.Empty;

            return controller + "." + acao;
        }

        /// <summary>Conta os itens do resultado: colecao direta, a lista Itens de uma pagina, ou 1 para um objeto unico.</summary>
        private static int ContarItens(object? valor)
        {
            if (valor == null)
            {
                return 0;
            }

            if (valor is string)
            {
                return 1;
            }

            if (valor is IEnumerable colecao)
            {
                int total = colecao.Cast<object?>().Count();

                return total;
            }

            PropertyInfo? propriedadeItens = valor.GetType().GetProperty(ConstantsValues.NomePropriedadeItensDaPagina);

            if (propriedadeItens != null && propriedadeItens.GetValue(valor) is IEnumerable itensDaPagina)
            {
                return ContarItens(itensDaPagina);
            }

            return 1;
        }
    }
}
