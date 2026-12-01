using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.Extensions.DependencyInjection;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// Os ids do cenario de duas locadoras usado pelas provas da venda de seminovos: locadora A e locadora B, cada uma
    /// com vendedor, atendente e gestor; clientes aprovados em A (dois) e em B (um); uma categoria comum.
    /// </summary>
    public sealed record MundoVenda(
        int IdLocadoraA,
        int IdLocadoraB,
        int IdCategoria,
        int IdVendedorA,
        int IdVendedorB,
        int IdAtendenteA,
        int IdGestorA,
        int IdClienteA1,
        int IdClienteA2,
        int IdClienteB1);

    /// <summary>Monta o cenario de duas locadoras no banco do teste, pelo DbContext, com senhas do hasher real.</summary>
    public static class MundoVendaSemente
    {
        /// <summary>Categoria comum usada por todos os veiculos das provas.</summary>
        public const string NomeCategoria = "Hatch";

        /// <summary>Valor de diaria base da categoria de teste.</summary>
        public const decimal ValorDiariaBase = 120m;

        /// <summary>Cria as duas locadoras e a semente completa; devolve os ids.</summary>
        public static async Task<MundoVenda> CriarAsync(CenarioPostgres cenario)
        {
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            string senhaHash = Semente.HashSenha(hasher);
            DateTime agora = cenario.Relogio.Agora;

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idLocadoraA = await Semente.EmpresaAsync(db, Semente.CnpjLocadoraA, "Locadora Alfa", agora);
            int idLocadoraB = await Semente.EmpresaAsync(db, Semente.CnpjLocadoraB, "Locadora Beta", agora);

            int idCategoria = await Semente.CategoriaAsync(db, NomeCategoria, ValorDiariaBase, agora);

            int idVendedorA = await Semente.FuncionarioAsync(db, idLocadoraA, CargoFuncionario.VENDEDOR, Semente.CpfVendedorA, "Vendedor Alfa", senhaHash, agora);
            int idVendedorB = await Semente.FuncionarioAsync(db, idLocadoraB, CargoFuncionario.VENDEDOR, Semente.CpfVendedorB, "Vendedor Beta", senhaHash, agora);
            int idAtendenteA = await Semente.FuncionarioAsync(db, idLocadoraA, CargoFuncionario.ATENDENTE, Semente.CpfAtendenteA, "Atendente Alfa", senhaHash, agora);
            int idGestorA = await Semente.FuncionarioAsync(db, idLocadoraA, CargoFuncionario.GESTOR_FROTA, Semente.CpfGestorA, "Gestor Alfa", senhaHash, agora);

            int idClienteA1 = await Semente.ClienteAprovadoAsync(db, idLocadoraA, "39053344705", "Cliente Um", senhaHash, agora);
            int idClienteA2 = await Semente.ClienteAprovadoAsync(db, idLocadoraA, "98765432100", "Cliente Dois", senhaHash, agora);
            int idClienteB1 = await Semente.ClienteAprovadoAsync(db, idLocadoraB, "71428793860", "Cliente Tres", senhaHash, agora);

            return new MundoVenda(
                idLocadoraA,
                idLocadoraB,
                idCategoria,
                idVendedorA,
                idVendedorB,
                idAtendenteA,
                idGestorA,
                idClienteA1,
                idClienteA2,
                idClienteB1);
        }
    }
}
