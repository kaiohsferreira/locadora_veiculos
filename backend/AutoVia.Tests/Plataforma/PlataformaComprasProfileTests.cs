using AutoMapper;
using AutoVia.Core.Profiles;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>Configuracao do AutoMapper do perfil de compras da plataforma: todo destino mapeado e nenhum mapeamento faltando.</summary>
    public class PlataformaComprasProfileTests
    {
        [Fact]
        public void ConfiguracaoDoPerfilEValida()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaComprasProfile>(), NullLoggerFactory.Instance);

            configuracao.AssertConfigurationIsValid();
        }
    }
}
