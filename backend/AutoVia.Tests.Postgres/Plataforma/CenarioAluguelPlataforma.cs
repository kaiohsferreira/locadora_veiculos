using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Cenario compartilhado dos alugueis da plataforma no PostgreSQL real (sintetico): duas locadoras ativas (A e B, da semente
    /// da venda), uma locadora desativada, uma operadora, veiculos das quatro origens (A, B, operadora e desativado) e um veiculo
    /// de locadora desativada. Quem usa o cenario cria as reservas com as datas que precisa.
    /// </summary>
    public sealed record CenarioAluguelPlataforma(
        MundoVenda Mundo,
        int IdOperadora,
        int IdLocadoraDesativada,
        int IdLocadoraExcluida,
        int IdCategoria,
        int IdVeiculoA,
        int IdVeiculoB,
        int IdVeiculoOperadora,
        int IdVeiculoDesativado,
        int IdVeiculoLocadoraDesativada,
        int IdVeiculoLocadoraExcluida);

    /// <summary>Monta o cenario de alugueis da plataforma pelo DbContext, sem escopo de locadora (so para a semente).</summary>
    public static class CenarioAluguelPlataformaSemente
    {
        private const string CnpjOperadora = "88888888000188";
        private const string CnpjLocadoraDesativada = "77777777000177";
        private const string CnpjLocadoraExcluida = "66666666000155";
        private const string PlacaVeiculoLocadoraExcluida = "ALG0X01";
        private const string PlacaVeiculoA = "ALG0A01";
        private const string PlacaVeiculoB = "ALG0B01";
        private const string PlacaVeiculoOperadora = "ALG0O01";
        private const string PlacaVeiculoDesativado = "ALG0D01";
        private const string PlacaVeiculoLocadoraDesativada = "ALG0L01";

        /// <summary>Cria a semente e devolve os ids. Veiculos e locadoras sem exclusao logica, exceto os marcados como desativados.</summary>
        public static async Task<CenarioAluguelPlataforma> CriarAsync(CenarioPostgres cenario)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idOperadora = await Semente.EmpresaAsync(db, CnpjOperadora, "Operadora Plataforma", agora);
            Empresa operadora = await db.Empresas.SingleAsync(x => x.IdEmpresa == idOperadora);
            operadora.Operadora = true;

            int idLocadoraDesativada = await Semente.EmpresaAsync(db, CnpjLocadoraDesativada, "Locadora Desativada", agora);
            Empresa desativada = await db.Empresas.SingleAsync(x => x.IdEmpresa == idLocadoraDesativada);
            desativada.Ativo = false;

            int idLocadoraExcluida = await Semente.EmpresaAsync(db, CnpjLocadoraExcluida, "Locadora Excluida", agora);
            Empresa excluida = await db.Empresas.IgnoreQueryFilters().SingleAsync(x => x.IdEmpresa == idLocadoraExcluida);
            excluida.DisabledAt = agora;
            await db.SaveChangesAsync();

            int idVeiculoA = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, PlacaVeiculoA, StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoB = await Semente.VeiculoAsync(db, mundo.IdLocadoraB, mundo.IdCategoria, PlacaVeiculoB, StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoOperadora = await Semente.VeiculoAsync(db, idOperadora, mundo.IdCategoria, PlacaVeiculoOperadora, StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoDesativado = await Semente.VeiculoAsync(db, mundo.IdLocadoraA, mundo.IdCategoria, PlacaVeiculoDesativado, StatusVeiculo.DISPONIVEL, null, agora);
            Veiculo veiculoDesativado = await db.Veiculos.IgnoreQueryFilters().SingleAsync(x => x.IdVeiculo == idVeiculoDesativado);
            veiculoDesativado.DisabledAt = agora;
            int idVeiculoLocadoraDesativada = await Semente.VeiculoAsync(db, idLocadoraDesativada, mundo.IdCategoria, PlacaVeiculoLocadoraDesativada, StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoLocadoraExcluida = await Semente.VeiculoAsync(db, idLocadoraExcluida, mundo.IdCategoria, PlacaVeiculoLocadoraExcluida, StatusVeiculo.DISPONIVEL, null, agora);
            await db.SaveChangesAsync();

            return new CenarioAluguelPlataforma(
                mundo,
                idOperadora,
                idLocadoraDesativada,
                idLocadoraExcluida,
                mundo.IdCategoria,
                idVeiculoA,
                idVeiculoB,
                idVeiculoOperadora,
                idVeiculoDesativado,
                idVeiculoLocadoraDesativada,
                idVeiculoLocadoraExcluida);
        }

        /// <summary>Cria uma locacao do veiculo com as datas e a situacao informadas e devolve o id (sem reserva de origem).</summary>
        public static async Task<int> LocacaoAsync(AutoViaDbContext db, int idVeiculo, int idCliente, int idFuncionario, DateTime retirada, DateTime devolucaoPrevista, StatusLocacao status)
        {
            Locacao locacao = new Locacao
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataRetirada = retirada,
                DataDevolucaoPrevista = devolucaoPrevista,
                KmSaida = 30000,
                ValorDiaria = 150m,
                ValorCaucao = 0m,
                Status = status,
                CreatedAt = retirada,
                UpdatedAt = retirada
            };

            db.Locacoes.Add(locacao);
            await db.SaveChangesAsync();

            return locacao.IdLocacao;
        }

        /// <summary>Cria uma reserva com a data de reserva informada e devolve o id. Exclusao logica nula, a nao ser que o teste a marque depois.</summary>
        public static async Task<int> ReservaAsync(AutoViaDbContext db, int idCliente, int idVeiculo, DateTime dataReserva, StatusReserva status)
        {
            Reserva reserva = new Reserva
            {
                IdCliente = idCliente,
                IdVeiculo = idVeiculo,
                DataReserva = dataReserva,
                DataRetiradaPrevista = dataReserva.AddDays(1),
                DataDevolucaoPrevista = dataReserva.AddDays(3),
                ValorEstimado = 300m,
                Status = status,
                CreatedAt = dataReserva,
                UpdatedAt = dataReserva
            };

            db.Reservas.Add(reserva);
            await db.SaveChangesAsync();

            return reserva.IdReserva;
        }
    }
}
