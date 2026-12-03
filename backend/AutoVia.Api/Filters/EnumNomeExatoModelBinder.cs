using AutoVia.Helpers;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Vincula um enum de filtro da plataforma so pelo nome exato do membro (por exemplo CONCLUIDA). Numero, lista separada por
    /// virgula e nome com outra caixa sao recusados com erro de requisicao. Campo ausente ou vazio fica sem valor.
    /// </summary>
    public sealed class EnumNomeExatoModelBinder : IModelBinder
    {
        private readonly Type _tipoEnum;

        public EnumNomeExatoModelBinder(Type tipoEnum)
        {
            _tipoEnum = tipoEnum;
        }

        public Task BindModelAsync(ModelBindingContext bindingContext)
        {
            ValueProviderResult valor = bindingContext.ValueProvider.GetValue(bindingContext.ModelName);

            if (valor == ValueProviderResult.None)
            {
                bindingContext.Result = ModelBindingResult.Failed();
                return Task.CompletedTask;
            }

            string textoBruto = valor.FirstValue ?? string.Empty;

            if (valor.Length == 1 && textoBruto.Length == 0)
            {
                bindingContext.Result = ModelBindingResult.Failed();
                return Task.CompletedTask;
            }

            string[] nomesDoEnum = Enum.GetNames(_tipoEnum);
            bool nomeExato = valor.Length == 1 && nomesDoEnum.Contains(textoBruto, StringComparer.Ordinal);

            if (!nomeExato)
            {
                bindingContext.ModelState.TryAddModelError(bindingContext.ModelName, ConstantsMessage.ErroRequisicaoInvalida);
                bindingContext.Result = ModelBindingResult.Failed();
                return Task.CompletedTask;
            }

            object valorEnum = Enum.Parse(_tipoEnum, textoBruto);
            bindingContext.Result = ModelBindingResult.Success(valorEnum);

            return Task.CompletedTask;
        }
    }
}
