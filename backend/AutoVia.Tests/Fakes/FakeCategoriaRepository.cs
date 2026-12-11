using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// ICategoriaRepository em memoria, com as mesmas regras do CategoriaRepository real:
    /// ignora desativadas em todas as buscas (exceto as WithDisableds), compara o nome com Trim e sem diferenciar
    /// maiusculas, ordena por nome e pagina por deslocamento/quantidade. A listagem da plataforma (WithDisableds) desempata
    /// por id, igual ao ORDER BY nome, id_categoria do SQL de producao.
    /// Adicionar() serve para os testes semearem dados, inclusive desativados.
    /// DefinirVeiculosAtivos() semeia a contagem de veiculos ativos por categoria (de qualquer locadora).
    /// </summary>
    public class FakeCategoriaRepository : ICategoriaRepository
    {
        private readonly List<Categoria> _categorias = new List<Categoria>();
        private readonly Dictionary<int, int> _veiculosAtivosPorCategoria = new Dictionary<int, int>();
        private readonly Dictionary<int, int> _locadorasAtivasPorCategoria = new Dictionary<int, int>();
        private int _proximoId = 1;

        /// <summary>Quantas vezes a contagem agrupada de veiculos foi chamada (o servico deve chamar uma vez por pagina).</summary>
        public int ChamadasContagemPorCategoria { get; private set; }

        /// <summary>Quando true, UpdateAsync devolve false sem alterar nada (simula id nao encontrado no banco).</summary>
        public bool ForcarUpdateFalse { get; set; }

        /// <summary>Quando nao for null, FindByIdAsync (e as buscas por id com desativadas) lancam esta excecao (simula falha do banco).</summary>
        public Exception? ExcecaoAoBuscarPorId { get; set; }

        /// <summary>Quando nao for null, as listagens e as contagens da plataforma lancam esta excecao (simula falha do banco).</summary>
        public Exception? ExcecaoAoListar { get; set; }

        /// <summary>Categorias gravadas (ativas e desativadas), para os testes conferirem o que foi inserido ou recusado.</summary>
        public IReadOnlyList<Categoria> Armazenados => _categorias;

        /// <summary>Semeia uma categoria (ativa ou desativada) sem passar pelo servico. Se o id for 0, gera um.</summary>
        public void Adicionar(Categoria categoria)
        {
            if (categoria.IdCategoria == 0)
            {
                categoria.IdCategoria = _proximoId;
            }

            if (categoria.IdCategoria >= _proximoId)
            {
                _proximoId = categoria.IdCategoria + 1;
            }

            _categorias.Add(Copiar(categoria));
        }

        /// <summary>Semeia a quantidade de veiculos ativos de uma categoria (todas as locadoras somadas) e em quantas locadoras distintas estao (sem veiculo, zero).</summary>
        public void DefinirVeiculosAtivos(int idCategoria, int quantidade, int quantidadeLocadoras = 1)
        {
            _veiculosAtivosPorCategoria[idCategoria] = quantidade;
            _locadorasAtivasPorCategoria[idCategoria] = quantidade > 0 ? quantidadeLocadoras : 0;
        }

        /// <summary>Lista as categorias ativas ordenadas por nome, na pagina pedida.</summary>
        public Task<List<Categoria>> FindAllAsync(int deslocamento, int quantidade)
        {
            List<Categoria> categorias = _categorias
                .Where(x => x.DisabledAt == null)
                .OrderBy(x => x.Nome)
                .Skip(deslocamento)
                .Take(quantidade)
                .Select(x => Copiar(x))
                .ToList();

            return Task.FromResult(categorias);
        }

        /// <summary>Conta as categorias ativas.</summary>
        public Task<int> CountAsync()
        {
            int total = _categorias.Count(x => x.DisabledAt == null);

            return Task.FromResult(total);
        }

        /// <summary>Busca uma categoria ativa pelo id; null se nao existir.</summary>
        public Task<Categoria?> FindByIdAsync(int idCategoria)
        {
            if (ExcecaoAoBuscarPorId != null)
            {
                throw ExcecaoAoBuscarPorId;
            }

            Categoria? encontrada = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria && x.DisabledAt == null);
            Categoria? copia = null;

            if (encontrada != null)
            {
                copia = Copiar(encontrada);
            }

            return Task.FromResult(copia);
        }

        /// <summary>Verifica se existe categoria ativa com o mesmo nome (Trim, sem diferenciar maiusculas), ignorando o id informado.</summary>
        public Task<bool> ExistsByNomeAsync(string nome, int? idCategoriaIgnorada)
        {
            string nomeComparacao = nome.Trim().ToLower();

            bool existe = _categorias.Any(x =>
                x.DisabledAt == null &&
                (!idCategoriaIgnorada.HasValue || x.IdCategoria != idCategoriaIgnorada.Value) &&
                x.Nome.Trim().ToLower() == nomeComparacao);

            return Task.FromResult(existe);
        }

        /// <summary>Grava uma nova categoria com id gerado, CreatedAt = UpdatedAt = DateTime.Now e DisabledAt = null.</summary>
        public Task<Categoria> InsertAsync(Categoria categoria)
        {
            DateTime agora = DateTime.Now;

            categoria.IdCategoria = _proximoId;
            _proximoId++;
            categoria.CreatedAt = agora;
            categoria.UpdatedAt = agora;
            categoria.DisabledAt = null;

            _categorias.Add(Copiar(categoria));

            return Task.FromResult(categoria);
        }

        /// <summary>Atualiza Nome, Descricao e ValorDiariaBase da categoria ativa; false se nao achar.</summary>
        public Task<bool> UpdateAsync(Categoria categoria)
        {
            if (ForcarUpdateFalse)
            {
                return Task.FromResult(false);
            }

            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == categoria.IdCategoria && x.DisabledAt == null);

            if (salva == null)
            {
                return Task.FromResult(false);
            }

            salva.Nome = categoria.Nome;
            salva.Descricao = categoria.Descricao;
            salva.ValorDiariaBase = categoria.ValorDiariaBase;
            salva.UpdatedAt = DateTime.Now;

            return Task.FromResult(true);
        }

        /// <summary>Lista as categorias da situacao pedida (TODAS, ATIVAS ou DESATIVADAS), por nome, na pagina pedida.</summary>
        public Task<List<Categoria>> FindAllWithDisabledsAsync(SituacaoCategoriaFiltro situacao, int deslocamento, int quantidade)
        {
            if (ExcecaoAoListar != null)
            {
                throw ExcecaoAoListar;
            }

            List<Categoria> categorias = _categorias
                .Where(x => CorrespondeASituacao(x, situacao))
                .OrderBy(x => x.Nome)
                .ThenBy(x => x.IdCategoria)
                .Skip(deslocamento)
                .Take(quantidade)
                .Select(x => Copiar(x))
                .ToList();

            return Task.FromResult(categorias);
        }

        /// <summary>Conta as categorias da situacao pedida.</summary>
        public Task<int> CountWithDisabledsAsync(SituacaoCategoriaFiltro situacao)
        {
            if (ExcecaoAoListar != null)
            {
                throw ExcecaoAoListar;
            }

            int total = _categorias.Count(x => CorrespondeASituacao(x, situacao));

            return Task.FromResult(total);
        }

        /// <summary>Busca uma categoria pelo id, ativa ou desativada; null se nao existir.</summary>
        public Task<Categoria?> FindByIdWithDisabledsAsync(int idCategoria)
        {
            if (ExcecaoAoBuscarPorId != null)
            {
                throw ExcecaoAoBuscarPorId;
            }

            Categoria? encontrada = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria);
            Categoria? copia = null;

            if (encontrada != null)
            {
                copia = Copiar(encontrada);
            }

            return Task.FromResult(copia);
        }

        /// <summary>Nomes das categorias ativas, menos a ignorada.</summary>
        public Task<List<string>> FindNomesAtivosAsync(int? idCategoriaIgnorada)
        {
            List<string> nomes = _categorias
                .Where(x => x.DisabledAt == null && (!idCategoriaIgnorada.HasValue || x.IdCategoria != idCategoriaIgnorada.Value))
                .Select(x => x.Nome)
                .ToList();

            return Task.FromResult(nomes);
        }

        /// <summary>Desativa a categoria ativa (DisabledAt preenchido, UpdatedAt agora); false se nao achar a ativa.</summary>
        public Task<bool> DesativarAsync(int idCategoria)
        {
            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria && x.DisabledAt == null);

            if (salva == null)
            {
                return Task.FromResult(false);
            }

            salva.Disable();

            return Task.FromResult(true);
        }

        /// <summary>Reativa a categoria desativada (DisabledAt zerado, UpdatedAt agora); false se nao achar a desativada.</summary>
        public Task<bool> ReativarAsync(int idCategoria)
        {
            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria && x.DisabledAt != null);

            if (salva == null)
            {
                return Task.FromResult(false);
            }

            salva.DisabledAt = null;
            salva.UpdatedAt = DateTime.Now;

            return Task.FromResult(true);
        }

        /// <summary>Quando verdadeiro, AtualizarChaveFotoAsync lanca falha (simula o banco recusando a gravacao da foto).</summary>
        public bool FalharAtualizacaoChaveFoto { get; set; }

        /// <summary>Chaves gravadas por AtualizarChaveFotoAsync, na ordem (null = zerou a foto).</summary>
        public List<string?> ChavesGravadas { get; } = new List<string?>();

        /// <summary>
        /// Gravacao condicionada, como a do repositorio real: so grava se a categoria ativa tem a chave esperada (nulo = sem foto).
        /// AoIniciarGravacaoChaveFoto roda uma vez antes de conferir (simula outro envio que muda a chave no meio).
        /// </summary>
        public Task<bool> AtualizarChaveFotoSeIgualAsync(int idCategoria, string? chaveEsperada, string? chaveNova)
        {
            TentativasDeGravacao++;
            if (TentativasDeGravacao > LimiteDeChamadasDeGravacao)
            {
                throw new InvalidOperationException("Laco sem fim: mais gravacoes que o limite do teste");
            }

            ExecutarGancho();

            if (FalharAtualizacaoChaveFoto)
            {
                throw new InvalidOperationException("Banco indisponivel no teste");
            }

            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria && x.DisabledAt == null);

            if (salva == null || salva.ChaveFoto != chaveEsperada)
            {
                return Task.FromResult(false);
            }

            salva.ChaveFoto = chaveNova;
            salva.UpdatedAt = DateTime.Now;
            ChavesGravadas.Add(chaveNova);

            if (GravarEDepoisFalhar)
            {
                throw new InvalidOperationException("Falha depois da gravacao (teste)");
            }

            return Task.FromResult(true);
        }

        /// <summary>Zeragem da remocao, como a do repositorio real: so o id e a chave removida (sem exigir categoria ativa).</summary>
        public Task<bool> ZerarChaveFotoSeIgualWithDisabledsAsync(int idCategoria, string chaveRemovida)
        {
            ExecutarGancho();

            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria);

            if (salva == null || salva.ChaveFoto != chaveRemovida)
            {
                return Task.FromResult(false);
            }

            salva.ChaveFoto = null;
            salva.UpdatedAt = DateTime.Now;
            ChavesGravadas.Add(null);

            return Task.FromResult(true);
        }

        /// <summary>Quantas gravacoes condicionadas (envio) foram tentadas.</summary>
        public int TentativasDeGravacao { get; private set; }

        /// <summary>Quando verdadeiro, a gravacao grava a chave e depois lanca (falha depois da gravacao, como um erro ao confirmar).</summary>
        public bool GravarEDepoisFalhar { get; set; }

        /// <summary>Limite de gravacoes do duplo: passar dele lanca (um laco sem fim falha o teste em vez de travar).</summary>
        public const int LimiteDeChamadasDeGravacao = 50;

        private void ExecutarGancho()
        {
            if (AoIniciarGravacaoChaveFoto != null)
            {
                Action<FakeCategoriaRepository> gancho = AoIniciarGravacaoChaveFoto;
                AoIniciarGravacaoChaveFoto = null;
                gancho(this);
            }
        }

        /// <summary>Gancho de uma vez: roda antes da proxima gravacao condicionada (a chave pode mudar la dentro, como num envio concorrente).</summary>
        public Action<FakeCategoriaRepository>? AoIniciarGravacaoChaveFoto { get; set; }

        /// <summary>Muda a chave guardada da categoria, como outro envio ou remocao faria (sem passar pelo servico).</summary>
        public void DefinirChaveFoto(int idCategoria, string? chave)
        {
            Categoria? salva = _categorias.FirstOrDefault(x => x.IdCategoria == idCategoria);

            if (salva != null)
            {
                salva.ChaveFoto = chave;
            }
        }

        /// <summary>Quantidade de veiculos ativos semeada para a categoria (0 se nao semeada).</summary>
        public Task<int> ContarVeiculosAtivosAsync(int idCategoria)
        {
            int total = _veiculosAtivosPorCategoria.ContainsKey(idCategoria) ? _veiculosAtivosPorCategoria[idCategoria] : 0;

            return Task.FromResult(total);
        }

        /// <summary>Quantidade de veiculos ativos semeada, para os ids informados (ids sem semeadura ficam fora do resultado).</summary>
        public Task<Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro>> ContarVeiculosAtivosPorCategoriaAsync(List<int> idsCategorias)
        {
            ChamadasContagemPorCategoria++;
            Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro> totais = new Dictionary<int, ContagemVeiculosAtivosCategoriaRegistro>();

            foreach (int id in idsCategorias)
            {
                if (_veiculosAtivosPorCategoria.ContainsKey(id))
                {
                    totais[id] = new ContagemVeiculosAtivosCategoriaRegistro(id, _veiculosAtivosPorCategoria[id], _locadorasAtivasPorCategoria[id]);
                }
            }

            return Task.FromResult(totais);
        }

        private static bool CorrespondeASituacao(Categoria categoria, SituacaoCategoriaFiltro situacao)
        {
            if (situacao == SituacaoCategoriaFiltro.ATIVAS)
            {
                return categoria.DisabledAt == null;
            }

            if (situacao == SituacaoCategoriaFiltro.DESATIVADAS)
            {
                return categoria.DisabledAt != null;
            }

            return true;
        }

        /// <summary>Copia os campos da categoria, para que o chamador nao altere o armazenamento sem passar pelo repositorio.</summary>
        private static Categoria Copiar(Categoria origem)
        {
            Categoria copia = new Categoria
            {
                IdCategoria = origem.IdCategoria,
                Nome = origem.Nome,
                Descricao = origem.Descricao,
                ValorDiariaBase = origem.ValorDiariaBase,
                ChaveFoto = origem.ChaveFoto,
                CreatedAt = origem.CreatedAt,
                UpdatedAt = origem.UpdatedAt,
                DisabledAt = origem.DisabledAt
            };

            return copia;
        }
    }
}
