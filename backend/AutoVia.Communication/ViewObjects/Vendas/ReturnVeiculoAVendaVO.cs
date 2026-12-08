using AutoVia.Communication.ViewObjects.Frota;
using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Vendas
{
    /// <summary>
    /// VO de saida do detalhe publico do seminovo a venda (GET /api/veiculos/a-venda/{id}). Traz o VO do catalogo, sem nada
    /// alem dele, mais a galeria de fotos e o aviso geral da galeria. A lista do catalogo continua no ReturnVeiculoCatalogoVO,
    /// sem fotos.
    /// </summary>
    public class ReturnVeiculoAVendaVO : ReturnVeiculoCatalogoVO, IComGaleriaFotos
    {
        /// <summary>Galeria do veiculo: ate 15 fotos ativas, na ordem de exibicao, a primeira e a capa. Lista vazia sem foto cadastrada.</summary>
        public List<FotoCapaVeiculoVO> Fotos { get; set; } = new List<FotoCapaVeiculoVO>();

        /// <summary>Aviso geral quando alguma foto ou miniatura da galeria nao pode ser assinada; nulo quando nao ha erro.</summary>
        public string? ErroFotos { get; set; }
    }
}
