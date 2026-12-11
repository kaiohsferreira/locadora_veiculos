using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Guardas de codigo-fonte do VendaRepository (molde: GuardasDeCodigoDaReservaTests): (1) nenhum catch tipado (404 e 409
    /// dentro da transacao) sem registro no log antes de relancar; (2) todo metodo publico termina em catch com log e throw;
    /// (3) a efetivacao confere o estado DEPOIS de travar, na ordem: ReadCommitted, trava do veiculo, releitura da proposta,
    /// conferencia do veiculo da proposta, vendas e locacoes do veiculo, nota fiscal, recusa; a trava da locadora so existe
    /// dentro do bloco de nota fiscal e recebe o id do contexto; (4) a primeira leitura da proposta e sem rastreamento e antes
    /// da transacao, e a releitura e rastreada; (5) a lista unica de status de locacao, sem o texto inline; (6) o conflito de
    /// gravacao vira a mensagem nova depois de registrar no log.
    /// Os simbolos de bypass por metodo estao em GuardaPorMetodoRepositoriosTests.
    /// </summary>
    public class GuardasDeCodigoDaVendaTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string CaminhoRepositorio = "AutoVia.Infrastructure/Repositories/VendaRepository.cs";
        private const string PadraoDeclaracaoMetodo = @"^        (public|private|internal)\s[^=\r\n]*?\s(\w+)\(";
        private const string PadraoCatchTipado = @"catch \((BusinessException|NotFoundException)[\s\)]";
        private const string PadraoCatchTipadoComLog = @"catch \((BusinessException|NotFoundException)(\s\w+)?\)\s*\{\s*_logService\.Write\(";
        private const string PadraoCatchGenericoComLogEThrow = @"catch \(Exception ex\)\s*\{\s*_logService\.Write\(ex, ConstantsMessage\.\w+, GetType\(\)\.ToString\(\)\);\s*throw;\s*\}\s*\}\s*$";
        private const string MensagemCatchInvalido = "Metodo publico sem o catch esperado com log e throw: {0}";
        private const string NomeMetodoEfetivar = "EfetivarAsync";
        private const string NomeDaClasse = "VendaRepository";
        private const string TextoSemRastreamento = "AsNoTracking()";
        private const string TextoAbreTransacao = "BeginTransactionAsync(";
        private const string TextoNivelDeIsolamento = "IsolationLevel.ReadCommitted";
        private const string TextoTravaVeiculo = "ConsultaTravaVeiculo(";
        private const string TextoTravaEmpresa = "ConsultaTravaEmpresa(";
        private const string TextoTravaEmpresaComContexto = "ConsultaTravaEmpresa(_db.IdEmpresaContexto)";
        private const string TextoIfDaNotaFiscal = "if (pedido.NumeroNotaFiscal != null)";
        private const string TextoLeituraSemTrava = "PropostaCompra? propostaSemTrava = await";
        private const string TextoReleituraProposta = "PropostaCompra? proposta = await";
        private const string TextoConferenciaDoVeiculo = "if (proposta.IdVeiculo != idVeiculo)";
        private const string TextoLancamentoDaConferencia = "throw new BusinessException(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo)";
        private const string TextoVendasDoVeiculo = "bool jaVendido = await _db.Vendas";
        private const string TextoLocacoesDoVeiculo = "bool locacaoEmAndamento = await _db.Locacoes";
        private const string TextoConsultaDaNota = "ConsultaVendasComNotaFiscal(pedido.NumeroNotaFiscal)";
        private const string TextoRecusa = "RegrasVenda.MotivoRecusaEfetivacao(";
        private const string TextoRepeatableRead = "RepeatableRead";
        private const string TextoStatusLista = "RegrasVenda.StatusLocacoesEmAndamento()";
        private const string TextoStatusInline = "StatusLocacao.EM_ANDAMENTO";
        private const string TextoStatusAtrasadaInline = "StatusLocacao.ATRASADA";
        private const string TextoConflito = "when (EhConflitoDeGravacao(ex))";
        private const string TextoMensagemDeConflito = "ErroVendaAlteradaAoMesmoTempo";
        private const string TextoLogDeGravacao = "_logService.Write(";
        private const string TextoSemAsNoTracking = "AsNoTracking";
        private const string TrechoDoAuxiliar = "ConsultaTravaVeiculo(";

        /// <summary>Metodos publicos do repositorio que precisam terminar em catch com log e throw.</summary>
        private static readonly string[] MetodosPublicos = new string[]
        {
            "EfetivarAsync", "FindByIdAsync", "UpdateDocumentacaoAsync", "FindNegociacoesAsync", "CountNegociacoesAsync",
            "ResumoAsync", "FindVeiculosComCapaAsync", "ConsultaNegociacoes", "Projetar", "ConsultaTravaVeiculo",
            "ConsultaTravaEmpresa", "ConsultaVeiculosComCapa", "ConsultaVendasComNotaFiscal", "ConsultaVeiculosAVenda",
            "ConsultaPropostasEmAberto", "ConsultaVendasParaResumo", "ConsultaVendaParaDetalhe"
        };

        /// <summary>Le o codigo do repositorio (subindo a partir da pasta do teste ate achar o AutoVia.sln), sem os comentarios: as guardas so acham o que esta em codigo.</summary>
        private static string LerRepositorio()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null && !File.Exists(Path.Combine(pasta.FullName, NomeSolucao)))
            {
                pasta = pasta.Parent;
            }

            Assert.NotNull(pasta);

            string conteudo = File.ReadAllText(Path.Combine(pasta!.FullName, CaminhoRepositorio.Replace('/', Path.DirectorySeparatorChar)));

            return SemComentarios(conteudo);
        }

        [Fact]
        public void SemComentarios_BarraDentroDeTextoEntreAspasNaoEComentario()
        {
            string codigo = "string url = \"http://exemplo.com/ConsultaTravaVeiculo(1)\";\n";

            string limpo = SemComentarios(codigo);

            Assert.Contains(TrechoDoAuxiliar, limpo);
        }

        [Fact]
        public void SemComentarios_LiteralVerbatimComAspasDuplasEBarraNaoEComentario()
        {
            string codigo = "string s = @\"a // ConsultaTravaVeiculo(1) \"\" b\";\nint k = 4;\n";

            string limpo = SemComentarios(codigo);

            Assert.Contains(TrechoDoAuxiliar, limpo);
            Assert.Contains("int k = 4;", limpo);
        }

        [Fact]
        public void SemComentarios_VerbatimComAspaEscapadaNoInicioNaoViraLiteralDeTresAspas()
        {
            string codigo = "string s = @\"\"\"abc\"; // ConsultaTravaVeiculo(5)\nint w = 5;\n";

            string limpo = SemComentarios(codigo);

            Assert.DoesNotContain(TrechoDoAuxiliar, limpo);
            Assert.Contains("int w = 5;", limpo);
        }

        [Fact]
        public void SemComentarios_LiteralComTresAspasNaoEComentario()
        {
            string codigo = "string s = \"\"\"\n        // ConsultaTravaVeiculo(2)\n        \"\"\";\nint y = 2;\n";

            string limpo = SemComentarios(codigo);

            Assert.Contains(TrechoDoAuxiliar, limpo);
            Assert.Contains("int y = 2;", limpo);
        }

        [Fact]
        public void SemComentarios_ComentarioNoFimDeLinhaComCodigoTiraSoOComentario()
        {
            string codigo = "int x = 1; // ConsultaTravaVeiculo(3)\nint z = 3;\n";

            string limpo = SemComentarios(codigo);

            Assert.DoesNotContain(TrechoDoAuxiliar, limpo);
            Assert.Contains("int x = 1;", limpo);
            Assert.Contains("int z = 3;", limpo);
        }

        /// <summary>
        /// Tira os comentarios de linha (// e ///) e de bloco (/* */) do texto, sem mexer no que esta entre aspas (comum, verbatim
        /// @"..." e caractere). As quebras de linha dos comentarios de bloco sao mantidas, para as guardas por linha continuarem certas.
        /// </summary>
        private static string SemComentarios(string codigo)
        {
            StringBuilder resultado = new StringBuilder(codigo.Length);
            int posicao = 0;

            while (posicao < codigo.Length)
            {
                char atual = codigo[posicao];
                char proximo = posicao + 1 < codigo.Length ? codigo[posicao + 1] : '\0';

                if (atual == '/' && proximo == '/')
                {
                    while (posicao < codigo.Length && codigo[posicao] != '\n')
                    {
                        posicao++;
                    }
                }
                else if (atual == '/' && proximo == '*')
                {
                    posicao += 2;

                    while (posicao < codigo.Length && !(codigo[posicao] == '*' && posicao + 1 < codigo.Length && codigo[posicao + 1] == '/'))
                    {
                        if (codigo[posicao] == '\n')
                        {
                            resultado.Append('\n');
                        }

                        posicao++;
                    }

                    posicao += 2;
                    resultado.Append(' ');
                }
                else if (atual == '"' && (posicao == 0 || codigo[posicao - 1] != '@') && posicao + 2 < codigo.Length && codigo[posicao + 1] == '"' && codigo[posicao + 2] == '"')
                {
                    posicao = CopiarLiteralBruto(codigo, posicao, resultado);
                }
                else if (atual == '"' || atual == '\'')
                {
                    posicao = CopiarTexto(codigo, posicao, resultado);
                }
                else
                {
                    resultado.Append(atual);
                    posicao++;
                }
            }

            return resultado.ToString();
        }

        /// <summary>Copia um literal bruto ("""...""") inteiro, de um fechamento de tres aspas ao outro, sem tirar nada (ele pode ter linhas e barras). Devolve a posicao logo depois.</summary>
        private static int CopiarLiteralBruto(string codigo, int inicio, StringBuilder resultado)
        {
            resultado.Append("\"\"\"");
            int posicao = inicio + 3;

            while (posicao < codigo.Length)
            {
                if (codigo[posicao] == '"' && posicao + 2 < codigo.Length && codigo[posicao + 1] == '"' && codigo[posicao + 2] == '"')
                {
                    resultado.Append("\"\"\"");

                    return posicao + 3;
                }

                resultado.Append(codigo[posicao]);
                posicao++;
            }

            return posicao;
        }

        /// <summary>Copia o texto entre aspas (ou o caractere) que comeca na posicao dada, sem tirar nada, e devolve a posicao logo depois dele.</summary>
        private static int CopiarTexto(string codigo, int inicio, StringBuilder resultado)
        {
            char marca = codigo[inicio];
            bool verbatim = marca == '"' && inicio > 0 && codigo[inicio - 1] == '@';
            int posicao = inicio;

            resultado.Append(marca);
            posicao++;

            while (posicao < codigo.Length)
            {
                char atual = codigo[posicao];

                if (verbatim && atual == '"' && posicao + 1 < codigo.Length && codigo[posicao + 1] == '"')
                {
                    resultado.Append("\"\"");
                    posicao += 2;
                    continue;
                }

                if (!verbatim && atual == '\\' && posicao + 1 < codigo.Length)
                {
                    resultado.Append(atual).Append(codigo[posicao + 1]);
                    posicao += 2;
                    continue;
                }

                if (!verbatim && atual == '\n')
                {
                    return posicao;
                }

                resultado.Append(atual);
                posicao++;

                if (atual == marca)
                {
                    return posicao;
                }
            }

            return posicao;
        }

        /// <summary>Corpo de cada metodo publico (nome, texto), sem as linhas de documentacao, do cabecalho ate o proximo metodo.</summary>
        private static Dictionary<string, string> CorposDosMetodosPublicos(string conteudo)
        {
            Dictionary<string, string> corpos = new Dictionary<string, string>(StringComparer.Ordinal);
            string nomeAtual = string.Empty;
            List<string> linhasAtuais = new List<string>();

            foreach (string linha in conteudo.Split('\n'))
            {
                string semQuebra = linha.TrimEnd('\r');

                if (semQuebra.TrimStart().StartsWith("///", StringComparison.Ordinal))
                {
                    continue;
                }

                Match declaracao = Regex.Match(semQuebra, PadraoDeclaracaoMetodo);

                if (declaracao.Success)
                {
                    if (nomeAtual.Length > 0 && linhasAtuais.Count > 0)
                    {
                        corpos[nomeAtual] = string.Join("\n", linhasAtuais);
                    }

                    bool ehMetodoPublico = semQuebra.StartsWith("        public ", StringComparison.Ordinal) && declaracao.Groups[2].Value != NomeDaClasse;
                    nomeAtual = ehMetodoPublico ? declaracao.Groups[2].Value : string.Empty;
                    linhasAtuais = new List<string>();
                }

                linhasAtuais.Add(semQuebra);
            }

            if (nomeAtual.Length > 0)
            {
                corpos[nomeAtual] = string.Join("\n", linhasAtuais);
            }

            return corpos;
        }

        /// <summary>Texto de um metodo (da declaracao ao proximo metodo de nivel de membro), para conferir a ordem das chamadas.</summary>
        private static string CorpoDe(string conteudo, string nome)
        {
            Match inicio = Regex.Match(conteudo, @"^        (public|private|internal)\s[^=\r\n]*?\s" + nome + @"\(", RegexOptions.Multiline);

            Assert.True(inicio.Success, $"Metodo {nome} nao encontrado no VendaRepository.");

            int depois = inicio.Index + inicio.Length;
            Match proximo = Regex.Match(conteudo.Substring(depois), @"^        (public|private|internal) ", RegexOptions.Multiline);
            int fim = proximo.Success ? depois + proximo.Index : conteudo.Length;

            return conteudo.Substring(inicio.Index, fim - inicio.Index);
        }

        /// <summary>Texto da instrucao que comeca no trecho dado, ate o primeiro ponto e virgula (inclusive).</summary>
        private static string TextoDaInstrucao(string corpo, string inicio)
        {
            int posicao = corpo.IndexOf(inicio, StringComparison.Ordinal);

            Assert.True(posicao >= 0, $"Trecho nao encontrado no corpo de EfetivarAsync: {inicio}");

            int fim = corpo.IndexOf(';', posicao);

            return corpo.Substring(posicao, fim - posicao + 1);
        }

        /// <summary>Posicao do chave que fecha o bloco aberto na posicao dada (conta chaves; devolve o fim do texto se nao fechar).</summary>
        private static int FimDoBloco(string corpo, int abertura)
        {
            int profundidade = 0;

            for (int posicao = abertura; posicao < corpo.Length; posicao++)
            {
                if (corpo[posicao] == '{')
                {
                    profundidade++;
                }
                else if (corpo[posicao] == '}')
                {
                    profundidade--;

                    if (profundidade == 0)
                    {
                        return posicao;
                    }
                }
            }

            return corpo.Length - 1;
        }

        /// <summary>Confere que cada trecho aparece no corpo, e que os trechos vem nesta ordem (cada um depois do anterior).</summary>
        private static void AssertEmOrdem(string corpo, params string[] trechosEmOrdem)
        {
            int anterior = -1;

            foreach (string trecho in trechosEmOrdem)
            {
                int posicao = corpo.IndexOf(trecho, StringComparison.Ordinal);

                Assert.True(posicao > anterior, $"Trecho ausente ou fora de ordem no corpo de EfetivarAsync: {trecho}");
                anterior = posicao;
            }
        }

        [Fact]
        public void Repositorio_NaoTemCatchTipadoSemLog()
        {
            string conteudo = LerRepositorio();

            int totalTipados = Regex.Matches(conteudo, PadraoCatchTipado).Count;
            int tipadosComLog = Regex.Matches(conteudo, PadraoCatchTipadoComLog).Count;

            Assert.Equal(totalTipados, tipadosComLog);
        }

        [Fact]
        public void Repositorio_CadaMetodoPublicoTerminaEmCatchExceptionComLogEThrow()
        {
            string conteudo = LerRepositorio();
            Dictionary<string, string> corpos = CorposDosMetodosPublicos(conteudo);

            Assert.Equal(MetodosPublicos.OrderBy(nome => nome, StringComparer.Ordinal).ToList(), corpos.Keys.OrderBy(nome => nome, StringComparer.Ordinal).ToList());
            foreach (KeyValuePair<string, string> metodo in corpos)
            {
                Assert.True(Regex.IsMatch(metodo.Value.TrimEnd(), PadraoCatchGenericoComLogEThrow),
                    string.Format(MensagemCatchInvalido, metodo.Key));
            }
        }

        [Fact]
        public void Efetivar_TravaOVeiculoAntesDeConferirEUsaReadCommitted()
        {
            string conteudo = LerRepositorio();
            string corpo = CorpoDe(conteudo, NomeMetodoEfetivar);

            AssertEmOrdem(corpo,
                TextoAbreTransacao,
                TextoNivelDeIsolamento,
                TextoTravaVeiculo,
                TextoTravaEmpresa,
                TextoReleituraProposta,
                TextoConferenciaDoVeiculo,
                TextoVendasDoVeiculo,
                TextoLocacoesDoVeiculo,
                TextoConsultaDaNota,
                TextoRecusa);
            Assert.DoesNotContain(TextoRepeatableRead, conteudo);
        }

        [Fact]
        public void Efetivar_TravaADaLocadoraSoComNotaFiscalERecebeOIdDoContexto()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            int inicioDoIf = corpo.IndexOf(TextoIfDaNotaFiscal, StringComparison.Ordinal);
            Assert.True(inicioDoIf >= 0, "A trava da locadora deve estar dentro de if (pedido.NumeroNotaFiscal != null).");

            int abreBloco = corpo.IndexOf('{', inicioDoIf);
            int fechaBloco = FimDoBloco(corpo, abreBloco);
            int posicaoTrava = corpo.IndexOf(TextoTravaEmpresaComContexto, StringComparison.Ordinal);

            Assert.True(posicaoTrava > abreBloco && posicaoTrava < fechaBloco, "A trava da locadora deve estar dentro do bloco da nota fiscal e receber o id do contexto.");
            Assert.Single(Regex.Matches(corpo, Regex.Escape(TextoTravaEmpresa)));
        }

        [Fact]
        public void Efetivar_ConferenciaDoVeiculoDaPropostaVemDepoisDaReleitura()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            int posicaoReleitura = corpo.IndexOf(TextoReleituraProposta, StringComparison.Ordinal);
            int posicaoConferencia = corpo.IndexOf(TextoConferenciaDoVeiculo, StringComparison.Ordinal);
            int posicaoVendas = corpo.IndexOf(TextoVendasDoVeiculo, StringComparison.Ordinal);

            Assert.True(posicaoConferencia > posicaoReleitura, "A conferencia do veiculo da proposta vem depois da releitura.");
            Assert.True(posicaoConferencia < posicaoVendas, "A conferencia do veiculo da proposta vem antes das leituras do veiculo.");

            int abreBloco = corpo.IndexOf('{', posicaoConferencia);
            int fechaBloco = FimDoBloco(corpo, abreBloco);
            string bloco = corpo.Substring(abreBloco, fechaBloco - abreBloco + 1);

            Assert.Contains(TextoLancamentoDaConferencia, bloco);
        }

        [Fact]
        public void Efetivar_PrimeiraLeituraDaPropostaESemRastreamentoEAntesDaTransacao()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            string primeiraLeitura = TextoDaInstrucao(corpo, TextoLeituraSemTrava);
            int posicaoTransacao = corpo.IndexOf(TextoAbreTransacao, StringComparison.Ordinal);

            Assert.Contains(TextoSemRastreamento, primeiraLeitura);
            Assert.True(corpo.IndexOf(TextoLeituraSemTrava, StringComparison.Ordinal) < posicaoTransacao, "A leitura sem rastreamento deve vir antes da transacao.");
        }

        [Fact]
        public void Efetivar_ReleituraDaPropostaETRastreadaDepoisDaTrava()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            string releitura = TextoDaInstrucao(corpo, TextoReleituraProposta);

            Assert.DoesNotContain(TextoSemAsNoTracking, releitura);
            Assert.True(corpo.IndexOf(TextoReleituraProposta, StringComparison.Ordinal) > corpo.IndexOf(TextoTravaVeiculo, StringComparison.Ordinal),
                "A releitura da proposta deve vir depois da trava do veiculo.");
        }

        [Fact]
        public void Efetivar_UsaAListaUnicaDeStatusDeLocacao()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            Assert.Contains(TextoStatusLista, corpo);
            Assert.DoesNotContain(TextoStatusInline, corpo);
            Assert.DoesNotContain(TextoStatusAtrasadaInline, corpo);
        }

        [Fact]
        public void Efetivar_ConflitoDeGravacaoViraMensagemNovaComLog()
        {
            string corpo = CorpoDe(LerRepositorio(), NomeMetodoEfetivar);

            int inicioDoCatch = corpo.IndexOf(TextoConflito, StringComparison.Ordinal);
            Assert.True(inicioDoCatch >= 0, "A efetivacao deve ter o catch do conflito de gravacao.");

            int abreBloco = corpo.IndexOf('{', inicioDoCatch);
            int fechaBloco = FimDoBloco(corpo, abreBloco);
            string bloco = corpo.Substring(abreBloco, fechaBloco - abreBloco + 1);
            int posicaoLog = bloco.IndexOf(TextoLogDeGravacao, StringComparison.Ordinal);
            int posicaoLancamento = bloco.IndexOf(TextoLancamentoDaConferencia, StringComparison.Ordinal);

            Assert.Contains(TextoMensagemDeConflito, bloco);
            Assert.True(posicaoLog >= 0, "O catch do conflito deve registrar no log.");
            Assert.True(posicaoLancamento > posicaoLog, "O log do conflito deve vir antes do lancamento da mensagem nova.");
        }

        /// <summary>O resumo conta pela consulta nomeada e o valor contado entra no registro (um zero fixo nao passa).</summary>
        [Fact]
        public void ResumoAsync_ContaPelaConsultaNomeadaEUsaOResultado()
        {
            string corpo = CorpoDe(LerRepositorio(), "ResumoAsync");

            Assert.Contains("ConsultaVeiculosAVenda()", corpo);
            Assert.Matches(@"int veiculosAVenda = await ConsultaVeiculosAVenda\(\)\.CountAsync\(\);", corpo);
            Assert.Matches(@"new ResumoNegociacoesRegistro\([^;]*\bveiculosAVenda\);", corpo);
        }

        /// <summary>Cada uma das cinco contagens de negociacao usa a etapa certa e entra no registro na ordem certa: uma etapa trocada, um zero fixo ou uma posicao trocada quebra o teste.</summary>
        [Fact]
        public void ResumoAsync_CincoContagensTemAEtapaCertaENaOrdemDoRegistro()
        {
            string corpo = CorpoDe(LerRepositorio(), "ResumoAsync");

            Assert.Matches(Regex.Escape("int quantidadeTodas = await ConsultaNegociacoes(null).CountAsync();"), corpo);
            Assert.Matches(Regex.Escape("int quantidadePropostaEnviada = await ConsultaNegociacoes(EtapaNegociacaoVenda.PROPOSTA_ENVIADA).CountAsync();"), corpo);
            Assert.Matches(Regex.Escape("int quantidadeDocumentacaoPendente = await ConsultaNegociacoes(EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE).CountAsync();"), corpo);
            Assert.Matches(Regex.Escape("int quantidadeEmTransferencia = await ConsultaNegociacoes(EtapaNegociacaoVenda.EM_TRANSFERENCIA).CountAsync();"), corpo);
            Assert.Matches(Regex.Escape("int quantidadeConcluida = await ConsultaNegociacoes(EtapaNegociacaoVenda.CONCLUIDA).CountAsync();"), corpo);
            Assert.Matches(Regex.Escape("return new ResumoNegociacoesRegistro(propostasEmAberto, valorEmAberto, emTransferencia, vendasNoMes, quantidadeTodas, quantidadePropostaEnviada, quantidadeDocumentacaoPendente, quantidadeEmTransferencia, quantidadeConcluida, veiculosAVenda);"), corpo);
        }

        /// <summary>Trecho so em comentario de linha (// ou ///) nao e achado: o auxiliar tira o comentario antes da busca.</summary>
        [Fact]
        public void SemComentarios_TrechoSoEmComentarioDeLinhaNaoEAchado()
        {
            string codigo = "        // ConsultaTravaVeiculo(1)\n        int x = 1; // ConsultaTravaVeiculo(2)\n";

            string limpo = SemComentarios(codigo);

            Assert.DoesNotContain(TrechoDoAuxiliar, limpo);
            Assert.Contains("int x = 1;", limpo);
        }

        /// <summary>Trecho so em comentario de documentacao (///) nao e achado.</summary>
        [Fact]
        public void SemComentarios_TrechoSoEmComentarioDeDocumentacaoNaoEAchado()
        {
            string codigo = "        /// <summary>ConsultaTravaVeiculo(1)</summary>\n        public void Metodo() { }\n";

            string limpo = SemComentarios(codigo);

            Assert.DoesNotContain(TrechoDoAuxiliar, limpo);
            Assert.Contains("public void Metodo() { }", limpo);
        }

        /// <summary>Trecho so em comentario de bloco nao e achado, e as quebras de linha do bloco continuam no texto.</summary>
        [Fact]
        public void SemComentarios_TrechoSoEmComentarioDeBlocoNaoEAchadoEMantemAsQuebras()
        {
            string codigo = "        /* ConsultaTravaVeiculo(1)\n           em varias linhas\n           ConsultaTravaVeiculo(2) */\n        int x = 1;\n";

            string limpo = SemComentarios(codigo);

            Assert.DoesNotContain(TrechoDoAuxiliar, limpo);
            Assert.Contains("int x = 1;", limpo);
            Assert.Equal(codigo.Count(caractere => caractere == '\n'), limpo.Count(caractere => caractere == '\n'));
        }

        /// <summary>Trecho em codigo e achado, inclusive depois de um comentario de bloco na mesma linha.</summary>
        [Fact]
        public void SemComentarios_TrechoEmCodigoEAchado()
        {
            string codigo = "        /* nota */ ConsultaTravaVeiculo(1);\n";

            string limpo = SemComentarios(codigo);

            Assert.Contains(TrechoDoAuxiliar, limpo);
        }

        /// <summary>Duas barras dentro de texto entre aspas nao cortam a linha: o texto fica e o codigo depois dele tambem.</summary>
        [Fact]
        public void SemComentarios_BarrasDentroDeAspasNaoCortamALinha()
        {
            string codigo = "        string url = \"http://ConsultaTravaVeiculo(\"; ConsultaTravaVeiculo(2);\n        string texto = @\"a // b\"; ConsultaTravaVeiculo(3);\n";

            string limpo = SemComentarios(codigo);

            Assert.Contains("\"http://ConsultaTravaVeiculo(\"", limpo);
            Assert.Contains("ConsultaTravaVeiculo(2);", limpo);
            Assert.Contains("@\"a // b\"", limpo);
            Assert.Contains("ConsultaTravaVeiculo(3);", limpo);
        }
    }
}
