using AutoMapper;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Regras da lista de opcoes de locadora (filtro das telas de alugueis e vendas) com repositorio em memoria: corte em 200 (o
    /// servico le 201 e devolve 200 com truncado), operadora fora, locadora com exclusao logica fora, desativada dentro com a
    /// etiqueta, ordem por nome fantasia e id, e registro so com o operador e as contagens.
    /// </summary>
    public class PlataformaLocadoraOpcoesServiceTests
    {
        private static IMapper CriarMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaLocadoraProfile>(), NullLoggerFactory.Instance);

            return configuracao.CreateMapper();
        }

        private static PlataformaLocadoraService CriarServico(FakePlataformaLocadoraRepository repositorio, FakeLogService log)
        {
            return new PlataformaLocadoraService(repositorio, CriarMapper(), log, ContextoEmpresaDeTeste.Criar(), new FakeSessaoService());
        }

        private static void AdicionarLocadora(FakePlataformaLocadoraRepository repositorio, int id, string nome, bool ativo)
        {
            repositorio.Empresas.Add(new Empresa { IdEmpresa = id, NomeFantasia = nome, Ativo = ativo, Cidade = "Cidade", Uf = "SP" });
        }

        [Fact]
        public async Task ListarOpcoes_Com201Locadoras_DevolveDuzentasETruncado()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();

            for (int id = 1; id <= 201; id++)
            {
                AdicionarLocadora(repositorio, id, "Locadora " + id.ToString("D3"), true);
            }

            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService());

            ReturnPlataformaLocadoraOpcoesVO resposta = await servico.ListarOpcoesAsync();

            Assert.Equal(200, resposta.Itens.Count);
            Assert.True(resposta.Truncado);
            Assert.Equal(200, resposta.Limite);
        }

        [Fact]
        public async Task ListarOpcoes_Com200Locadoras_NaoTrunca()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();

            for (int id = 1; id <= 200; id++)
            {
                AdicionarLocadora(repositorio, id, "Locadora " + id.ToString("D3"), true);
            }

            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService());

            ReturnPlataformaLocadoraOpcoesVO resposta = await servico.ListarOpcoesAsync();

            Assert.Equal(200, resposta.Itens.Count);
            Assert.False(resposta.Truncado);
        }

        [Fact]
        public async Task ListarOpcoes_OperadoraEExcluidaFicamFora_DesativadaFicaComEtiqueta()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            AdicionarLocadora(repositorio, 1, "Ativa", true);
            AdicionarLocadora(repositorio, 2, "Desativada", false);
            repositorio.Empresas.Add(new Empresa { IdEmpresa = 3, NomeFantasia = "Operadora", Ativo = true, Operadora = true, Cidade = "C", Uf = "SP" });
            repositorio.Empresas.Add(new Empresa { IdEmpresa = 4, NomeFantasia = "Excluida", Ativo = true, Cidade = "C", Uf = "SP", DisabledAt = new DateTime(2026, 12, 1, 9, 0, 0) });
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService());

            ReturnPlataformaLocadoraOpcoesVO resposta = await servico.ListarOpcoesAsync();

            Assert.Equal(2, resposta.Itens.Count);
            Assert.DoesNotContain(resposta.Itens, item => item.IdLocadora == 3);
            Assert.DoesNotContain(resposta.Itens, item => item.IdLocadora == 4);
            Assert.False(resposta.Itens.Single(item => item.IdLocadora == 1).Desativada);
            Assert.True(resposta.Itens.Single(item => item.IdLocadora == 2).Desativada);
        }

        [Fact]
        public async Task ListarOpcoes_OrdemPorNomeFantasiaEDepoisId()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            AdicionarLocadora(repositorio, 3, "Beta", true);
            AdicionarLocadora(repositorio, 2, "Alfa", true);
            AdicionarLocadora(repositorio, 1, "Alfa", true);
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService());

            ReturnPlataformaLocadoraOpcoesVO resposta = await servico.ListarOpcoesAsync();

            Assert.Equal(new[] { 1, 2, 3 }, resposta.Itens.Select(item => item.IdLocadora).ToArray());
        }

        [Fact]
        public async Task ListarOpcoes_RegistroSoComOperadorEContagens()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            AdicionarLocadora(repositorio, 1, "Alfa", true);
            AdicionarLocadora(repositorio, 2, "Beta", true);
            FakeLogService log = new FakeLogService();
            PlataformaLocadoraService servico = CriarServico(repositorio, log);

            await servico.ListarOpcoesAsync();

            Assert.Contains("Plataforma locadoras OPCOES: operador 1, itens 2, truncado False.", log.Snapshot());
        }
    }
}
