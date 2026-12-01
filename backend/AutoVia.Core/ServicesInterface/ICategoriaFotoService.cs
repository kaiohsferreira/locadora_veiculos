using AutoVia.Communication.ViewObjects.Frota;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Foto da categoria (uma por categoria): envio ou troca e remocao, so para o administrador da operadora (politica na classe do controller).
    /// Envio: categoria ativa, processamento, objeto novo, chave gravada e objeto antigo removido. Remocao: objeto primeiro, chave zerada depois.
    /// </summary>
    public interface ICategoriaFotoService
    {
        /// <summary>
        /// Envia ou troca a foto da categoria ativa. Devolve a categoria com fotoCategoria assinada. Categoria inexistente ou desativada: 404.
        /// Falha ao gravar a chave: o objeto novo sai do armazenamento e a excecao segue.
        /// </summary>
        Task<ReturnCategoriaVO> EnviarAsync(int idCategoria, byte[]? conteudo, string? contentType, CancellationToken cancellationToken = default);

        /// <summary>
        /// Remove a foto da categoria: apaga o objeto primeiro (falha vira 502 e nada muda) e so depois zera a chave. Sem foto, nao faz nada.
        /// </summary>
        Task RemoverAsync(int idCategoria, CancellationToken cancellationToken = default);
    }
}
