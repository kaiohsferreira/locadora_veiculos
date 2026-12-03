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
    /// Filtro de recurso das consultas de compras da plataforma (alugueis, vendas e visao geral). Roda depois da autenticacao e da
    /// autorizacao e antes do model binding, por isso o pedido invalido (400) tambem consome a cota. Quatro tetos valem juntos,
    /// nesta ordem: minuto do funcionario (chave FUNCIONARIO:), dia do funcionario (FUNCIONARIO:, janela de 24 horas), minuto da
    /// operadora inteira (chave EMPRESA: com o id da empresa lido do banco pela sessao) e dia da operadora (EMPRESA:). Na recusa
    /// registra qual teto recusou (sem dado pessoal) e lanca LimiteExcedidoException (429), relancada sem log de erro. As quatro
    /// janelas sao conferidas juntas por TentarCompras: pedido recusado nao consome nenhuma delas.
    /// </summary>
    public sealed class TetoPlataformaComprasLeituraFilter : IAsyncResourceFilter
    {
        private readonly TetoPlataformaPorOperador _teto;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public TetoPlataformaComprasLeituraFilter(TetoPlataformaPorOperador teto, IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _teto = teto;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Consome uma consulta de cada um dos quatro tetos de compras, nesta ordem; na recusa devolve 429 e nao executa a acao.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                string chaveFuncionario = ConstantsValues.PrefixoChaveOperadorPessoas + _contextoEmpresa.IdFuncionario.ToString();
                string chaveEmpresa = ConstantsValues.PrefixoChaveEmpresaOperadora + _contextoEmpresa.IdEmpresa.ToString();

                string? tetoRecusado = _teto.TentarCompras(chaveFuncionario, chaveEmpresa);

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
