using AutoVia.Api.Filters;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Provedor do binder de enum de filtro: devolve o binder so para enum (ou enum anulavel) de propriedade de tipo que deriva de
    /// FiltroPlataformaComprasVO. Enum de tipo fora da plataforma e propriedade nao enum de filtro recebem nulo (binder padrao).
    /// </summary>
    public class EnumNomeExatoProvedorTests
    {
        private static IModelBinder ProvedorPara(System.Type tipoContainer, string propriedade)
        {
            EmptyModelMetadataProvider metadados = new EmptyModelMetadataProvider();
            ModelMetadata metadata = metadados.GetMetadataForProperties(tipoContainer).Single(item => item.PropertyName == propriedade);
            ContextoDeProvedorTeste contexto = new ContextoDeProvedorTeste(metadata);
            EnumNomeExatoModelBinderProvider provedor = new EnumNomeExatoModelBinderProvider();

            return provedor.GetBinder(contexto)!;
        }

        [Fact]
        public void EnumDeFiltroDaPlataforma_RecebeOBinderDeNomeExato()
        {
            Assert.IsType<EnumNomeExatoModelBinder>(ProvedorPara(typeof(FiltroPlataformaVendaVO), "Estagio"));
        }

        [Fact]
        public void EnumDeTipoForaDosFiltros_NaoRecebeBinder()
        {
            Assert.Null(ProvedorPara(typeof(PlataformaVendaLinha), "FormaPagamento"));
        }

        [Fact]
        public void PropriedadeNaoEnumDeFiltro_NaoRecebeBinder()
        {
            Assert.Null(ProvedorPara(typeof(FiltroPlataformaVendaVO), "Pagina"));
        }

        /// <summary>Contexto minimo do provedor: so entrega o metadado da propriedade pedida.</summary>
        private sealed class ContextoDeProvedorTeste : ModelBinderProviderContext
        {
            private readonly ModelMetadata _metadata;

            public ContextoDeProvedorTeste(ModelMetadata metadata)
            {
                _metadata = metadata;
            }

            public override BindingInfo BindingInfo => new BindingInfo();

            public override ModelMetadata Metadata => _metadata;

            public override IModelMetadataProvider MetadataProvider => new EmptyModelMetadataProvider();

            public override IModelBinder CreateBinder(ModelMetadata metadata)
            {
                throw new System.NotSupportedException();
            }
        }
    }
}
