using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IResultadoFrotaRepository de teste, sem banco. Guarda as ordens da locadora e aplica as MESMAS condicoes do repositorio
    /// real (nao desativada; saida no periodo para as encerradas; sem saida para as abertas). FalharConsulta faz qualquer
    /// consulta lancar excecao, para o teste conferir o log e o relancamento.
    /// </summary>
    public class FakeResultadoFrotaRepository : IResultadoFrotaRepository
    {
        public FakeResultadoFrotaRepository(List<OrdemFake> ordens)
        {
            Ordens = ordens;
        }

        /// <summary>Ordens da locadora do teste (ativas e desativadas, encerradas e abertas).</summary>
        public List<OrdemFake> Ordens { get; }

        /// <summary>Quando verdadeiro, toda consulta lanca InvalidOperationException (falha simulada).</summary>
        public bool FalharConsulta { get; set; }

        public Task<List<CustoManutencaoTipoRegistro>> SomarCustoEncerradasPorTipoAsync(DateOnly de, DateOnly ate)
        {
            LancarSeConfigurado();

            List<CustoManutencaoTipoRegistro> registros = Encerradas(de, ate)
                .GroupBy(x => x.Tipo)
                .Select(grupo => new CustoManutencaoTipoRegistro
                {
                    Tipo = grupo.Key,
                    Custo = grupo.Sum(x => x.Custo)
                })
                .ToList();

            return Task.FromResult(registros);
        }

        public Task<List<PeriodoOrdemRegistro>> ListarPeriodosOrdensEncerradasAsync(DateOnly de, DateOnly ate)
        {
            LancarSeConfigurado();

            List<PeriodoOrdemRegistro> registros = Encerradas(de, ate)
                .Select(x => new PeriodoOrdemRegistro
                {
                    DataEntrada = x.Entrada,
                    DataSaida = x.Saida!.Value
                })
                .ToList();

            return Task.FromResult(registros);
        }

        public Task<List<OrdensAbertasTipoRegistro>> ContarOrdensAbertasPorTipoAsync()
        {
            LancarSeConfigurado();

            List<OrdensAbertasTipoRegistro> registros = Ordens
                .Where(x => x.Ativa && !x.Saida.HasValue)
                .GroupBy(x => x.Tipo)
                .Select(grupo => new OrdensAbertasTipoRegistro
                {
                    Tipo = grupo.Key,
                    Quantidade = grupo.Count()
                })
                .ToList();

            return Task.FromResult(registros);
        }

        /// <summary>Ordens ativas com saida em [de, ate] (inclusive nos dois lados); as de custo nulo tambem entram.</summary>
        private List<OrdemFake> Encerradas(DateOnly de, DateOnly ate)
        {
            return Ordens
                .Where(x => x.Ativa && x.Saida.HasValue && x.Saida.Value >= de && x.Saida.Value <= ate)
                .ToList();
        }

        private void LancarSeConfigurado()
        {
            if (FalharConsulta)
            {
                throw new InvalidOperationException("falha simulada da consulta");
            }
        }
    }

    /// <summary>Uma ordem de manutencao no fake: tipo, custo (pode ser nulo), entrada, saida (nula quando aberta) e se esta ativa.</summary>
    public sealed record OrdemFake(TipoManutencao Tipo, decimal? Custo, DateOnly Entrada, DateOnly? Saida, bool Ativa = true);
}
