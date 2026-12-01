using Microsoft.AspNetCore.Http;

namespace AutoVia.Api.Requests.ClienteDocumento
{
    /// <summary>
    /// Formulario multipart da leitura da CNH (P2-BE-04, lote 4 de 30/11/2026): um so campo, arquivo (JPG ou PNG, ate 4 MB).
    /// Rota publica: sem id de cliente e sem id de locadora.
    /// </summary>
    public sealed class LerCnhRequest
    {
        /// <summary>Imagem da CNH (JPG ou PNG, ate 4 MB). Validada antes da action.</summary>
        public IFormFile? Arquivo { get; set; }
    }
}
