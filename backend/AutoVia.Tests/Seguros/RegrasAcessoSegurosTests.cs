using AutoVia.Communication.Enums;
using AutoVia.Core.Regras;

namespace AutoVia.Tests.Seguros
{
    /// <summary>
    /// Regras puras do acesso a sinistros e a leitura das apolices por cargo (Z7, 30/11/2026): so ADMINISTRATIVO, GESTOR_FROTA e
    /// ADMINISTRADOR passam; sem locadora ou sem cargo, nega. Sem banco e sem HTTP.
    /// </summary>
    public class RegrasAcessoSegurosTests
    {
        private const int IdEmpresaDoContexto = 1;

        [Theory]
        [InlineData(CargoFuncionario.ATENDENTE, false)]
        [InlineData(CargoFuncionario.VENDEDOR, false)]
        [InlineData(CargoFuncionario.GESTOR_FROTA, true)]
        [InlineData(CargoFuncionario.FINANCEIRO, false)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO, true)]
        [InlineData(CargoFuncionario.ADMINISTRADOR, true)]
        public void CargoPodeAcessar_SoAdministrativoGestorEAdministrador(CargoFuncionario cargo, bool esperado)
        {
            bool permitido = RegrasAcessoSeguros.CargoPodeAcessar(IdEmpresaDoContexto, cargo);

            Assert.Equal(esperado, permitido);
        }

        [Fact]
        public void SemEmpresaOuSemCargo_Nega()
        {
            Assert.False(RegrasAcessoSeguros.CargoPodeAcessar(0, CargoFuncionario.ADMINISTRADOR));
            Assert.False(RegrasAcessoSeguros.CargoPodeAcessar(0, CargoFuncionario.GESTOR_FROTA));
            Assert.False(RegrasAcessoSeguros.CargoPodeAcessar(IdEmpresaDoContexto, null));
        }
    }
}
