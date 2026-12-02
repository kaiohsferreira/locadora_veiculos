using AutoVia.Communication.ViewObjects.Plataforma;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Bloquear e desbloquear o cliente na plataforma inteira (administrador da operadora). Nao e exclusao: o cliente
    /// continua existente, com os mesmos CPF e e-mail, e as reservas e locacoes dele seguem como estao.
    /// </summary>
    public interface IPlataformaClienteSituacaoService
    {
        /// <summary>
        /// Bloqueia (ativo = false) ou desbloqueia (ativo = true) o cliente. Cliente inexistente ou desativado lanca NotFoundException.
        /// A sessao do cliente e invalidada sempre, inclusive quando o estado ja era o pedido.
        /// </summary>
        Task AlterarSituacaoClienteAsync(int idCliente, SituacaoClienteVO situacaoVO);
    }
}
