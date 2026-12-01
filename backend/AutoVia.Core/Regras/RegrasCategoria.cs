using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras do nome da categoria (area da plataforma). Sem banco, sem log e sem relogio.
    /// NormalizarNome percorre o texto por ponto de codigo (Rune, nao por char): espacos (inclusive tabulacao e quebra de linha)
    /// e os enchimentos que aparecem em branco viram um espaco; saem os caracteres de controle, de formatacao, substitutos,
    /// de uso privado, nao atribuidos e o U+FFFD (substituto isolado); depois apara as pontas e colapsa espacos internos.
    /// A caixa digitada e preservada. Pode devolver vazio; quem chama recusa.
    /// ChaveDeComparacao devolve a chave da unicidade entre ativas: normaliza o nome antes (aceita nome nao normalizado), depois
    /// forma de compatibilidade (largura total vira ASCII), sem marcas (inclusive seletores de variacao suplementares) e em maiusculas.
    /// SemConteudo diz se a chave de comparacao nao tem texto.
    /// </summary>
    public static class RegrasCategoria
    {
        private const string PadraoEspacos = @"\s+";
        private const string EspacoUnico = " ";

        private const int EnchimentoHangulInicial = 0x115F;
        private const int EnchimentoHangulMedial = 0x1160;
        private const int EnchimentoHangul = 0x3164;
        private const int EnchimentoHangulMeiaLargura = 0xFFA0;
        private const int BrailleEmBranco = 0x2800;
        private const int SubstitutoDeCaractereInvalido = 0xFFFD;

        /// <summary>Pontos de codigo que aparecem em branco na tela: viram espaco antes de qualquer outra regra.</summary>
        private static readonly HashSet<int> PontosDeCodigoEmBranco = new HashSet<int>
        {
            EnchimentoHangulInicial,
            EnchimentoHangulMedial,
            EnchimentoHangul,
            EnchimentoHangulMeiaLargura,
            BrailleEmBranco
        };

        /// <summary>Categorias Unicode que saem do nome (nao mostram nada e nao fazem parte do texto digitado).</summary>
        private static readonly HashSet<UnicodeCategory> CategoriasQueSaem = new HashSet<UnicodeCategory>
        {
            UnicodeCategory.Control,
            UnicodeCategory.Format,
            UnicodeCategory.Surrogate,
            UnicodeCategory.PrivateUse,
            UnicodeCategory.OtherNotAssigned
        };

        /// <summary>
        /// Normaliza o nome: espacos e enchimentos viram um espaco, caracteres de controle, formatacao, substitutos, uso
        /// privado, nao atribuidos e U+FFFD saem, as pontas saem e os espacos internos colapsam. A caixa digitada e preservada.
        /// Pode devolver vazio (so invisiveis); quem chama recusa.
        /// </summary>
        public static string NormalizarNome(string nome)
        {
            StringBuilder semInvisiveis = new StringBuilder(nome.Length);

            foreach (Rune ponto in nome.EnumerateRunes())
            {
                if (Rune.IsWhiteSpace(ponto) || PontosDeCodigoEmBranco.Contains(ponto.Value))
                {
                    semInvisiveis.Append(EspacoUnico);
                    continue;
                }

                if (ponto.Value == SubstitutoDeCaractereInvalido || CategoriasQueSaem.Contains(Rune.GetUnicodeCategory(ponto)))
                {
                    continue;
                }

                semInvisiveis.Append(ponto.ToString());
            }

            string espacosUnicos = Regex.Replace(semInvisiveis.ToString(), PadraoEspacos, EspacoUnico);
            string normalizado = espacosUnicos.Trim();

            return normalizado;
        }

        /// <summary>
        /// Chave de comparacao (forma de compatibilidade, sem marcas e em maiusculas). Aplica NormalizarNome antes, entao aceita
        /// nome nao normalizado (espacos dobrados, invisiveis, substitutos isolados) sem lancar excecao. Nomes com a mesma chave colidem.
        /// </summary>
        public static string ChaveDeComparacao(string nome)
        {
            string nomeLimpo = NormalizarNome(nome);
            string decomposto = nomeLimpo.Normalize(NormalizationForm.FormKD);
            StringBuilder semMarcas = new StringBuilder(decomposto.Length);

            foreach (Rune ponto in decomposto.EnumerateRunes())
            {
                if (Rune.GetUnicodeCategory(ponto) != UnicodeCategory.NonSpacingMark)
                {
                    semMarcas.Append(ponto.ToString());
                }
            }

            string chave = semMarcas.ToString().ToUpperInvariant();

            return chave;
        }

        /// <summary>
        /// Diz se a chave de comparacao do nome nao tem texto: ela e vazia ou so espaco (vazio, so invisiveis, so marcas e
        /// seletores, ou um trema solto que vira espaco mais marca).
        /// </summary>
        public static bool SemConteudo(string nomeNormalizado)
        {
            string chave = ChaveDeComparacao(nomeNormalizado);
            bool semConteudo = string.IsNullOrWhiteSpace(chave);

            return semConteudo;
        }
    }
}
