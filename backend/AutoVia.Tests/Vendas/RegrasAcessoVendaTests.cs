using AutoVia.Communication.Enums;
using AutoVia.Core.Regras;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Regras puras da autorizacao da venda por cargo (M1, 30/11/2026). Operar: so VENDEDOR e ADMINISTRADOR. Consultar: VENDEDOR,
    /// ADMINISTRADOR e FINANCEIRO. Sem locadora ou sem cargo, nega. Sem banco e sem HTTP.
    /// </summary>
    public class RegrasAcessoVendaTests
    {
        private const int IdEmpresaDoContexto = 1;

        [Theory]
        [InlineData(CargoFuncionario.ATENDENTE, false)]
        [InlineData(CargoFuncionario.VENDEDOR, true)]
        [InlineData(CargoFuncionario.GESTOR_FROTA, false)]
        [InlineData(CargoFuncionario.FINANCEIRO, false)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO, false)]
        [InlineData(CargoFuncionario.ADMINISTRADOR, true)]
        public void CargoPodeOperar_SoVendedorEAdministradorComEmpresa(CargoFuncionario cargo, bool esperado)
        {
            bool permitido = RegrasAcessoVenda.CargoPodeOperar(IdEmpresaDoContexto, cargo);

            Assert.Equal(esperado, permitido);
        }

        [Theory]
        [InlineData(CargoFuncionario.ATENDENTE, false)]
        [InlineData(CargoFuncionario.VENDEDOR, true)]
        [InlineData(CargoFuncionario.GESTOR_FROTA, false)]
        [InlineData(CargoFuncionario.FINANCEIRO, true)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO, false)]
        [InlineData(CargoFuncionario.ADMINISTRADOR, true)]
        public void CargoPodeConsultar_VendedorAdministradorEFinanceiro(CargoFuncionario cargo, bool esperado)
        {
            bool permitido = RegrasAcessoVenda.CargoPodeConsultar(IdEmpresaDoContexto, cargo);

            Assert.Equal(esperado, permitido);
        }

        [Fact]
        public void SemEmpresaOuSemCargo_Nega()
        {
            Assert.False(RegrasAcessoVenda.CargoPodeOperar(0, CargoFuncionario.VENDEDOR));
            Assert.False(RegrasAcessoVenda.CargoPodeOperar(IdEmpresaDoContexto, null));
            Assert.False(RegrasAcessoVenda.CargoPodeConsultar(0, CargoFuncionario.FINANCEIRO));
            Assert.False(RegrasAcessoVenda.CargoPodeConsultar(IdEmpresaDoContexto, null));
        }
    }
}
