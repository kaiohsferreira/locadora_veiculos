using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using System;
using System.Threading.Tasks;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Cenario compartilhado das vendas e das propostas da plataforma no PostgreSQL real (sintetico): duas locadoras ativas (A e B,
    /// da semente da venda), uma locadora desativada, uma operadora, veiculos das quatro origens (A, B, operadora e desativado) e
    /// um veiculo de locadora desativada e um de locadora excluida. Quem usa o cenario cria as vendas e as propostas que precisa.
    /// </summary>
    public sealed record CenarioVendaPlataforma(
        MundoVenda Mundo,
        int IdOperadora,
        int IdLocadoraDesativada,
        int IdLocadoraExcluida,
        int IdVeiculoA,
        int IdVeiculoB,
        int IdVeiculoOperadora,
        int IdVeiculoDesativado,
        int IdVeiculoLocadoraDesativada,
        int IdVeiculoLocadoraExcluida);

    /// <summary>Monta o cenario de vendas e propostas pelo DbContext, sem escopo de locadora (so para a semente).</summary>
    public static class CenarioVendaPlataformaSemente
    {
        private const string CnpjOperadora = "55555555000155";
        private const string CnpjLocadoraDesativada = "44444444000144";
        private const string CnpjLocadoraExcluida = "33333333000133";
        private const string PlacaVeiculoA = "VND0A01";
        private const string PlacaVeiculoB = "VND0B01";
        private const string PlacaVeiculoOperadora = "VND0O01";
        private const string PlacaVeiculoDesativado = "VND0D01";
        private const string PlacaVeiculoLocadoraDesativada = "VND0L01";
        private const string PlacaVeiculoLocadoraExcluida = "VND0X01";

        /// <summary>Cria a semente e devolve os ids. Veiculos e locadoras sem exclusao logica, exceto os marcados como desativados.</summary>
        public static async Task<CenarioVendaPlataforma> CriarAsync(CenarioPostgres cenario)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;

            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idOperadora = await Semente.EmpresaAsync(db, CnpjOperadora, "Operadora Vendas", agora);
            Empresa operadora = await db.Empresas.SingleAsync(x => x.IdEmpresa == idOperadora);
            operadora.Operadora = true;

            int idLocadoraDesativada = await Semente.EmpresaAsync(db, CnpjLocadoraDesativada, "Locadora Desativada Vendas", agora);
            Empresa desativada = await db.Empresas.SingleAsync(x => x.IdEmpresa == idLocadoraDesativada);
            desativada.Ativo = false;

            int idLocadoraExcluida = await Semente.EmpresaAsync(db, CnpjLocadoraExcluida, "Locadora Excluida Vendas", agora);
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

            return new CenarioVendaPlataforma(
                mundo,
                idOperadora,
                idLocadoraDesativada,
                idLocadoraExcluida,
                idVeiculoA,
                idVeiculoB,
                idVeiculoOperadora,
                idVeiculoDesativado,
                idVeiculoLocadoraDesativada,
                idVeiculoLocadoraExcluida);
        }

        /// <summary>Cria uma venda do veiculo com a data, a forma e a documentacao informadas e devolve o id. Exclusao logica nula.</summary>
        public static async Task<int> VendaAsync(AutoViaDbContext db, int idVeiculo, int idCliente, int idFuncionario, DateOnly dataVenda, StatusDocumentacaoVenda estagio, FormaPagamentoVenda forma, DateTime agora)
        {
            AutoVia.Core.Entities.PgSql.Venda venda = new AutoVia.Core.Entities.PgSql.Venda
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataVenda = dataVenda,
                ValorVenda = 45000m,
                FormaPagamento = forma,
                StatusDocumentacao = estagio,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Vendas.Add(venda);
            await db.SaveChangesAsync();

            return venda.IdVenda;
        }

        /// <summary>Cria uma proposta de compra do veiculo com a situacao e a data de criacao informadas e devolve o id.</summary>
        public static async Task<int> PropostaAsync(AutoViaDbContext db, int idVeiculo, int idCliente, StatusPropostaCompra situacao, DateTime criadoEm)
        {
            PropostaCompra proposta = new PropostaCompra
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                ValorVenda = 45000m,
                ValorEntrada = 5000m,
                NumeroParcelas = 12,
                ValorParcela = 3000m,
                ValorUltimaParcela = 3000m,
                Status = situacao,
                CreatedAt = criadoEm,
                UpdatedAt = criadoEm
            };

            db.PropostasCompra.Add(proposta);
            await db.SaveChangesAsync();

            return proposta.IdPropostaCompra;
        }
    }
}
