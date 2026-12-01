using Microsoft.AspNetCore.Http;

namespace AutoVia.Api.Requests.CategoriaFoto
{
    /// <summary>
    /// Formulario multipart do envio da foto da categoria. Tem EXATAMENTE a propriedade Foto (campo "foto"): sem id da categoria
    /// (vem da rota) e sem id de funcionario (vem da sessao).
    /// </summary>
    public sealed class EnviarFotoCategoriaRequest
    {
        /// <summary>Arquivo JPEG ou PNG (um so).</summary>
        public IFormFile? Foto { get; set; }
    }
}
