using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da lista de locacoes da plataforma: locadora, situacao (nome do enum; EM_ANDAMENTO inclui as atrasadas; ausente =
    /// todas), periodo pela data da retirada e a janela da pagina. Sem campo de cliente, de placa ou de valor. Validado por
    /// FiltroPlataformaLocacaoVOValidator.
    /// </summary>
    public class FiltroPlataformaLocacaoVO : FiltroPlataformaComprasVO
    {
        /// <summary>Situacao da locacao (opcional). Nulo = todas.</summary>
        public StatusLocacao? Situacao { get; set; }
    }
}
