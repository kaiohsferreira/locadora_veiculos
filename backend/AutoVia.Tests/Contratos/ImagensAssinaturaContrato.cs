using AutoVia.Helpers;
using AutoVia.Tests.Frota;
using SkiaSharp;
using System;
using System.Collections.Generic;

namespace AutoVia.Tests.Contratos
{
    /// <summary>Imagens reais e entradas adversas para testar a validacao completa da assinatura sem arquivos ou rede.</summary>
    public static class ImagensAssinaturaContrato
    {
        public static string PngValido()
        {
            return Convert.ToBase64String(ImagensDeTesteFoto.GerarPng(600, 200, SKColors.Black));
        }

        public static IEnumerable<object[]> Invalidas()
        {
            byte[] png = Convert.FromBase64String(PngValido());
            yield return new object[] { Convert.ToBase64String(ConstantsValues.ContratoAssinaturaCabecalhoPng) };
            // Preserva IHDR e o inicio de IDAT, mas remove pixels comprimidos do fim.
            yield return new object[] { Convert.ToBase64String(png.AsSpan(0, png.Length / 2).ToArray()) };
            yield return new object[] { Convert.ToBase64String(ImagensDeTesteFoto.GerarJpeg(20, 20, SKColors.Black)) };
            yield return new object[] { Convert.ToBase64String(ImagensDeTesteFoto.PngQueDeclaraDimensoes(4097, 1)) };
            yield return new object[] { Convert.ToBase64String(ImagensDeTesteFoto.PngQueDeclaraDimensoes(1, 4097)) };
            yield return new object[] { Convert.ToBase64String(ImagensDeTesteFoto.PngQueDeclaraDimensoes(2001, 2000)) };
        }
    }
}
