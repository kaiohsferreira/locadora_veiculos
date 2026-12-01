using AutoVia.Communication.ViewObjects.Clientes;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>Leitura automatica da CNH (P2-BE-04, RF-09): le a imagem enviada na hora. Nao grava a imagem nem o resultado.</summary>
    public interface ILeituraCnhService
    {
        /// <summary>
        /// Le numero, categoria e validade da CNH a partir do conteudo da imagem (JPG ou PNG, ja validada na entrada) e devolve
        /// os dados sugeridos com as confiancas. O nome do arquivo so serve para o provedor e nunca vai para o log.
        /// </summary>
        Task<ReturnLeituraCnhVO> LerAsync(byte[] conteudo, string nomeArquivo, CancellationToken cancellationToken = default);
    }
}
