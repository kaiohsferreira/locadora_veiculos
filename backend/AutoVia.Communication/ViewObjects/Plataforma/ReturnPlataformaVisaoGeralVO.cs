using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Visao geral da plataforma (so quantidades): o periodo que valeu (de e ate, sempre preenchidos), o bloco "agora" (sem
    /// periodo) e o bloco "no periodo". Nenhum campo decimal, nenhum valor em reais, nenhum dado de pessoa.
    /// </summary>
    public class ReturnPlataformaVisaoGeralVO
    {
        /// <summary>Data inicial aplicada pelo servidor (sem datas na consulta, os ultimos 30 dias).</summary>
        public DateOnly De { get; set; }

        /// <summary>Data final aplicada pelo servidor, incluida.</summary>
        public DateOnly Ate { get; set; }

        /// <summary>Data inicial aplicada no formato dd/MM/yyyy.</summary>
        public string DeStr { get; set; } = string.Empty;

        /// <summary>Data final aplicada no formato dd/MM/yyyy.</summary>
        public string AteStr { get; set; } = string.Empty;

        /// <summary>Bloco que nao depende do periodo (situacoes em aberto, sem datas).</summary>
        public ReturnPlataformaVisaoAgoraVO Agora { get; set; } = new ReturnPlataformaVisaoAgoraVO();

        /// <summary>Bloco que depende do periodo aplicado.</summary>
        public ReturnPlataformaVisaoPeriodoVO NoPeriodo { get; set; } = new ReturnPlataformaVisaoPeriodoVO();
    }
}
