using AutoVia.Api.Extensions;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Mvc.Filters;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Filtro de recurso da busca de clientes da plataforma. Roda depois da autenticacao e da autorizacao e antes do model binding (o
    /// pedido invalido tambem consome o teto). Quatro tetos valem juntos, nesta ordem: minuto do funcionario (chave FUNCIONARIO:), dia
    /// do funcionario (FUNCIONARIO:), minuto da operadora inteira (chave EMPRESA: com o id da empresa lido do banco pela sessao) e dia
    /// da operadora (EMPRESA:, janela de 24 horas). As quatro janelas sao conferidas juntas por TentarBuscaClientes: busca recusada
    /// nao consome nenhuma delas. Na recusa registra qual teto recusou (sem dado pessoal) e lanca LimiteExcedidoException (429),
    /// relancada sem log de erro.
    /// </summary>
    public sealed class TetoPlataformaBuscaClientesFilter : IAsyncResourceFilter
    {
        private readonly TetoPlataformaPorOperador _teto;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public TetoPlataformaBuscaClientesFilter(TetoPlataformaPorOperador teto, IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _teto = teto;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Confere e consome uma busca de cada um dos quatro tetos (so consome quando todos aceitam); na recusa devolve 429 e nao executa a acao.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                string chaveFuncionario = ConstantsValues.PrefixoChaveOperadorPessoas + _contextoEmpresa.IdFuncionario.ToString();
                string chaveEmpresa = ConstantsValues.PrefixoChaveEmpresaOperadora + _contextoEmpresa.IdEmpresa.ToString();

                string? tetoRecusado = _teto.TentarBuscaClientes(chaveFuncionario, chaveEmpresa);

                if (tetoRecusado != null)
                {
                    RegistrarRecusa(tetoRecusado);
                }
            }
            catch (LimiteExcedidoException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroVerificarTetoPlataforma, GetType().ToString());
                throw;
            }

            await next();
        }

        /// <summary>Registra o teto atingido (operador e nome do teto, sem dado pessoal) e lanca o 429.</summary>
        private void RegistrarRecusa(string nomeTeto)
        {
            _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, _contextoEmpresa.IdFuncionario, nomeTeto), GetType().ToString());

            throw new LimiteExcedidoException(ConstantsMessage.ErroLimiteRequisicoes);
        }
    }
}
