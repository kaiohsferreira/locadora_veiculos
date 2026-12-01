using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using System;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras da venda de seminovo (P6-BE-03, RF-28; P6-BE-04, RF-29). Sem acesso a banco: o repositório lê o estado
    /// dentro da transação e pergunta aqui se a venda pode sair.
    /// </summary>
    public static class RegrasVenda
    {
        /// <summary>
        /// Motivo da recusa da efetivação (409), ou null quando a venda pode sair. Ordem: veículo já vendido (unicidade da
        /// venda por veículo), locação em andamento (RP-11), proposta que não está mais enviada, veículo fora de
        /// DISPONIVEL e nota fiscal repetida.
        /// </summary>
        public static string? MotivoRecusaEfetivacao(
            bool veiculoJaVendido,
            bool temLocacaoEmAndamento,
            StatusPropostaCompra statusProposta,
            StatusVeiculo statusVeiculo,
            bool notaFiscalDuplicada)
        {
            if (veiculoJaVendido)
            {
                return ConstantsMessage.ErroVendaVeiculoJaVendido;
            }

            if (temLocacaoEmAndamento)
            {
                return ConstantsMessage.ErroVendaVeiculoLocado;
            }

            if (statusProposta != StatusPropostaCompra.ENVIADA)
            {
                return string.Format(ConstantsMessage.ErroVendaPropostaNaoEnviada, statusProposta);
            }

            if (statusVeiculo != StatusVeiculo.DISPONIVEL)
            {
                return string.Format(ConstantsMessage.ErroVendaVeiculoIndisponivel, statusVeiculo);
            }

            if (notaFiscalDuplicada)
            {
                return ConstantsMessage.ErroVendaNotaFiscalDuplicada;
            }

            return null;
        }

        /// <summary>
        /// Status de locação que impedem a venda (RP-11): em andamento e atrasada (o carro ainda não voltou). Lista única:
        /// o repositório a usa na consulta e LocacaoEmAndamento a usa na regra.
        /// </summary>
        public static StatusLocacao[] StatusLocacoesEmAndamento()
        {
            return new StatusLocacao[] { StatusLocacao.EM_ANDAMENTO, StatusLocacao.ATRASADA };
        }

        /// <summary>Locação que impede a venda: em andamento ou atrasada (o carro ainda não voltou).</summary>
        public static bool LocacaoEmAndamento(StatusLocacao status)
        {
            return StatusLocacoesEmAndamento().Contains(status);
        }

        /// <summary>
        /// Nota fiscal como fica gravada (Z6, 30/11/2026): apara as bordas, junta os espacos internos repetidos e passa a maiusculas
        /// invariantes. Nulo quando nao sobra nada (nota vazia ou so com espacos). Sem indice e sem migration.
        /// </summary>
        public static string? NormalizarNotaFiscal(string? numeroNotaFiscal)
        {
            if (string.IsNullOrWhiteSpace(numeroNotaFiscal))
            {
                return null;
            }

            string[] partes = numeroNotaFiscal.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);

            return string.Join(" ", partes).ToUpperInvariant();
        }

        /// <summary>O estágio da documentação só avança um passo: PENDENTE → EM_TRANSFERENCIA → CONCLUIDA.</summary>
        public static bool DocumentacaoPodeIr(StatusDocumentacaoVenda atual, StatusDocumentacaoVenda novo)
        {
            return (atual == StatusDocumentacaoVenda.PENDENTE && novo == StatusDocumentacaoVenda.EM_TRANSFERENCIA)
                || (atual == StatusDocumentacaoVenda.EM_TRANSFERENCIA && novo == StatusDocumentacaoVenda.CONCLUIDA);
        }

        /// <summary>Etapa da negociação: sem venda é PROPOSTA_ENVIADA; com venda, o estágio da documentação.</summary>
        public static EtapaNegociacaoVenda Etapa(StatusDocumentacaoVenda? statusDocumentacao)
        {
            if (!statusDocumentacao.HasValue)
            {
                return EtapaNegociacaoVenda.PROPOSTA_ENVIADA;
            }

            if (statusDocumentacao.Value == StatusDocumentacaoVenda.EM_TRANSFERENCIA)
            {
                return EtapaNegociacaoVenda.EM_TRANSFERENCIA;
            }

            return statusDocumentacao.Value == StatusDocumentacaoVenda.CONCLUIDA
                ? EtapaNegociacaoVenda.CONCLUIDA
                : EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE;
        }
    }
}
