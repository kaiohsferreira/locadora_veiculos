using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Lista unica de colunas proibidas nas projecoes da area da plataforma. Todas as checagens dos testes usam esta lista
    /// pela funcao Encontradas. A maioria dos termos e procurada como trecho do texto (por "contem", sem diferenciar
    /// maiusculas); os termos de ListaComLimite so casam no comeco de um pedaco do nome (o sublinhado conta como separador).
    /// </summary>
    public static class ColunasProibidasPlataforma
    {
        /// <summary>Colunas e trechos que nunca podem aparecer numa projecao (uniao das listas das suites de linha e de consulta SQL, mais comprador e os termos de pessoa e de pagamento).</summary>
        public static readonly string[] Lista =
        {
            "id_cliente", "id_funcionario", "cpf", "email", "telefone", "cnh", "senha", "google_sub", "valor_caucao",
            "numero_nota_fiscal", "chassi", "renavam", "fornecedor", "id_transacao", "cnpj", "endereco", "logradouro", "bairro",
            "cep", "cnh_numero", "cnh_categoria", "cnh_validade", "senha_hash", "versao_sessao", "data_nascimento", "complemento",
            "qr_code_base64", "pix_copia_e_cola", "pix_expira_em", "contrato_locacao", "documento_json", "hash_sha256",
            "nome_assinante", "assinatura_png_base64", "assinado_em", "aceite_condicoes_gerais", "aceite_politica_combustivel",
            "vistoria", "avaria", "sinistro", "multa", "cobranca_extra", "cliente_locadora", "cliente_documento", "comprador",
            "documento", "pix", "hash", "transacao", "versao", "assinante", "caucao", "motorista", "locatario", "proprietario",
            "celular", "usuario"
        };

        /// <summary>Termos que so casam no comeco de um pedaco do nome: "rg" pega rg, numero_rg, rg_emissor, rgemissor e rg2, mas nao cargo, carga_horaria, margem nem org.</summary>
        public static readonly string[] ListaComLimite =
        {
            "rg"
        };

        /// <summary>Devolve os termos que aparecem no texto: os de Lista por "contem" e os de ListaComLimite no comeco de um pedaco do nome, sem diferenciar maiusculas.</summary>
        public static List<string> Encontradas(string texto)
        {
            List<string> achados = new List<string>();

            foreach (string coluna in Lista)
            {
                if (texto.Contains(coluna, StringComparison.OrdinalIgnoreCase))
                {
                    achados.Add(coluna);
                }
            }

            foreach (string termo in ListaComLimite)
            {
                string padrao = "(?<![a-z0-9])" + Regex.Escape(termo);

                if (Regex.IsMatch(texto, padrao, RegexOptions.IgnoreCase))
                {
                    achados.Add(termo);
                }
            }

            return achados;
        }
    }
}
