using AutoVia.Communication.Enums;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Consultas da tela 10 (custo e resultado da frota, lote 4 de 30/11/2026) sobre as ordens de manutencao. Todas rodam no
    /// banco com o filtro global "Empresa" do contexto e DisabledAt nulo. Sem bypass de isolamento.
    /// </summary>
    public interface IResultadoFrotaRepository
    {
        /// <summary>Custo das ordens encerradas no periodo (data de saida em [de, ate]), somado por tipo. Custo nulo nao soma.</summary>
        Task<List<CustoManutencaoTipoRegistro>> SomarCustoEncerradasPorTipoAsync(DateOnly de, DateOnly ate);

        /// <summary>Entrada e saida de cada ordem encerrada no periodo (inclui as de custo nulo): base do tempo medio e da quantidade.</summary>
        Task<List<PeriodoOrdemRegistro>> ListarPeriodosOrdensEncerradasAsync(DateOnly de, DateOnly ate);

        /// <summary>Ordens abertas (sem data de saida) da locadora, contadas por tipo.</summary>
        Task<List<OrdensAbertasTipoRegistro>> ContarOrdensAbertasPorTipoAsync();
    }

    /// <summary>Custo somado de um tipo de ordem no periodo. O custo e nulo quando nenhuma ordem daquele tipo tem custo.</summary>
    public class CustoManutencaoTipoRegistro
    {
        /// <summary>Tipo da ordem (PREVENTIVA ou CORRETIVA).</summary>
        public TipoManutencao Tipo { get; set; }

        /// <summary>Soma do custo das ordens do tipo no periodo; nulo quando todas estao sem custo.</summary>
        public decimal? Custo { get; set; }
    }

    /// <summary>Datas de uma ordem encerrada no periodo: entrada e saida (saida sempre preenchida).</summary>
    public class PeriodoOrdemRegistro
    {
        /// <summary>Data de entrada na oficina.</summary>
        public DateOnly DataEntrada { get; set; }

        /// <summary>Data de saida da oficina (ordem encerrada).</summary>
        public DateOnly DataSaida { get; set; }
    }

    /// <summary>Quantidade de ordens abertas de um tipo.</summary>
    public class OrdensAbertasTipoRegistro
    {
        /// <summary>Tipo da ordem (PREVENTIVA ou CORRETIVA).</summary>
        public TipoManutencao Tipo { get; set; }

        /// <summary>Quantidade de ordens abertas do tipo.</summary>
        public int Quantidade { get; set; }
    }
}
