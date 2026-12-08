using System.Collections.Generic;

namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// Ficha que mostra a galeria publica do veiculo (fotos com URL assinada) e o aviso geral quando alguma foto nao pode ser
    /// assinada. Implementada pela ficha de aluguel e pelo detalhe do seminovo a venda.
    /// </summary>
    public interface IComGaleriaFotos
    {
        /// <summary>Galeria do veiculo: fotos ativas, na ordem de exibicao, com URL assinada e miniatura quando houver.</summary>
        List<FotoCapaVeiculoVO> Fotos { get; set; }

        /// <summary>Aviso geral quando alguma foto ou miniatura nao pode ser assinada; nulo quando nao ha erro.</summary>
        string? ErroFotos { get; set; }
    }
}
