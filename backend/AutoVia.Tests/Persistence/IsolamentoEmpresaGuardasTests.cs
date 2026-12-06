using AutoVia.Api.Requests.Avaria;
using AutoVia.Api.Requests.VeiculoFoto;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Communication.ViewObjects.Frota;
using System.Reflection;
using System.Text.RegularExpressions;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Guardas que impedem o esquecimento do isolamento por locadora (multi-locadora, T-BE-03b):
    /// (1) nenhum VO de ENTRADA (AutoVia.Communication.ViewObjects) e nenhum formulario de ENTRADA (AutoVia.Api.Requests)
    /// tem IdEmpresa (a empresa vem do contexto, nunca do corpo);
    /// (2) o bypass do filtro e as formas de SQL e de busca que o contornam (IgnoreQueryFilters, SemEscopoEmpresa,
    /// FromSql, ExecuteSql, SqlQuery, ExecuteUpdate, ExecuteDelete, GetDbConnection, FindAsync e Find) so aparecem na lista
    /// fechada abaixo, com a QUANTIDADE de ocorrencias por arquivo. Um segundo bypass no mesmo arquivo reprova o teste ate a
    /// lista ser atualizada de proposito. Arquivo novo fora da lista tambem reprova. A guarda POR METODO dos repositorios listados esta em
    /// GuardaPorMetodoRepositoriosTests, que usa esta mesma lista de simbolos. VistoriaRepository e CobrancasExtrasRepository
    /// e MultasLocacaoRepository nao tem guarda por metodo: so a contagem por arquivo, nesta classe.
    /// </summary>
    public class IsolamentoEmpresaGuardasTests
    {
        private const string PropriedadeEmpresa = "IdEmpresa";
        private const string PrefixoVOsDeSaida = "Return";
        private const string NamespaceVOs = "AutoVia.Communication.ViewObjects";
        private const string NamespaceFormularios = "AutoVia.Api.Requests";
        private const string SufixoVO = "VO";
        private const char SeparadorCaminho = '/';
        private const string PastaObj = "obj";
        private const string PastaBin = "bin";
        private const string ExtensaoCSharp = "*.cs";
        private const string NomeSolucao = "AutoVia.sln";

        /// <summary>Simbolos que desligam o filtro "Empresa" ou contornam o LINQ (SQL bruto, atualizacao e exclusao em massa, busca por chave, conexao crua).</summary>
        internal static readonly string[] SimbolosDeBypass = new string[]
        {
            "IgnoreQueryFilters(",
            "SemEscopoEmpresa(",
            "FromSql",
            "ExecuteSql",
            "SqlQuery",
            "ExecuteUpdate",
            "ExecuteDelete",
            "GetDbConnection(",
            ".FindAsync(",
            ".Find("
        };

        /// <summary>Pastas de producao varridas pela guarda.</summary>
        private static readonly string[] PastasDeProducao = new string[]
        {
            "AutoVia.Api", "AutoVia.Core", "AutoVia.Communication", "AutoVia.Helpers", "AutoVia.Infrastructure", "AutoVia.Integrations"
        };

        /// <summary>VOs que nao sao de entrada mas terminam em VO (saida ou dado interno). Lista fechada.</summary>
        private static readonly string[] VOsInternos = new string[] { nameof(SessaoSituacaoVO) };

        /// <summary>
        /// Lista fechada: arquivo de producao -> quantidade exata de ocorrencias dos simbolos de bypass. Arquivo fora
        /// da lista ou com outra quantidade reprova. Motivos: EscopoEmpresa (definicao do filtro e do bypass nomeado);
        /// AutenticacaoRepository (login, sessao e administrador inicial, antes de haver contexto); RedefinicaoSenhaRepository
        /// (titular do link, sem contexto); VeiculoRepository.Cadastro (unicidade de placa, chassi e renavam na plataforma);
        /// EmpresaRepository (CPF e e-mail de funcionario na plataforma inteira, pela consulta base ConsultaFuncionariosDaPlataforma: do
        /// responsavel no cadastro publico de locadora, sem contexto, e do funcionario novo ou editado na equipe, P10-BE-03, que reaproveita
        /// a mesma consulta; a equipe nao cria bypass proprio. O e-mail e a regra de unicidade do servico unico, email_unico_01_12_2026);
        /// ReservaRepository (quatro consultas nomeadas fora do filtro Empresa: reservas do proprio cliente, com a posse pelo
        /// cliente do contexto; reservas do veiculo, para o conflito de periodo; veiculo de locadora ativa; e a trava unica
        /// FOR UPDATE do veiculo, cujo SQL bruto conta mais uma ocorrencia; SQL provado em ReservaConsultasSqlTests);
        /// LocacaoRepository (trava de linha FOR UPDATE, obtida pela conexao crua do contexto (metodo GetDbConnection, sem
        /// parenteses) na abertura da locacao; so trava a linha, e as leituras da locacao passam pelo filtro Empresa);
        /// VeiculoRepository.Disponibilidade e VeiculoRepository.Catalogo (leituras publicas entre locadoras: busca de
        /// disponiveis e catalogo de seminovos, um bypass nomeado por arquivo, sempre restrito a locadoras ativas, com o SQL
        /// provado em VeiculoPublicoSqlTests); VeiculoRepository.Status (trava FOR UPDATE da troca manual de status, com id_empresa
        /// por parametro e o filtro ligado; SQL provado em VeiculoStatusConsultasSqlTests); ManutencaoRepository (trava FOR UPDATE
        /// da abertura e do encerramento da ordem, o mesmo SQL da troca de status, com id_empresa por parametro e o filtro
        /// ligado; SQL provado em ManutencaoConsultasSqlTests). PagamentoRepository (onze ocorrencias: a consulta base do cliente,
        /// com a posse pelo cliente do contexto, e a trava FOR UPDATE da baixa, com SQL bruto e o filtro ligado; mais a trava
        /// FOR UPDATE do cliente para o PIX (item P7-BE-02, posse dentro do SQL, sem filtro de locadora); e a trava do aviso do Mercado Pago (P7-BE-03, decisao D5, sem locadora no contexto, com FOR UPDATE); SQL provado em
        /// PagamentoConsultasSqlTests; e as cinco da rotina de atraso (pagamento-atraso v3, correcao da corrida de 30/11/2026): duas SemEscopoEmpresa e uma ExecuteUpdate na atualizacao de todas as locadoras (ids e gravacao por id), e uma SemEscopoEmpresa e uma ExecuteUpdate na da locadora (gravacao por id, ids vindos do filtro de locadora); SQL em PagamentoAtrasoConsultasSqlTests). VistoriaRepository (trava FOR UPDATE da locacao na vistoria de saida, obtida pela
        /// conexao crua do contexto (GetDbConnection), com consulta sob o filtro Empresa antes e depois da trava; so trava a linha).
        /// CobrancasExtrasRepository (conexao crua do contexto (GetDbConnection) apenas para os locks FOR UPDATE parametrizados
        /// (empresa e locacao), com o escopo validado antes da trava).
        /// MultasLocacaoRepository (RF24: uma conexao crua para locks parametrizados VEICULO com id_empresa do contexto,
        /// depois LOCACAO com id_veiculo bloqueado; mesma conexao/transacao e consulta EF com tenant antes/depois).
        /// ClienteLocadoraRepository (trava FOR UPDATE da linha do cliente no teto de pedidos, item 6 de 20/11; SQL provado em
        /// ClienteLocadoraConsultasSqlTests; a tabela cliente nao tem filtro Empresa, e as demais consultas do repositorio seguem pelo DbSet).
        /// PropostaCompraRepository (propostas do proprio cliente, P6-BE-02, com a posse pelo cliente do contexto; SQL provado em
        /// PropostaCompraConsultasSqlTests).
        /// VendaRepository (efetivacao da venda, P6-BE-03, M2: dois pontos de SQL bruto na efetivacao, mais o terceiro do D2 de 30/11/2026, a
        /// espera maxima da trava (SET LOCAL de constante). A trava do veiculo pelo
        /// id da locadora do contexto, com o filtro "Empresa" LIGADO, e a trava da locadora pelo id do contexto, sem filtro,
        /// porque a tabela da locadora nao tem filtro global; SQL provado em VendaConsultasSqlTests).
        /// </summary>
        private static readonly Dictionary<string, int> OcorrenciasPermitidas = new Dictionary<string, int>
        {
            ["AutoVia.Infrastructure/Persistence/EscopoEmpresa.cs"] = 2,
            ["AutoVia.Infrastructure/Repositories/AutenticacaoRepository.cs"] = 3,
            // Categoria (area da plataforma): contagem de veiculos ativos de todas as locadoras, por categoria e agrupada; so numeros.
            // Mais dois ExecuteUpdate: gravacao condicionada da chave da foto e zeragem da chave na remocao (categoria nao tem filtro de locadora).
            ["AutoVia.Infrastructure/Repositories/CategoriaRepository.cs"] = 4,
            // Locadoras (area da plataforma): cinco bases privadas, uma por entidade (veiculo, funcionario, vinculo aprovado,
            // locacao em andamento e reserva em andamento), cada uma com um bypass. Os metodos publicos so filtram e agrupam; devolvem numero e ids internos.
            ["AutoVia.Infrastructure/Repositories/PlataformaLocadoraRepository.cs"] = 5,
            // Usuarios (area da plataforma, fatia 2, etapa B): base de funcionarios de todas as locadoras (sem a operadora) e base de
            // vinculos de cliente de todas as locadoras; um bypass em cada, so colunas de lista, sem senha nem contato.
            ["AutoVia.Infrastructure/Repositories/PlataformaUsuarioRepository.cs"] = 2,
            // Alugueis (area da plataforma, fatia 3): reservas e locacoes de todas as locadoras, so leitura; uma base privada por entidade.
            ["AutoVia.Infrastructure/Repositories/PlataformaAluguelRepository.cs"] = 2,
            // Vendas (area da plataforma, fatia 3): vendas e propostas de compra de todas as locadoras, so leitura; uma base privada por entidade.
            ["AutoVia.Infrastructure/Repositories/PlataformaVendaRepository.cs"] = 2,
            // Visao geral da plataforma (BE-C1): uma base privada de veiculos (operadora, locadora e veiculo sem exclusao logica); contagem por situacao no banco.
            ["AutoVia.Infrastructure/Repositories/PlataformaVisaoGeralRepository.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/EmpresaRepository.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/LocacaoRepository.cs"] = 2,
            ["AutoVia.Infrastructure/Repositories/ManutencaoRepository.cs"] = 1,
            // Corrida baixa x rotina (pagamento-atraso v3, 30/11/2026): a rotina geral ganhou um SemEscopoEmpresa (ids) e a da
            // locadora ganhou um SemEscopoEmpresa (gravacao por id, com os ids vindos do filtro de locadora). De 9 para 11.
            ["AutoVia.Infrastructure/Repositories/PagamentoRepository.cs"] = 11,
            // P6-BE-02: propostas do proprio cliente (ConsultaPropostasDoClienteLogado), com a posse pelo cliente do contexto.
            ["AutoVia.Infrastructure/Repositories/PropostaCompraRepository.cs"] = 1,
            // Trava por locacao, precedida e seguida de consulta sob o filtro Empresa.
            ["AutoVia.Infrastructure/Repositories/VistoriaRepository.cs"] = 1,
            // RF24: conexao unica para locks parametrizados VEICULO (empresa do contexto) -> LOCACAO (veiculo bloqueado).
            // Mesma transacao; consultas EF com tenant antes e depois das travas.
            ["AutoVia.Infrastructure/Repositories/MultasLocacaoRepository.cs"] = 1,
            // RF-23: uma conexao crua compartilhada apenas pelos locks parametrizados, com escopo validado antes.
            ["AutoVia.Infrastructure/Repositories/CobrancasExtrasRepository.cs"] = 1,
            // Trava do cliente no teto de pedidos de aprovacao (item 6, 20/11): FOR UPDATE da linha do cliente, com o id por parametro.
            ["AutoVia.Infrastructure/Repositories/ClienteLocadoraRepository.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/RedefinicaoSenhaRepository.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/ReservaRepository.cs"] = 5,
            ["AutoVia.Infrastructure/Repositories/VeiculoRepository.Cadastro.cs"] = 3,
            ["AutoVia.Infrastructure/Repositories/VeiculoRepository.Catalogo.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/VeiculoRepository.Disponibilidade.cs"] = 1,
            ["AutoVia.Infrastructure/Repositories/VeiculoRepository.Status.cs"] = 1,
            // Efetivacao da venda (P6-BE-03, M2): trava FOR UPDATE do veiculo (SQL da troca de status, id da locadora do contexto
            // por parametro, filtro ligado) e trava FOR NO KEY UPDATE da locadora (id do contexto por parametro, sem filtro, a tabela
            // nao tem filtro global); SQL provado em VendaConsultasSqlTests. Z5 de 30/11/2026 (D2): a espera maxima da trava e um
            // SET LOCAL de constante, sem dado de usuario, na mesma efetivacao (terceiro ponto, aprovado no plano de correcao de 30/11/2026).
            ["AutoVia.Infrastructure/Repositories/VendaRepository.cs"] = 3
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

        /// <summary>Conta as ocorrencias de todos os simbolos de bypass no texto (cada ocorrencia conta uma vez).</summary>
        internal static int ContarBypass(string conteudo)
        {
            int total = 0;

            foreach (string simbolo in SimbolosDeBypass)
            {
                total += Regex.Matches(conteudo, Regex.Escape(simbolo)).Count;
            }

            return total;
        }

        /// <summary>Varre os arquivos de producao e devolve, por arquivo (caminho relativo ao backend, com /), a quantidade de bypass.</summary>
        private static Dictionary<string, int> ContarPorArquivo()
        {
            string raiz = RaizDoBackend();
            Dictionary<string, int> contagem = new Dictionary<string, int>();

            foreach (string pasta in PastasDeProducao)
            {
                string caminhoPasta = Path.Combine(raiz, pasta);

                foreach (string arquivo in Directory.EnumerateFiles(caminhoPasta, ExtensaoCSharp, SearchOption.AllDirectories))
                {
                    if (arquivo.Contains($"{Path.DirectorySeparatorChar}{PastaObj}{Path.DirectorySeparatorChar}") || arquivo.Contains($"{Path.DirectorySeparatorChar}{PastaBin}{Path.DirectorySeparatorChar}"))
                    {
                        continue;
                    }

                    string conteudo = File.ReadAllText(arquivo);
                    int ocorrencias = ContarBypass(conteudo);

                    if (ocorrencias > 0)
                    {
                        string relativo = Path.GetRelativePath(raiz, arquivo).Replace(Path.DirectorySeparatorChar, SeparadorCaminho);
                        contagem[relativo] = ocorrencias;
                    }
                }
            }

            return contagem;
        }

        /// <summary>Formata um mapa de contagem em linhas "arquivo: quantidade", ordenadas, para a mensagem de falha.</summary>
        private static List<string> Linhas(Dictionary<string, int> mapa)
        {
            return mapa.OrderBy(par => par.Key, StringComparer.Ordinal)
                .Select(par => $"{par.Key}: {par.Value}")
                .ToList();
        }

        [Fact]
        public void NenhumVODeEntrada_TemPropriedadeIdEmpresa()
        {
            List<Type> voDeEntrada = typeof(VeiculoVO).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass
                    && tipo.Namespace != null
                    && tipo.Namespace.StartsWith(NamespaceVOs, StringComparison.Ordinal)
                    && tipo.Name.EndsWith(SufixoVO, StringComparison.Ordinal)
                    && !tipo.Name.StartsWith(PrefixoVOsDeSaida, StringComparison.Ordinal)
                    && !VOsInternos.Contains(tipo.Name))
                .ToList();

            Assert.Contains(typeof(VeiculoVO), voDeEntrada);
            Assert.Contains(typeof(LoginVO), voDeEntrada);

            AssertSemPropriedadeEmpresa(voDeEntrada);
        }

        /// <summary>
        /// Formularios de entrada (multipart, AutoVia.Api.Requests) tambem nao podem carregar IdEmpresa. A varredura
        /// precisa achar os dois formularios de avaria; sem eles a lista fica vazia e a guarda nao prova nada.
        /// </summary>
        [Fact]
        public void NenhumFormularioDeEntrada_TemPropriedadeIdEmpresa()
        {
            List<Type> formularios = typeof(CriarAvariaRequest).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass
                    && tipo.Namespace != null
                    && tipo.Namespace.StartsWith(NamespaceFormularios, StringComparison.Ordinal))
                .ToList();

            Assert.Contains(typeof(CriarAvariaRequest), formularios);
            Assert.Contains(typeof(RetryAvariaFotoRequest), formularios);
            Assert.Contains(typeof(EnviarFotoVeiculoRequest), formularios);
            Assert.Contains(typeof(AutoVia.Api.Requests.ClienteDocumento.EnviarDocumentoClienteRequest), formularios);

            AssertSemPropriedadeEmpresa(formularios);
        }

        private static void AssertSemPropriedadeEmpresa(List<Type> tipos)
        {
            List<string> comEmpresa = tipos
                .Where(tipo => tipo.GetProperty(PropriedadeEmpresa, BindingFlags.Public | BindingFlags.Instance) != null)
                .Select(tipo => tipo.FullName!)
                .ToList();

            Assert.Empty(comEmpresa);
        }

        [Fact]
        public void BypassesEFormasDeContornar_SoAparecemNaListaFechadaComAQuantidadeExata()
        {
            Dictionary<string, int> encontrados = ContarPorArquivo();

            Assert.Equal(Linhas(OcorrenciasPermitidas), Linhas(encontrados));
        }

        [Fact]
        public void ContagemDeBypass_TresBypassesNoMesmoArquivo_SaoTresEReprovamAListaAtual()
        {
            string conteudoComTresBypasses = "db.Veiculos.IgnoreQueryFilters([\"Empresa\"]); db.Veiculos.SemEscopoEmpresa().ToList(); db.Veiculos.SemEscopoEmpresa().ToList();";

            int contagem = ContarBypass(conteudoComTresBypasses);

            Assert.Equal(3, contagem);
            Assert.NotEqual(OcorrenciasPermitidas["AutoVia.Infrastructure/Persistence/EscopoEmpresa.cs"], contagem);
        }

        [Fact]
        public void ContagemDeBypass_SqlBrutoEBuscaPorChave_SaoContados()
        {
            string conteudo = "db.Database.ExecuteSqlRaw(x); db.Veiculos.FromSqlRaw(y); db.Veiculos.Find(1); db.Veiculos.FindAsync(2);";

            int contagem = ContarBypass(conteudo);

            Assert.Equal(4, contagem);
        }
    }
}
