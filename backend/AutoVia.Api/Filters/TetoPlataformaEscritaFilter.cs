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
    /// Filtro de recurso das escritas da plataforma: os tres PATCH de situacao (locadora, funcionario e cliente) somam-se no mesmo teto
    /// de escrita do operador. Roda depois da autenticacao e da autorizacao e antes do model binding (o pedido invalido tambem consome
    /// o teto). Chave FUNCIONARIO: mais o id do funcionario. Na recusa registra o teto atingido (sem dado pessoal) e lanca
    /// LimiteExcedidoException (429), relancada sem log de erro.
    /// </summary>
    public sealed class TetoPlataformaEscritaFilter : IAsyncResourceFilter
    {
        private readonly TetoPlataformaPorOperador _teto;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public TetoPlataformaEscritaFilter(TetoPlataformaPorOperador teto, IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _teto = teto;
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Consome uma escrita do teto de escrita do operador; na recusa devolve 429 e nao executa a acao.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                string chave = ConstantsValues.PrefixoChaveOperadorPessoas + _contextoEmpresa.IdFuncionario.ToString();

                if (!_teto.TentarEscrita(chave))
                {
                    _logService.WriteInfo(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, _contextoEmpresa.IdFuncionario, ConstantsValues.NomeTetoEscrita), GetType().ToString());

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
