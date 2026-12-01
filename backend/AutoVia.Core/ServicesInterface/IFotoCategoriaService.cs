using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Foto da categoria nas respostas de leitura (lista, detalhe e lista da plataforma). Uma assinatura em lote por resposta; categoria
    /// sem foto nao chama o armazenamento. Falha do armazenamento vira erroFotoCategoria nos itens que tem foto (200); cancelamento e
    /// excecao nao prevista sobem.
    /// </summary>
    public interface IFotoCategoriaService
    {
        /// <summary>
        /// Zera fotoCategoria e erroFotoCategoria de cada item e preenche os que tem foto, casando pelo IdCategoria. A chave nunca sai.
        /// </summary>
        Task PreencherAsync(IReadOnlyCollection<Categoria> categorias, IReadOnlyCollection<ReturnCategoriaVO> itens, CancellationToken cancellationToken = default);
    }
}
