using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Guardas da visao da plataforma (ComVisaoDaPlataforma). (1) A lista de pares arquivo|metodo que chamam o helper e
    /// exata: um uso fora da lista reprova, e um par da lista que deixa de usar o helper tambem reprova. Cada fatia da
    /// visao acrescenta os seus pares. (2) Nenhum metodo Consulta* que usa o helper compara com _contexto*.IdEmpresa,
    /// nos repositorios e nos servicos (qualquer nome de metodo que use o helper): a visao da equipe nao pode ser reduzida
    /// pela propria empresa.
    /// </summary>
    public class GuardaVisaoPlataformaTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string PastaInfraestrutura = "AutoVia.Infrastructure";
        private const string PastaRepositorios = "Repositories";
        private const string PastaServicos = "Services";
        private const string ExtensaoCSharp = "*.cs";
        private const string PastaObj = "obj";
        private const string PastaBin = "bin";
        private const string SeparadorArquivoMetodo = "|";

        /// <summary>
        /// Pares arquivo|metodo dos metodos de producao que chamam ComVisaoDaPlataforma. Inclui a definicao (EscopoEmpresa.cs).
        /// Cada fatia da visao acrescenta os seus pares; a lista e comparada inteira.
        /// </summary>
        private static readonly string[] ParesDoHelper = new string[]
        {
            "AvariaRepository.cs|ConsultaAvariaAtiva",
            "AvariaRepository.cs|ConsultaAvariasAtivasDaVistoria",
            "AvariaRepository.cs|ConsultaVistoriaAtiva",
            "ClienteLocadoraRepository.cs|ConsultaFila",
            "ClienteLocadoraRepository.cs|ConsultaVinculosAtivosDoPar",
            "CobrancasExtrasRepository.cs|ConsultaApuracaoDaLocacao",
            "CobrancasExtrasRepository.cs|ConsultaConfiguracaoDaLocadora",
            "CobrancasExtrasRepository.cs|ConsultaLocacaoDaPlataforma",
            "ContratoLocacaoRepository.cs|ConsultaContratoAtivoDaLocacao",
            "ContratoLocacaoRepository.cs|ConsultaLocacaoParaContrato",
            "EscopoEmpresa.cs|ComVisaoDaPlataforma",
            "LocacaoRepository.cs|ConsultaLocacaoParaDetalhe",
            "LocacaoRepository.cs|ConsultaReservaParaRetirada",
            "LocacaoRepository.DevolucoesPendentes.cs|ConsultaDevolucoesPendentes",
            "LocacaoRepository.Encerramento.cs|ConsultaLocacaoParaEncerramento",
            "LocacaoRepository.Encerramento.cs|ConsultaPagamentosAtivosDaLocacao",
            "ManutencaoRepository.cs|AplicarFiltrosDaListagem",
            "ManutencaoRepository.cs|ConsultaAlertasRevisao",
            "ManutencaoRepository.cs|ConsultaCustoEncerradasNoPeriodo",
            "ManutencaoRepository.cs|ConsultaOrdensAbertas",
            "ManutencaoRepository.cs|ConsultaVeiculosDosAlertas",
            "MultasLocacaoRepository.cs|ConsultaLocacaoDaPlataforma",
            "MultasLocacaoRepository.cs|ConsultaMultasDaPlataforma",
            "PainelFinanceiroRepository.cs|ConsultaBaseDaOrigemAtiva",
            "PainelOperacionalRepository.cs|ConsultaDevolucoesConcluidas",
            "PainelOperacionalRepository.cs|ConsultaLocacoesDoDia",
            "PainelOperacionalRepository.cs|ConsultaLocacoesSemVistoriaEntrada",
            "PainelOperacionalRepository.cs|ConsultaReservasDoDia",
            "PainelRepository.cs|ConsultaAReceber",
            "PainelRepository.cs|ConsultaDevolucoesPrevistas",
            "PainelRepository.cs|ConsultaEmAtraso",
            "PainelRepository.cs|ConsultaFrotaPorSituacao",
            "PainelRepository.cs|ConsultaLocacoesEmAndamento",
            "PainelRepository.cs|ConsultaReceitaDoPeriodo",
            "PainelRepository.cs|ConsultaVeiculosCadastradosNoMes",
            "ResultadoFrotaRepository.cs|ConsultaOrdensAbertasDaLocadora",
            "ResultadoFrotaRepository.cs|ConsultaOrdensEncerradasNoPeriodo",
            "SeguroRepository.cs|ConsultaSeguroPorId",
            "SeguroRepository.cs|ConsultaSeguros",
            "SeguroRepository.cs|ConsultaSegurosComNumero",
            "SinistroRepository.cs|ConsultaHistorico",
            "SinistroRepository.cs|ConsultaSinistroPorId",
            "SinistroRepository.cs|ConsultaSinistros",
            "VeiculoFotoRepository.cs|ConsultaFotosAtivasDoVeiculo",
            "VeiculoFotoRepository.cs|ConsultaVeiculoAtivo",
            "VeiculoRepository.Cadastro.cs|ConsultaVeiculoPorId",
            "VeiculoRepository.Listagem.cs|AplicarFiltros",
            "VendaRepository.cs|ConsultaNegociacoes",
            "VendaRepository.cs|ConsultaPropostasEmAberto",
            "VendaRepository.cs|ConsultaVeiculosAVenda",
            "VendaRepository.cs|ConsultaVeiculosComCapa",
            "VendaRepository.cs|ConsultaVendaParaDetalhe",
            "VendaRepository.cs|ConsultaVendasParaResumo",
            "VistoriaRepository.cs|ConsultaEntradaAtiva",
            "VistoriaSaidaRepository.cs|ConsultaAvariasAtivas",
            "VistoriaSaidaRepository.cs|ConsultaSaidaAtiva",
        };

        /// <summary>Uso do helper: a chamada ou a definicao, com ou sem o parametro de tipo.</summary>
        private static readonly Regex UsoDoHelper = new Regex(@"\bComVisaoDaPlataforma\b\s*(<[^>]*>)?\s*\(");

        /// <summary>Cabecalho de metodo publico/privado/interno com quatro ou oito espacos de recuo (nivel de classe; repositorios com quatro e com oito).</summary>
        private static readonly Regex CabecalhoDeMetodo = new Regex(@"^ {4,8}(public|private|internal|protected)\b[^\r\n;=]*?\b(\w+)\s*(?:<[^>\r\n]*>)?\s*\(", RegexOptions.Multiline);

        /// <summary>Comparacao de igualdade ou diferenca com a empresa do contexto (_contexto..., _contextoEmpresa...).</summary>
        private static readonly Regex ComparacaoComOContexto = new Regex(@"(==|!=)\s*_contexto\w*\.IdEmpresa\b|_contexto\w*\.IdEmpresa\s*(==|!=)");

        [Fact]
        public void Simbolo_ComVisaoDaPlataforma_SoNosMetodosDaLista()
        {
            string raiz = RaizDoBackend();
            List<string> encontrados = new List<string>();

            foreach (string arquivo in ArquivosDeProducao(Path.Combine(raiz, PastaInfraestrutura)))
            {
                string nomeArquivo = Path.GetFileName(arquivo);

                foreach (string metodo in MetodosComUsoDoHelper(File.ReadAllText(arquivo)))
                {
                    encontrados.Add(nomeArquivo + SeparadorArquivoMetodo + metodo);
                }
            }

            List<string> esperados = new List<string>(ParesDoHelper);
            esperados.Sort(StringComparer.Ordinal);
            encontrados.Sort(StringComparer.Ordinal);

            Assert.Equal(esperados, encontrados);
        }

        [Fact]
        public void MetodosQueUsamOHelper_NaoComparamComOContextoIdEmpresa()
        {
            string raiz = RaizDoBackend();
            List<string> reprovados = new List<string>();
            string[] pastas = new string[] { PastaRepositorios, PastaServicos };

            foreach (string pasta in pastas)
            {
                foreach (string arquivo in ArquivosDeProducao(Path.Combine(raiz, PastaInfraestrutura, pasta)))
                {
                    reprovados.AddRange(MetodosComUsoDoHelperComComparacao(File.ReadAllText(arquivo)));
                }
            }

            Assert.Empty(reprovados);
        }

        [Theory]
        [InlineData(true, "ConsultaVeiculosDaVisao", 8)]
        [InlineData(true, "AplicarFiltrosSemPrefixo", 8)]
        [InlineData(true, "ConsultaComRecuoDeQuatro", 4)]
        [InlineData(false, "ConsultaSemComparacao", 8)]
        [InlineData(false, "ComparacaoSemConsulta", 8)]
        public void DetectorDaRegra_ProvaSinteticaDosCasos(bool deveReprovar, string nomeDoMetodo, int recuo)
        {
            string codigo = CodigoSintetico(nomeDoMetodo, usaHelper: nomeDoMetodo != "ComparacaoSemConsulta", comparaComContexto: nomeDoMetodo != "ConsultaSemComparacao", recuo);

            List<string> reprovados = MetodosComUsoDoHelperComComparacao(codigo);

            Assert.Equal(deveReprovar, reprovados.Contains(nomeDoMetodo));
        }

        /// <summary>Codigo de um metodo de repositorio com ou sem o helper e com ou sem a comparacao com o contexto.</summary>
        private static string CodigoSintetico(string nomeDoMetodo, bool usaHelper, bool comparaComContexto, int recuo)
        {
            string espaco = new string(' ', recuo);
            string corpo = "            return consulta";

            if (usaHelper)
            {
                corpo += ".ComVisaoDaPlataforma(db, v => v.Empresa)";
            }

            if (comparaComContexto)
            {
                corpo += ".Where(v => v.IdEmpresa == _contextoEmpresa.IdEmpresa)";
            }

            corpo += ";";

            return string.Join(Environment.NewLine, new string[]
            {
                espaco + "public IQueryable<Veiculo> " + nomeDoMetodo + "(int id)",
                espaco + "{",
                espaco + "    " + corpo.Trim(),
                espaco + "}",
                "",
                espaco + "public void OutroMetodo()",
                espaco + "{",
                espaco + "}"
            });
        }

        /// <summary>Metodos (nome e corpo, do cabecalho ao proximo cabecalho) de um arquivo de producao.</summary>
        private static List<(string Nome, string Corpo)> SegmentosDeMetodo(string codigo)
        {
            List<(string Nome, string Corpo)> segmentos = new List<(string Nome, string Corpo)>();
            MatchCollection cabecalhos = CabecalhoDeMetodo.Matches(codigo);

            for (int i = 0; i < cabecalhos.Count; i++)
            {
                int inicio = cabecalhos[i].Index;
                int fim = i + 1 < cabecalhos.Count ? cabecalhos[i + 1].Index : codigo.Length;
                string corpo = codigo.Substring(inicio, fim - inicio);
                string nome = cabecalhos[i].Groups[2].Value;

                segmentos.Add((nome, corpo));
            }

            return segmentos;
        }

        /// <summary>Nomes dos metodos que chamam o helper (definicao ou uso) no arquivo.</summary>
        private static List<string> MetodosComUsoDoHelper(string codigo)
        {
            List<string> achados = new List<string>();

            foreach ((string Nome, string Corpo) segmento in SegmentosDeMetodo(codigo))
            {
                if (UsoDoHelper.IsMatch(segmento.Corpo))
                {
                    achados.Add(segmento.Nome);
                }
            }

            return achados;
        }

        /// <summary>Nomes de TODOS os metodos (qualquer nome) que usam o helper e comparam com _contexto*.IdEmpresa no mesmo corpo.</summary>
        private static List<string> MetodosComUsoDoHelperComComparacao(string codigo)
        {
            List<string> achados = new List<string>();

            foreach ((string Nome, string Corpo) segmento in SegmentosDeMetodo(codigo))
            {
                if (UsoDoHelper.IsMatch(segmento.Corpo) && ComparacaoComOContexto.IsMatch(segmento.Corpo))
                {
                    achados.Add(segmento.Nome);
                }
            }

            return achados;
        }

        /// <summary>Arquivos .cs de producao dentro da pasta, sem obj e bin.</summary>
        private static List<string> ArquivosDeProducao(string pasta)
        {
            return Directory.EnumerateFiles(pasta, ExtensaoCSharp, SearchOption.AllDirectories)
                .Where(arquivo => !arquivo.Contains(Path.DirectorySeparatorChar + PastaObj + Path.DirectorySeparatorChar, StringComparison.Ordinal)
                    && !arquivo.Contains(Path.DirectorySeparatorChar + PastaBin + Path.DirectorySeparatorChar, StringComparison.Ordinal))
                .ToList();
        }

        private static string RaizDoBackend()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null && !File.Exists(Path.Combine(pasta.FullName, NomeSolucao)))
            {
                pasta = pasta.Parent;
            }

            if (pasta == null)
            {
                throw new InvalidOperationException("Raiz do backend (" + NomeSolucao + ") nao encontrada a partir de " + AppContext.BaseDirectory);
            }

            return pasta.FullName;
        }
    }
}
