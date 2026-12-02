using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using System.Linq;
using System.Text.RegularExpressions;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Classificacao do termo da busca de pessoas da plataforma (funcao pura, testada direto). Texto com arroba so vale como e-mail
    /// completo (formato minimo). Sem arroba: 11 digitos (com ponto, traco e espaco aceitos) sao CPF; so digitos com outro tamanho
    /// e termo invalido; com 3 letras ou mais e nome. Qualquer outra coisa, inclusive termo vazio, responde NENHUM.
    /// </summary>
    public static class RegrasBuscaPessoa
    {
        private static readonly Regex PadraoEmailCompleto = new Regex(ConstantsValues.PadraoEmailCompletoBusca, RegexOptions.CultureInvariant);

        /// <summary>Classifica o termo: NOME, CPF ou EMAIL; NENHUM quando nao ha termo ou o termo e invalido.</summary>
        public static TipoBuscaPessoa Classificar(string? termo)
        {
            if (string.IsNullOrWhiteSpace(termo))
            {
                return TipoBuscaPessoa.NENHUM;
            }

            string aparado = termo.Trim();

            if (aparado.Length > ConstantsValues.TamanhoMaximoTermoPessoa)
            {
                return TipoBuscaPessoa.NENHUM;
            }

            if (aparado.Contains('@'))
            {
                return PadraoEmailCompleto.IsMatch(aparado) ? TipoBuscaPessoa.EMAIL : TipoBuscaPessoa.NENHUM;
            }

            bool soDigitosESeparadores = aparado.All(caractere => char.IsDigit(caractere)
                || ConstantsValues.CaracteresMascaraCpf.Contains(caractere)
                || char.IsWhiteSpace(caractere));
            int quantidadeDigitos = aparado.Count(caractere => char.IsDigit(caractere));

            if (soDigitosESeparadores && quantidadeDigitos > 0)
            {
                return quantidadeDigitos == ConstantsValues.TamanhoCpfFuncionario ? TipoBuscaPessoa.CPF : TipoBuscaPessoa.NENHUM;
            }

            int quantidadeLetras = aparado.Count(caractere => char.IsLetter(caractere));

            return quantidadeLetras >= ConstantsValues.MinimoLetrasNomeBusca ? TipoBuscaPessoa.NOME : TipoBuscaPessoa.NENHUM;
        }

        /// <summary>Valor normalizado do termo para a consulta: nome em minusculas, CPF so com digitos e e-mail em minusculas.</summary>
        public static string Normalizar(string termo, TipoBuscaPessoa tipo)
        {
            string aparado = termo.Trim();

            if (tipo == TipoBuscaPessoa.CPF)
            {
                return new string(aparado.Where(caractere => char.IsDigit(caractere)).ToArray());
            }

            return aparado.ToLowerInvariant();
        }
    }
}
