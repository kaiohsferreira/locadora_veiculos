using System;

namespace AutoVia.Communication.ViewObjects.Clientes
{
    /// <summary>
    /// Dados sugeridos pela leitura automatica da CNH (P2-BE-04, RF-09, lote 4 de 30/11/2026). O OCR so sugere: a tela preenche
    /// os campos vazios e pede para conferir. Nao traz o nome do provedor nem o do modelo, e nada disso e gravado.
    /// </summary>
    public class ReturnLeituraCnhVO
    {
        /// <summary>Numero da CNH somente com digitos. Nulo quando nao foi lido.</summary>
        public string? NumeroCnh { get; set; }

        /// <summary>Categoria lida: A, B, AB, C, D ou E. Nula quando nao foi lida ou nao e uma categoria valida.</summary>
        public string? Categoria { get; set; }

        /// <summary>Validade lida (yyyy-MM-dd). Nula quando nao foi lida.</summary>
        public DateOnly? Validade { get; set; }

        /// <summary>Validade no formato dd/MM/yyyy, ou vazio quando nao foi lida.</summary>
        public string ValidadeStr { get; set; } = string.Empty;

        /// <summary>Confianca 0 a 1 do numero (0 quando o campo nao foi lido).</summary>
        public decimal ConfiancaNumero { get; set; }

        /// <summary>Confianca 0 a 1 da categoria (0 quando o campo nao foi lido).</summary>
        public decimal ConfiancaCategoria { get; set; }

        /// <summary>Confianca 0 a 1 da validade (0 quando o campo nao foi lido).</summary>
        public decimal ConfiancaValidade { get; set; }

        /// <summary>Menor das tres confiancas (campo ausente conta 0).</summary>
        public decimal ConfiancaGeral { get; set; }

        /// <summary>Confianca minima configurada para a leitura, de 0 a 1.</summary>
        public decimal ConfiancaMinima { get; set; }

        /// <summary>Verdadeiro quando a confianca geral e menor que a minima, ou algum campo falta. Igual a minima nao exige conferencia.</summary>
        public bool RequerConferenciaManual { get; set; }
    }
}
