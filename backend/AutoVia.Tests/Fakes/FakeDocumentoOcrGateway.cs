using AutoVia.Communication.Enums;
using AutoVia.Integrations.Communication.Documento;
using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Integrations.Interfaces;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// Gateway de documento em memoria (lote 4, 30/11/2026): devolve a CNH sintetica do FAKE, com confianca 0,97, e confianca
    /// baixa (0,60) quando o nome do arquivo traz 'baixa-confianca'. Guarda as imagens recebidas e pode lancar uma excecao
    /// para testar a falha do provedor. Nao chama rede nem banco.
    /// </summary>
    public class FakeDocumentoOcrGateway : IDocumentoOcrGateway
    {
        /// <summary>Imagens recebidas, na ordem.</summary>
        public List<CnhImagem> Imagens { get; } = new List<CnhImagem>();

        /// <summary>Excecao a lancar no lugar do resultado (nula = devolve a leitura sintetica).</summary>
        public Exception? ExcecaoLancada { get; set; }

        /// <summary>Confianca minima de teste (a mesma do seed: 0,85).</summary>
        public const decimal ConfiancaMinimaDeTeste = 0.85m;

        /// <summary>Devolve a leitura sintetica (ou lanca a excecao configurada).</summary>
        public Task<CnhLeituraResultado> LerCnhAsync(CnhImagem imagem, CancellationToken cancellationToken = default)
        {
            Imagens.Add(imagem);

            if (ExcecaoLancada != null)
            {
                throw ExcecaoLancada;
            }

            bool baixa = imagem.NomeArquivo.Contains(ConstantsDocumento.FakeMarcadorBaixaConfianca, StringComparison.OrdinalIgnoreCase);
            decimal confianca = baixa ? ConstantsDocumento.FakeConfiancaBaixa : ConstantsDocumento.FakeConfianca;

            CnhLeituraResultado resultado = new CnhLeituraResultado
            {
                NumeroCnh = ConstantsDocumento.FakeNumeroCnh,
                ConfiancaNumero = confianca,
                Categoria = CategoriaCnh.B,
                ConfiancaCategoria = confianca,
                Validade = new DateOnly(2030, 12, 31),
                ConfiancaValidade = confianca,
                ConfiancaGeral = confianca,
                ConfiancaMinima = ConfiancaMinimaDeTeste,
                RequerConferenciaManual = confianca < ConfiancaMinimaDeTeste,
                ModeloOcr = "modelo-de-teste",
                Provedor = ConstantsDocumento.ProvedorFake
            };

            return Task.FromResult(resultado);
        }
    }
}
