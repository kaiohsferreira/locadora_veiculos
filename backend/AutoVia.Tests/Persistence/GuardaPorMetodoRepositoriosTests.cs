using System.IO;
using System.Text.RegularExpressions;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Guarda POR METODO dos dezessete repositorios cobertos (um InlineData por arquivo; os metodos e a quantidade de cada simbolo
    /// estao em OcorrenciasEsperadas). Entre eles: CategoriaRepository, VendaRepository, ReservaRepository, PagamentoRepository, as
    /// tres bases da area da plataforma (PlataformaLocadoraRepository, PlataformaUsuarioRepository, PlataformaAluguelRepository) e
    /// PlataformaVendaRepository (ClienteDocumentoRepository e LocacaoRepository.Encerramento nao tem
    /// nenhum simbolo: a lista vazia prova isso). Cada ocorrencia dos simbolos de bypass da lista de
    /// IsolamentoEmpresaGuardasTests (filtro desligado, SQL bruto, busca por chave, conexao crua) e atribuida ao metodo
    /// que a contem. O teste falha se um simbolo aparecer em metodo fora da lista fechada, se um metodo listado perder
    /// o simbolo, ou se a quantidade dentro de um metodo mudar. A contagem por arquivo continua em IsolamentoEmpresaGuardasTests.
    /// </summary>
    public class GuardaPorMetodoRepositoriosTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string CaminhoReservaRepository = "AutoVia.Infrastructure/Repositories/ReservaRepository.cs";
        private const string CaminhoDisponibilidade = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Disponibilidade.cs";
        private const string CaminhoCatalogo = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Catalogo.cs";
        private const string CaminhoLocacaoRepository = "AutoVia.Infrastructure/Repositories/LocacaoRepository.cs";
        private const string CaminhoLocacaoEncerramento = "AutoVia.Infrastructure/Repositories/LocacaoRepository.Encerramento.cs";
        private const string CaminhoStatusVeiculo = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Status.cs";
        private const string CaminhoClienteDocumento = "AutoVia.Infrastructure/Repositories/ClienteDocumentoRepository.cs";
        private const string CaminhoManutencao = "AutoVia.Infrastructure/Repositories/ManutencaoRepository.cs";
        private const string CaminhoPagamento = "AutoVia.Infrastructure/Repositories/PagamentoRepository.cs";
        private const string CaminhoClienteLocadora = "AutoVia.Infrastructure/Repositories/ClienteLocadoraRepository.cs";
        private const string CaminhoPropostaCompraRepository = "AutoVia.Infrastructure/Repositories/PropostaCompraRepository.cs";
        private const string CaminhoVendaRepository = "AutoVia.Infrastructure/Repositories/VendaRepository.cs";
        private const string CaminhoCategoriaRepository = "AutoVia.Infrastructure/Repositories/CategoriaRepository.cs";
        private const string CaminhoPlataformaLocadoraRepository = "AutoVia.Infrastructure/Repositories/PlataformaLocadoraRepository.cs";
        private const string CaminhoPlataformaUsuarioRepository = "AutoVia.Infrastructure/Repositories/PlataformaUsuarioRepository.cs";
        private const string CaminhoPlataformaAluguelRepository = "AutoVia.Infrastructure/Repositories/PlataformaAluguelRepository.cs";
        private const string CaminhoPlataformaVendaRepository = "AutoVia.Infrastructure/Repositories/PlataformaVendaRepository.cs";
        private const string CaminhoPlataformaVisaoGeralRepository = "AutoVia.Infrastructure/Repositories/PlataformaVisaoGeralRepository.cs";
        private const string SeparadorMetodoSimbolo = "|";
        private const string PadraoDeclaracaoDeMetodo = @"^        (public|private)\s[^=]*?\s(\w+)\(";

        private static readonly Regex DeclaracaoDeMetodo = new Regex(PadraoDeclaracaoDeMetodo, RegexOptions.CultureInvariant);

        /// <summary>
        /// Lista fechada por arquivo: cada par "metodo|simbolo" aparece uma vez por ocorrencia permitida. Qualquer outro
        /// metodo, simbolo ou quantidade reprova. Motivos: ReservaRepository (quatro consultas nomeadas fora do filtro Empresa
        /// e a trava do veiculo, que tem SQL bruto); VeiculoRepository.Disponibilidade e VeiculoRepository.Catalogo (leituras
        /// publicas entre locadoras, sempre com locadora ativa); LocacaoRepository (trava de linha pela conexao crua, so no
        /// metodo que faz a trava); VeiculoRepository.Status (trava FOR UPDATE da troca manual de status, no metodo
        /// ConsultaTravaStatusVeiculo, com o id da locadora por parametro); ClienteLocadoraRepository (trava FOR UPDATE da linha do
        /// cliente no metodo ConsultaTravaCliente, item 6 de 20/11, com o id por parametro); PropostaCompraRepository (propostas
        /// do proprio cliente, com a posse pelo cliente do contexto).
        /// </summary>
        private static readonly Dictionary<string, string[]> OcorrenciasEsperadas = new Dictionary<string, string[]>
        {
            [CaminhoReservaRepository] = new string[]
            {
                "ConsultaVeiculoParaReserva" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaReservasDoVeiculo" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaReservasDoClienteLogado" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaTravaDoVeiculo" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaTravaDoVeiculo" + SeparadorMetodoSimbolo + "FromSql"
            },
            [CaminhoDisponibilidade] = new string[]
            {
                "ConsultaFrotaPublicaLocacao" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoCatalogo] = new string[]
            {
                "ConsultaCatalogo" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoLocacaoRepository] = new string[]
            {
                "ConsultaLocacoesDoClienteLogado" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "LockActiveRowAsync" + SeparadorMetodoSimbolo + "GetDbConnection("
            },
            [CaminhoStatusVeiculo] = new string[]
            {
                "ConsultaTravaStatusVeiculo" + SeparadorMetodoSimbolo + "FromSql"
            },
            [CaminhoLocacaoEncerramento] = new string[] { },
            [CaminhoClienteDocumento] = new string[] { },
            [CaminhoManutencao] = new string[]
            {
                "ConsultaTravaVeiculo" + SeparadorMetodoSimbolo + "FromSql"
            },
            [CaminhoClienteLocadora] = new string[]
            {
                "ConsultaTravaCliente" + SeparadorMetodoSimbolo + "FromSql"
            },
            [CaminhoPagamento] = new string[]
            {
                "ConsultaMeusPagamentos" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaTravaPagamento" + SeparadorMetodoSimbolo + "FromSql",
                "ConsultaTravaPagamentoDoCliente" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaTravaPagamentoDoCliente" + SeparadorMetodoSimbolo + "FromSql",
                "ConsultaTravaPagamentoDoAviso" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaTravaPagamentoDoAviso" + SeparadorMetodoSimbolo + "FromSql",
                "AtualizarAtrasosTodasLocadorasAsync" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "AtualizarAtrasosTodasLocadorasAsync" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "AtualizarAtrasosTodasLocadorasAsync" + SeparadorMetodoSimbolo + "ExecuteUpdate",
                "AtualizarAtrasosDaLocadoraAsync" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "AtualizarAtrasosDaLocadoraAsync" + SeparadorMetodoSimbolo + "ExecuteUpdate"
            },
            [CaminhoPropostaCompraRepository] = new string[]
            {
                "ConsultaPropostasDoClienteLogado" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoVendaRepository] = new string[]
            {
                "ConsultaTravaVeiculo" + SeparadorMetodoSimbolo + "FromSql",
                "ConsultaTravaEmpresa" + SeparadorMetodoSimbolo + "FromSql",
                "EfetivarAsync" + SeparadorMetodoSimbolo + "ExecuteSql"
            },
            [CaminhoCategoriaRepository] = new string[]
            {
                // Gravacao condicionada da chave da foto: UPDATE so na categoria (sem filtro de locadora), pela chave esperada. Nenhuma linha de outra locadora.
                "AtualizarChaveFotoSeIgualAsync" + SeparadorMetodoSimbolo + "ExecuteUpdate",
                // Zeragem da chave na remocao: UPDATE so pelo id e pela chave removida (categoria sem filtro de locadora).
                "ZerarChaveFotoSeIgualWithDisabledsAsync" + SeparadorMetodoSimbolo + "ExecuteUpdate",
                "ConsultaVeiculosAtivosDaCategoria" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaVeiculosAtivosPorCategoria" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoPlataformaLocadoraRepository] = new string[]
            {
                "ConsultaVeiculosDasLocadoras" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaFuncionariosDasLocadoras" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaVinculosDasLocadoras" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaLocacoesAbertasDasLocadoras" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaReservasAbertasDasLocadoras" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoPlataformaUsuarioRepository] = new string[]
            {
                "ConsultaFuncionariosDaGestao" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaVinculosDosClientes" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoPlataformaAluguelRepository] = new string[]
            {
                "ConsultaReservasParaPlataforma" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaLocacoesParaPlataforma" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoPlataformaVendaRepository] = new string[]
            {
                "ConsultaVendasParaPlataforma" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(",
                "ConsultaPropostasParaPlataforma" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            },
            [CaminhoPlataformaVisaoGeralRepository] = new string[]
            {
                "ConsultaVeiculosParaVisaoGeral" + SeparadorMetodoSimbolo + "SemEscopoEmpresa("
            }
        };

        /// <summary>Sobe a partir da pasta do teste ate achar o AutoVia.sln (raiz do backend).</summary>
        private static string RaizDoBackend()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null && !File.Exists(Path.Combine(pasta.FullName, NomeSolucao)))
            {
                pasta = pasta.Parent;
            }

            Assert.NotNull(pasta);

            return pasta!.FullName;
        }

        /// <summary>
        /// Pares "metodo|simbolo", um por ocorrencia, na ordem do arquivo. O metodo e o ultimo cabecalho de metodo com indentacao
        /// de membro (8 espacos) que aparece antes da linha; ocorrencia antes de qualquer metodo fica com metodo vazio e reprova.
        /// </summary>
        internal static List<string> OcorrenciasPorMetodo(string conteudo)
        {
            List<string> ocorrencias = new List<string>();
            string metodoAtual = string.Empty;

            foreach (string linha in conteudo.Split('\n'))
            {
                Match declaracao = DeclaracaoDeMetodo.Match(linha);

                if (declaracao.Success)
                {
                    metodoAtual = declaracao.Groups[2].Value;
                }

                foreach (string simbolo in IsolamentoEmpresaGuardasTests.SimbolosDeBypass)
                {
                    int quantidade = Regex.Matches(linha, Regex.Escape(simbolo)).Count;

                    for (int indice = 0; indice < quantidade; indice++)
                    {
                        ocorrencias.Add(metodoAtual + SeparadorMetodoSimbolo + simbolo);
                    }
                }
            }

            return ocorrencias;
        }

        [Theory]
        [InlineData(CaminhoReservaRepository)]
        [InlineData(CaminhoDisponibilidade)]
        [InlineData(CaminhoCatalogo)]
        [InlineData(CaminhoLocacaoRepository)]
        [InlineData(CaminhoLocacaoEncerramento)]
        [InlineData(CaminhoStatusVeiculo)]
        [InlineData(CaminhoClienteDocumento)]
        [InlineData(CaminhoManutencao)]
        [InlineData(CaminhoPagamento)]
        [InlineData(CaminhoClienteLocadora)]
        [InlineData(CaminhoPropostaCompraRepository)]
        [InlineData(CaminhoVendaRepository)]
        [InlineData(CaminhoCategoriaRepository)]
        [InlineData(CaminhoPlataformaLocadoraRepository)]
        [InlineData(CaminhoPlataformaUsuarioRepository)]
        [InlineData(CaminhoPlataformaAluguelRepository)]
        [InlineData(CaminhoPlataformaVendaRepository)]
        [InlineData(CaminhoPlataformaVisaoGeralRepository)]
        public void Repositorio_SimbolosDeBypassSoNosMetodosNomeadosNaQuantidadeExata(string caminhoRelativo)
        {
            string conteudo = File.ReadAllText(Path.Combine(RaizDoBackend(), caminhoRelativo.Replace('/', Path.DirectorySeparatorChar)));

            List<string> encontrados = OcorrenciasPorMetodo(conteudo);
            List<string> esperados = new List<string>(OcorrenciasEsperadas[caminhoRelativo]);

            encontrados.Sort(StringComparer.Ordinal);
            esperados.Sort(StringComparer.Ordinal);

            Assert.Equal(esperados, encontrados);
        }

        [Fact]
        public void ContagemPorMetodo_SimboloEmOutroMetodo_ApareceComOMetodoDeCadaOcorrencia()
        {
            string conteudo = string.Join("\n",
                "        public IQueryable<Veiculo> ConsultaPermitida(int idVeiculo)",
                "        {",
                "            return _db.Veiculos.SemEscopoEmpresa();",
                "        }",
                "        public IQueryable<Veiculo> ConsultaSemPermissao(int idVeiculo)",
                "        {",
                "            return _db.Veiculos.SemEscopoEmpresa().Where(x => x.Id == idVeiculo);",
                "        }");

            List<string> achados = OcorrenciasPorMetodo(conteudo);

            Assert.Equal(
                new List<string> { "ConsultaPermitida" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(", "ConsultaSemPermissao" + SeparadorMetodoSimbolo + "SemEscopoEmpresa(" },
                achados);
        }

        [Fact]
        public void ContagemPorMetodo_DoisSimbolosNoMesmoMetodo_SaoDoisPares()
        {
            string conteudo = string.Join("\n",
                "        private async Task<bool> LockActiveRowAsync(string comandoSql, int id)",
                "        {",
                "            DbConnection conexao = _db.Database.GetDbConnection();",
                "            return await _db.Veiculos.FromSqlRaw(comandoSql, id).AnyAsync();",
                "        }");

            List<string> achados = OcorrenciasPorMetodo(conteudo);

            Assert.Equal(
                new List<string> { "LockActiveRowAsync" + SeparadorMetodoSimbolo + "FromSql", "LockActiveRowAsync" + SeparadorMetodoSimbolo + "GetDbConnection(" },
                achados.OrderBy(par => par, StringComparer.Ordinal).ToList());
        }
    }
}
