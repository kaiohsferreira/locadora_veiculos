using AutoVia.Api.Authorization;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Politica LeituraVendas (M1, 30/11/2026): VENDEDOR, ADMINISTRADOR e FINANCEIRO da locadora do contexto passam no requisito. O
    /// handler le o IContextoEmpresa; sem locadora ou sem cargo, nega. (O 403 por HTTP fica em VendaHttpTests.)
    /// </summary>
    public class AutorizacaoLeituraVendasTests
    {
        private static ClaimsPrincipal FuncionarioAutenticado()
        {
            ClaimsIdentity identidade = new ClaimsIdentity(new[] { new Claim(ClaimTypes.Role, nameof(PerfilUsuario.FUNCIONARIO)) }, "teste");

            return new ClaimsPrincipal(identidade);
        }

        private static async Task<bool> AvaliarAsync(IContextoEmpresa contexto)
        {
            AutorizacaoLeituraVendasHandler handler = new AutorizacaoLeituraVendasHandler(contexto, new FakeLogService());
            AuthorizationHandlerContext avaliacao = new AuthorizationHandlerContext(new[] { new RequisitoLeituraVendas() }, FuncionarioAutenticado(), null);

            await handler.HandleAsync(avaliacao);

            return avaliacao.HasSucceeded;
        }

        [Theory]
        [InlineData(CargoFuncionario.VENDEDOR)]
        [InlineData(CargoFuncionario.ADMINISTRADOR)]
        [InlineData(CargoFuncionario.FINANCEIRO)]
        public async Task VendedorAdministradorOuFinanceiro_DaLocadoraDoContexto_Permite(CargoFuncionario cargo)
        {
            bool permitido = await AvaliarAsync(ContextoEmpresaDeTeste.Criar(1, cargo));

            Assert.True(permitido);
        }

        [Theory]
        [InlineData(CargoFuncionario.ATENDENTE)]
        [InlineData(CargoFuncionario.GESTOR_FROTA)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO)]
        public async Task OutroCargo_Nega(CargoFuncionario cargo)
        {
            bool permitido = await AvaliarAsync(ContextoEmpresaDeTeste.Criar(1, cargo));

            Assert.False(permitido);
        }

        [Fact]
        public async Task SemContextoDeEmpresa_Nega()
        {
            bool permitido = await AvaliarAsync(ContextoEmpresaDeTeste.Vazio());

            Assert.False(permitido);
        }

        /// <summary>Cargo permitido, mas sem empresa no contexto (IdEmpresa 0): so alcancavel com este stub. O handler nega.</summary>
        [Theory]
        [InlineData(CargoFuncionario.VENDEDOR)]
        [InlineData(CargoFuncionario.ADMINISTRADOR)]
        [InlineData(CargoFuncionario.FINANCEIRO)]
        public async Task CargoPermitidoSemEmpresaNoContexto_Nega(CargoFuncionario cargo)
        {
            bool permitido = await AvaliarAsync(new ContextoEmpresaFalso(0, cargo));

            Assert.False(permitido);
        }

        /// <summary>Empresa presente, mas sem cargo (Cargo nulo): o handler nega.</summary>
        [Fact]
        public async Task EmpresaSemCargoNoContexto_Nega()
        {
            bool permitido = await AvaliarAsync(new ContextoEmpresaFalso(1, null));

            Assert.False(permitido);
        }

        /// <summary>VENDEDOR ou FINANCEIRO da empresa operadora passam como qualquer locadora: o handler nao olha EmpresaOperadora.</summary>
        [Theory]
        [InlineData(CargoFuncionario.VENDEDOR)]
        [InlineData(CargoFuncionario.FINANCEIRO)]
        public async Task EmpresaOperadora_Permite(CargoFuncionario cargo)
        {
            bool permitido = await AvaliarAsync(ContextoEmpresaDeTeste.Criar(1, cargo, true));

            Assert.True(permitido);
        }

        /// <summary>Stub de IContextoEmpresa com empresa e cargo informados, para o caso que o contexto real nao alcanca.</summary>
        private sealed class ContextoEmpresaFalso : IContextoEmpresa
        {
            public ContextoEmpresaFalso(int idEmpresa, CargoFuncionario? cargo)
            {
                IdEmpresa = idEmpresa;
                Cargo = cargo;
            }

            public int IdEmpresa { get; }

            public int IdFuncionario { get; } = 0;

            public int IdCliente { get; } = 0;

            public CargoFuncionario? Cargo { get; }

            public bool EmpresaOperadora { get; } = false;

            public bool PodeVerValores { get; } = false;

            public bool EquipeSuporteAutovia { get; } = false;

            public bool VisaoPlataforma { get; } = false;

            public int? IdLocadoraConsulta { get; } = null;

            public void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool empresaOperadora, TipoFuncionario tipo = TipoFuncionario.LOCADORA)
            {
            }

            public void DefinirCliente(int idCliente)
            {
            }

            public void DefinirVisaoPlataforma(int? idLocadora)
            {
            }

            public bool PodeLerEmpresa(int idEmpresaDoRegistro)
            {
                return idEmpresaDoRegistro == IdEmpresa;
            }
        }
    }
}
