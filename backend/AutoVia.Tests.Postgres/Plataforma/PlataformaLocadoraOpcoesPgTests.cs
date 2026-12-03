using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Postgres.Plataforma
{
    /// <summary>
    /// Opcoes de locadora (filtro das telas de alugueis e vendas) no PostgreSQL real, pelo repositorio: a operadora e a locadora
    /// com exclusao logica ficam fora, a desativada entra com Ativo falso, a ordem e por nome fantasia e depois id (com prova
    /// contraria de id maior com nome menor), e o teto corta na quantidade pedida.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class PlataformaLocadoraOpcoesPgTests
    {
        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0);

        private const int QuantidadeGrande = 100;
        private const int QuantidadePequena = 2;
        private const string CnpjAtiva = "12121212000112";
        private const string CnpjDesativada = "13131313000113";
        private const string CnpjOperadora = "14141414000114";
        private const string CnpjExcluida = "15151515000115";
        private const string CnpjZeta = "16161616000116";
        private const string CnpjAlfa = "17171717000117";
        private const string NomeAtiva = "Opcoes Ativa Teste";
        private const string NomeDesativada = "Opcoes Desativada Teste";
        private const string NomeOperadora = "Opcoes Operadora Teste";
        private const string NomeExcluida = "Opcoes Excluida Teste";
        private const string NomeZeta = "Zeta Opcoes Teste";
        private const string NomeAlfa = "Alfa Opcoes Teste";

        [FatoPostgres]
        public async Task OpcoesOperadoraEExcluidaFicamFora_DesativadaEntraComAtivoFalso()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            int idAtiva = 0;
            int idDesativada = 0;
            int idOperadora = 0;
            int idExcluida = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idAtiva = await Semente.EmpresaAsync(db, CnpjAtiva, NomeAtiva, MomentoDoCenario);
                idDesativada = await Semente.EmpresaAsync(db, CnpjDesativada, NomeDesativada, MomentoDoCenario);
                Empresa desativada = await db.Empresas.SingleAsync(x => x.IdEmpresa == idDesativada);
                desativada.Ativo = false;
                idOperadora = await Semente.EmpresaAsync(db, CnpjOperadora, NomeOperadora, MomentoDoCenario);
                Empresa operadora = await db.Empresas.SingleAsync(x => x.IdEmpresa == idOperadora);
                operadora.Operadora = true;
                idExcluida = await Semente.EmpresaAsync(db, CnpjExcluida, NomeExcluida, MomentoDoCenario);
                Empresa excluida = await db.Empresas.IgnoreQueryFilters().SingleAsync(x => x.IdEmpresa == idExcluida);
                excluida.DisabledAt = MomentoDoCenario;
                await db.SaveChangesAsync();
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(leitura, log);
            List<PlataformaLocadoraOpcaoLinha> linhas = await repositorio.ListarOpcoesAsync(QuantidadeGrande);

            Assert.DoesNotContain(linhas, (PlataformaLocadoraOpcaoLinha linha) => linha.IdLocadora == idOperadora);
            Assert.DoesNotContain(linhas, (PlataformaLocadoraOpcaoLinha linha) => linha.IdLocadora == idExcluida);
            Assert.Contains(linhas, (PlataformaLocadoraOpcaoLinha linha) => linha.IdLocadora == idAtiva);
            PlataformaLocadoraOpcaoLinha linhaDaDesativada = linhas.Single(linha => linha.IdLocadora == idDesativada);
            Assert.False(linhaDaDesativada.Ativo);
        }

        [FatoPostgres]
        public async Task Ordem_NomeFantasiaDepoisIdComProvaContraria()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            int idZeta = 0;
            int idAlfa = 0;
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idZeta = await Semente.EmpresaAsync(db, CnpjZeta, NomeZeta, MomentoDoCenario);
                idAlfa = await Semente.EmpresaAsync(db, CnpjAlfa, NomeAlfa, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(leitura, log);
            List<PlataformaLocadoraOpcaoLinha> linhas = await repositorio.ListarOpcoesAsync(QuantidadeGrande);

            int posicaoZeta = linhas.FindIndex(linha => linha.IdLocadora == idZeta);
            int posicaoAlfa = linhas.FindIndex(linha => linha.IdLocadora == idAlfa);

            Assert.True(idAlfa > idZeta);
            Assert.True(posicaoAlfa >= 0);
            Assert.True(posicaoZeta >= 0);
            Assert.True(posicaoAlfa < posicaoZeta);
        }

        [FatoPostgres]
        public async Task Teto_CortaNaQuantidadePedida()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await Semente.EmpresaAsync(db, CnpjAtiva, NomeAtiva, MomentoDoCenario);
                await Semente.EmpresaAsync(db, CnpjZeta, NomeZeta, MomentoDoCenario);
                await Semente.EmpresaAsync(db, CnpjAlfa, NomeAlfa, MomentoDoCenario);
            }

            await using AutoViaDbContext leitura = cenario.CriarContextoSemEscopo();
            ILogService log = cenario.Fabrica.Services.GetRequiredService<ILogService>();
            PlataformaLocadoraRepository repositorio = new PlataformaLocadoraRepository(leitura, log);

            List<PlataformaLocadoraOpcaoLinha> linhas = await repositorio.ListarOpcoesAsync(QuantidadePequena);

            Assert.Equal(QuantidadePequena, linhas.Count);
            Assert.True(await leitura.Empresas.CountAsync() > QuantidadePequena);
        }
    }
}
