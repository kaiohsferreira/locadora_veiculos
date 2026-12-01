using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Unicidade do e-mail de usuario na plataforma: um mesmo e-mail nao pode existir em dois usuarios, sejam clientes
    /// ou funcionarios de qualquer locadora. E o unico ponto da regra; os servicos de cliente, locadora e equipe chamam so este.
    /// </summary>
    public interface IUnicidadeUsuarioService
    {
        /// <summary>Indica se o e-mail ja esta em uso por cliente (qualquer status, ativo) ou por funcionario (DisabledAt nulo, de qualquer locadora). Nao grava nada e nunca informa o perfil.</summary>
        Task<bool> EmailEmUsoAsync(string email);
    }
}
