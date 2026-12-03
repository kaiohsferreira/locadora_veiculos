using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Parametros de uma consulta de locacoes da plataforma: locadora, situacao, periodo (data da retirada), a janela da pagina e
    /// o instante unico da requisicao (Agora), usado no calculo de ATRASADA. Nao tem campo de cliente, de placa ou de valor.
    /// </summary>
    public class PlataformaLocacaoConsulta
    {
        /// <summary>Id da locadora (nulo = todas, menos a operadora).</summary>
        public int? IdLocadora { get; set; }

        /// <summary>Situacao da locacao (nula = todas; EM_ANDAMENTO inclui as atrasadas).</summary>
        public StatusLocacao? Situacao { get; set; }

        /// <summary>Data inicial do periodo (nula quando nao ha limite de data).</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final do periodo, incluida (nula quando nao ha limite de data).</summary>
        public DateOnly? Ate { get; set; }

        /// <summary>Quantidade de linhas a pular (pagina menos 1 vezes o tamanho).</summary>
        public int Deslocamento { get; set; }

        /// <summary>Quantidade de linhas da pagina.</summary>
        public int Quantidade { get; set; }

        /// <summary>Instante unico da requisicao (IRelogio.Agora lido uma vez), usado na linha, no filtro e na contagem.</summary>
        public DateTime Agora { get; set; }
    }
}
