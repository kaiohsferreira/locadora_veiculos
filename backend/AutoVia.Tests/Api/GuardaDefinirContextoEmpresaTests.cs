using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Guarda dos metodos que mudam o IContextoEmpresa: Definir (validador de token), DefinirCliente e DefinirVisaoPlataforma.
    /// Cada um tem um unico arquivo de producao permitido. A varredura olha os arquivos .cs de todos os projetos do backend,
    /// exceto as suites de teste. Uma chamada nova em outro arquivo reprova. A prova sintetica confirma que o detector de cada
    /// metodo acha a propria chamada e ignora as outras duas.
    /// </summary>
    public class GuardaDefinirContextoEmpresaTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string PrefixoDeSuitesDeTeste = "AutoVia.Tests";
        private const string PastaObj = "obj";
        private const string PastaBin = "bin";
        private const char SeparadorDeCaminho = '/';

        private const string MetodoDefinir = "Definir";
        private const string MetodoDefinirCliente = "DefinirCliente";
        private const string MetodoDefinirVisaoPlataforma = "DefinirVisaoPlataforma";

        private const string ArquivoDoValidadorDeToken = "AutoVia.Api/Extensions/AddAuthenticationStartup.cs";
        private const string ArquivoDoDefinirCliente = "AutoVia.Api/Extensions/AddAuthenticationStartup.cs";
        private const string ArquivoDoDefinirVisaoPlataforma = "AutoVia.Api/Filters/FiltroConsultaDaPlataformaFilter.cs";

        [Theory]
        [InlineData(MetodoDefinir, ArquivoDoValidadorDeToken)]
        [InlineData(MetodoDefinirCliente, ArquivoDoDefinirCliente)]
        [InlineData(MetodoDefinirVisaoPlataforma, ArquivoDoDefinirVisaoPlataforma)]
        public void Metodo_SoAparecePeloArquivoPermitidoNaProducao(string metodo, string arquivoPermitido)
        {
            string raiz = RaizDoBackend();
            Regex chamada = RegexDaChamada(metodo);
            List<string> chamadores = ArquivosDeProducao(raiz)
                .Where(arquivo => chamada.IsMatch(File.ReadAllText(arquivo)))
                .Select(arquivo => CaminhoRelativo(raiz, arquivo))
                .ToList();

            Assert.Equal(new List<string> { arquivoPermitido }, chamadores);
        }

        [Theory]
        [InlineData("contextoEmpresa.Definir(idEmpresa, idUsuario, cargo, operadora, tipo);", MetodoDefinir, true)]
        [InlineData("contexto.Definir(1, 20, CargoFuncionario.ADMINISTRADOR, false);", MetodoDefinir, true)]
        [InlineData("contextoEmpresa.DefinirCliente(idUsuario);", MetodoDefinir, false)]
        [InlineData("contextoEmpresa.DefinirVisaoPlataforma(null);", MetodoDefinir, false)]
        [InlineData("public void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool operadora);", MetodoDefinir, false)]
        [InlineData("contextoEmpresa.Definir(idEmpresa, idUsuario, cargo, operadora, tipo);", MetodoDefinirCliente, false)]
        [InlineData("contextoEmpresa.DefinirCliente(idUsuario);", MetodoDefinirCliente, true)]
        [InlineData("contextoEmpresa.DefinirVisaoPlataforma(null);", MetodoDefinirCliente, false)]
        [InlineData("public void DefinirCliente(int idUsuario);", MetodoDefinirCliente, false)]
        [InlineData("contextoEmpresa.Definir(idEmpresa, idUsuario, cargo, operadora, tipo);", MetodoDefinirVisaoPlataforma, false)]
        [InlineData("contextoEmpresa.DefinirCliente(idUsuario);", MetodoDefinirVisaoPlataforma, false)]
        [InlineData("contextoEmpresa.DefinirVisaoPlataforma(null);", MetodoDefinirVisaoPlataforma, true)]
        [InlineData("public void DefinirVisaoPlataforma(int? idLocadora);", MetodoDefinirVisaoPlataforma, false)]
        public void DetectorDoMetodo_AcheASuaChamadaEIgnoraOsOutros(string texto, string metodo, bool deveAchar)
        {
            Regex chamada = RegexDaChamada(metodo);

            Assert.Equal(deveAchar, chamada.IsMatch(texto));
        }

        /// <summary>Chamada do metodo com ponto antes e parentese logo depois; nao casa um nome maior que comeca igual (DefinirCliente com Definir) nem declaracoes sem ponto.</summary>
        private static Regex RegexDaChamada(string metodo)
        {
            return new Regex(@"\.\s*" + Regex.Escape(metodo) + @"\s*\(");
        }

        /// <summary>Arquivos .cs de producao do backend: sem as suites de teste (AutoVia.Tests*), obj e bin.</summary>
        private static List<string> ArquivosDeProducao(string raiz)
        {
            return Directory.EnumerateFiles(raiz, "*.cs", SearchOption.AllDirectories)
                .Where(arquivo => !EhSuiteDeTeste(raiz, arquivo) && !EstaEmObjOuBin(arquivo))
                .ToList();
        }

        private static bool EhSuiteDeTeste(string raiz, string arquivo)
        {
            string relativo = Path.GetRelativePath(raiz, arquivo);
            string primeiroSegmento = relativo.Split(Path.DirectorySeparatorChar)[0];

            return primeiroSegmento.StartsWith(PrefixoDeSuitesDeTeste, StringComparison.Ordinal);
        }

        private static bool EstaEmObjOuBin(string arquivo)
        {
            return arquivo.Contains(Path.DirectorySeparatorChar + PastaObj + Path.DirectorySeparatorChar, StringComparison.Ordinal)
                || arquivo.Contains(Path.DirectorySeparatorChar + PastaBin + Path.DirectorySeparatorChar, StringComparison.Ordinal);
        }

        private static string CaminhoRelativo(string raiz, string arquivo)
        {
            return Path.GetRelativePath(raiz, arquivo).Replace(Path.DirectorySeparatorChar, SeparadorDeCaminho);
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
