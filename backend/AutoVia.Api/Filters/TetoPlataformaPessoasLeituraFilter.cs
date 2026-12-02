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
    /// Filtro de recurso da busca de funcionarios da plataforma. Roda depois da autenticacao e da autorizacao e antes do model binding:
    /// consome uma leitura do teto de funcionarios do operador autenticado (chave FUNCIONARIO: mais o id do funcionario). Na recusa
    /// registra o teto atingido (sem dado pessoal) e lanca LimiteExcedidoException (429), relancada sem log de erro.
    /// </summary>
    public sealed class TetoPlataformaPessoasLeituraFilter : IAsyncResourceFilter
    {
        private readonly TetoPlataformaPorOperador _teto;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public TetoPlataformaPessoasLeituraFilter(TetoPlataformaPorOperador teto, IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _teto = teto;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Consome uma leitura do teto de funcionarios; na recusa devolve 429 e nao executa a acao.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                string chave = ConstantsValues.PrefixoChaveOperadorPessoas + _contextoEmpresa.IdFuncionario.ToString();

                if (!_teto.TentarLeituraFuncionarios(chave))
                {
                    _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, _contextoEmpresa.IdFuncionario, ConstantsValues.NomeTetoLeituraFuncionarios), GetType().ToString());

                    throw new LimiteExcedidoException(ConstantsMessage.ErroLimiteRequisicoes);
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
    }
}
