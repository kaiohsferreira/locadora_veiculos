using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;

namespace AutoVia.Tests.Contexto
{
    /// <summary>
    /// Testes do ContextoEmpresa (multi-locadora, T-BE-03b): estado vazio por padrao (fail-closed),
    /// valores gravados por Definir, corte de valores (ADMINISTRADOR e FINANCEIRO) e recusa de id nao positivo com log.
    /// </summary>
    public class ContextoEmpresaTests
    {
        [Fact]
        public void Padrao_EhVazioESemPermissaoDeValores()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            Assert.Equal(0, contexto.IdEmpresa);
            Assert.Equal(0, contexto.IdFuncionario);
            Assert.Null(contexto.Cargo);
            Assert.False(contexto.EmpresaOperadora);
            Assert.False(contexto.PodeVerValores);
        }

        [Fact]
        public void Definir_GravaOsValoresDoBanco()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            contexto.Definir(4, 9, CargoFuncionario.GESTOR_FROTA, true);

            Assert.Equal(4, contexto.IdEmpresa);
            Assert.Equal(9, contexto.IdFuncionario);
            Assert.Equal(CargoFuncionario.GESTOR_FROTA, contexto.Cargo);
            Assert.True(contexto.EmpresaOperadora);
        }

        [Theory]
        [InlineData(CargoFuncionario.ADMINISTRADOR, true)]
        [InlineData(CargoFuncionario.FINANCEIRO, true)]
        [InlineData(CargoFuncionario.ATENDENTE, false)]
        [InlineData(CargoFuncionario.VENDEDOR, false)]
        [InlineData(CargoFuncionario.GESTOR_FROTA, false)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO, false)]
        public void PodeVerValores_SoParaAdministradorEFinanceiro(CargoFuncionario cargo, bool esperado)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, cargo, false);

            Assert.Equal(esperado, contexto.PodeVerValores);
        }

        [Theory]
        [InlineData(0, 1)]
        [InlineData(1, 0)]
        [InlineData(-1, 1)]
        public void Definir_IdNaoPositivo_LancaERegistraSemGravar(int idEmpresa, int idFuncionario)
        {
            FakeLogService log = new FakeLogService();
            ContextoEmpresa contexto = new ContextoEmpresa(log);

            InvalidOperationException excecao = Assert.Throws<InvalidOperationException>(() => contexto.Definir(idEmpresa, idFuncionario, CargoFuncionario.ADMINISTRADOR, true));

            Assert.Equal(ConstantsMessage.ErroDefinirContextoEmpresa, excecao.Message);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroDefinirContextoEmpresa));
            Assert.Equal(0, contexto.IdEmpresa);
            Assert.Null(contexto.Cargo);
        }

        [Theory]
        [InlineData(true, TipoFuncionario.AUTOVIA, true)]
        [InlineData(false, TipoFuncionario.AUTOVIA, false)]
        [InlineData(true, TipoFuncionario.LOCADORA, false)]
        [InlineData(false, TipoFuncionario.LOCADORA, false)]
        public void EquipeSuporteAutovia_SoComOperadoraETipoAutovia(bool empresaOperadora, TipoFuncionario tipo, bool esperado)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, CargoFuncionario.ADMINISTRADOR, empresaOperadora, tipo);

            Assert.Equal(esperado, contexto.EquipeSuporteAutovia);
        }

        [Fact]
        public void EquipeSuporteAutovia_FalsoSemContexto_ComIdEmpresaZero()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            Assert.False(contexto.EquipeSuporteAutovia);
        }

        [Fact]
        public void Definir_SemTipo_EhLocadoraEFicaFora()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, CargoFuncionario.ADMINISTRADOR, true);

            Assert.False(contexto.EquipeSuporteAutovia);
        }

        [Fact]
        public void DefinirVisaoPlataforma_QuemNaoEhEquipe_LancaERegistra()
        {
            FakeLogService log = new FakeLogService();
            ContextoEmpresa contexto = new ContextoEmpresa(log);
            contexto.Definir(4, 9, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.LOCADORA);

            InvalidOperationException excecao = Assert.Throws<InvalidOperationException>(() => contexto.DefinirVisaoPlataforma(null));

            Assert.Equal(ConstantsMessage.ErroDefinirVisaoPlataforma, excecao.Message);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroDefinirVisaoPlataforma));
            Assert.False(contexto.VisaoPlataforma);
        }

        [Fact]
        public void DefinirVisaoPlataforma_SemContexto_IdEmpresaZero_Lanca()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            Assert.Throws<InvalidOperationException>(() => contexto.DefinirVisaoPlataforma(1));
        }

        [Fact]
        public void DefinirVisaoPlataforma_DaEquipe_LigaOModoEGuardaALocadora()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);

            contexto.DefinirVisaoPlataforma(7);

            Assert.True(contexto.VisaoPlataforma);
            Assert.Equal(7, contexto.IdLocadoraConsulta);
        }

        [Fact]
        public void DefinirVisaoPlataforma_DaEquipeTodasAsLocadoras_IdLocadoraNulo()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);

            contexto.DefinirVisaoPlataforma(null);

            Assert.True(contexto.VisaoPlataforma);
            Assert.Null(contexto.IdLocadoraConsulta);
        }

        [Fact]
        public void PodeLerEmpresa_ForaDoModoVisao_SoAPropriaEmpresa()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(4, 9, CargoFuncionario.ADMINISTRADOR, false);

            Assert.True(contexto.PodeLerEmpresa(4));
            Assert.False(contexto.PodeLerEmpresa(5));
        }

        [Fact]
        public void PodeLerEmpresa_NoModoVisao_DeQualquerLocadora()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(1, 1, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(null);

            Assert.True(contexto.PodeLerEmpresa(99));
        }
    }
}
