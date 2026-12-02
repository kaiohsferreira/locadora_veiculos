namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de entrada da busca de clientes (POST /api/plataforma/clientes/busca). O termo e obrigatorio e vai no corpo, nunca na URL:
    /// nome com 3 letras ou mais, CPF completo ou e-mail completo. Nao existe lista aberta de clientes.
    /// </summary>
    public class BuscaPlataformaClienteVO
    {
        /// <summary>Termo da busca (obrigatorio, ate 60 caracteres). Sem termo valido o servidor responde 400.</summary>
        public string? Termo { get; set; }
    }
}
