using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.DependencyInjection;
using System;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Liga a visao de todas as locadoras para a equipe da plataforma numa rota de LEITURA (HttpGet). Para quem nao e da equipe
    /// nao tem efeito, salvo o filtro de locadora: quem envia idLocadora recebe 403. Fica FORA de GET anonimo (guarda por reflexao).
    /// Implementado como IFilterFactory: o filtro e criado por requisicao, com as dependencias do container.
    /// </summary>
    [AttributeUsage(AttributeTargets.Method, AllowMultiple = false, Inherited = true)]
    public sealed class ConsultaDaPlataformaAttribute : Attribute, IFilterFactory
    {
        /// <summary>Nao reutilizavel: cada requisicao cria o seu filtro, com o contexto da propria requisicao.</summary>
        public bool IsReusable
        {
            get
            {
                return false;
            }
        }

        /// <summary>Cria o FiltroConsultaDaPlataformaFilter com as dependencias do container.</summary>
        public IFilterMetadata CreateInstance(IServiceProvider serviceProvider)
        {
            return ActivatorUtilities.CreateInstance<FiltroConsultaDaPlataformaFilter>(serviceProvider);
        }
    }
}
