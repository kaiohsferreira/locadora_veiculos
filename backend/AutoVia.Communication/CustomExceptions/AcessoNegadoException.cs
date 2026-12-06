namespace AutoVia.Communication.CustomExceptions
{
    /// <summary>
    /// Acesso recusado por regra da plataforma (ex.: a equipe da plataforma tentando gravar, ou uma conta que nao e da
    /// equipe pedindo o filtro de outra locadora). Nao depende de politica de cargo: essa recusa sai antes, pela
    /// autorizacao. O middleware de erro converte em HTTP 403 com ProblemDetails (titulo de acesso negado). A mensagem
    /// deve vir de ConstantsMessage.
    /// </summary>
    public class AcessoNegadoException : Exception
    {
        public AcessoNegadoException(string message)
            : base(message)
        {
        }
    }
}
