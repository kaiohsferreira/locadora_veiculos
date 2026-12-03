using AutoVia.Communication.ViewObjects.Plataforma;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using System;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Entrega o EnumNomeExatoModelBinder so para as propriedades enum dos filtros da plataforma (FiltroPlataformaComprasVO e os
    /// derivados). Os demais tipos seguem o binder padrao do ASP.NET, e as rotas fora da plataforma nao mudam.
    /// </summary>
    public sealed class EnumNomeExatoModelBinderProvider : IModelBinderProvider
    {
        public IModelBinder? GetBinder(ModelBinderProviderContext context)
        {
            ModelMetadata metadata = context.Metadata;
            Type? tipoContainer = metadata.ContainerType;
            Type tipoValor = Nullable.GetUnderlyingType(metadata.ModelType) ?? metadata.ModelType;

            if (tipoContainer == null || !typeof(FiltroPlataformaComprasVO).IsAssignableFrom(tipoContainer) || !tipoValor.IsEnum)
            {
                return null;
            }

            return new EnumNomeExatoModelBinder(tipoValor);
        }
    }
}
