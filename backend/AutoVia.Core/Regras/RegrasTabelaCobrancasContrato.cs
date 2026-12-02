using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;

namespace AutoVia.Core.Regras;

/// <summary>Leitura estrita da tabela assinada: confere o hash do texto guardado antes de ler os campos (a coluna e text e o conteudo volta identico).</summary>
public static class RegrasTabelaCobrancasContrato
{
    /// <summary>Recusa (409 de documento ilegivel ou adulterado) quando o texto guardado nao confere com o hash gravado na assinatura.</summary>
    public static void ConferirHash(ContratoLocacao contrato)
    {
        if (string.IsNullOrEmpty(contrato.DocumentoJson)
            || !string.Equals(RegrasContratoLocacao.CalcularHashSha256(contrato.DocumentoJson), contrato.HashSha256, StringComparison.Ordinal))
        {
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        }
    }

    /// <summary>Verdadeiro quando o documento assinado nao tem tabela de cobrancas (a locadora ainda nao tinha politica). Confere o hash antes.</summary>
    public static bool SemTabela(ContratoLocacao contrato)
    {
        ConferirHash(contrato);
        using JsonDocument json = JsonDocument.Parse(contrato.DocumentoJson);
        string nome = ConstantsValues.ContratoOpcoesJson.PropertyNamingPolicy!.ConvertName(nameof(ContratoDocumentoVO.TabelaCobrancas));
        bool semTabela = !json.RootElement.TryGetProperty(nome, out JsonElement tabela) || tabela.ValueKind == JsonValueKind.Null;

        return semTabela;
    }

    public static ConfiguracaoCobrancaExtra Ler(ContratoLocacao contrato, Locacao locacao)
    {
        ConferirHash(contrato);
        using JsonDocument json = JsonDocument.Parse(contrato.DocumentoJson);
        JsonElement raiz = json.RootElement;
        int versao = Inteiro(raiz, nameof(ContratoDocumentoVO.VersaoDocumento));
        if ((versao != 1 && versao != 2) || contrato.IdLocacao != locacao.IdLocacao)
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        JsonElement dadosLocacao = Campo(raiz, nameof(ContratoDocumentoVO.Locacao));
        if (Inteiro(dadosLocacao, nameof(ContratoLocacaoDocumentoVO.Numero)) != locacao.IdLocacao)
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        JsonElement tabela = Campo(raiz, nameof(ContratoDocumentoVO.TabelaCobrancas));
        ConfiguracaoCobrancaExtra efetiva = new ConfiguracaoCobrancaExtra
        {
            IdConfiguracao = versao == 2 ? Inteiro(tabela, nameof(ContratoTabelaCobrancasVO.IdConfiguracao)) : 0,
            IdEmpresa = locacao.Veiculo.IdEmpresa, IdCategoria = locacao.Veiculo.IdCategoria,
            Versao = Inteiro(tabela, nameof(ContratoTabelaCobrancasVO.VersaoConfiguracao)),
            FranquiaKm = Inteiro(tabela, nameof(ContratoTabelaCobrancasVO.FranquiaKm)),
            BaseFranquia = Texto(tabela, nameof(ContratoTabelaCobrancasVO.BaseFranquia)),
            ValorKmExcedente = Moeda(tabela, nameof(ContratoTabelaCobrancasVO.ValorKmExcedenteStr)),
            ValorTanqueCompleto = Moeda(tabela, nameof(ContratoTabelaCobrancasVO.ValorTanqueCompletoStr)),
            ToleranciaAtrasoMinutos = Inteiro(tabela, nameof(ContratoTabelaCobrancasVO.ToleranciaAtrasoMinutos)),
            UnidadeAtraso = Texto(tabela, nameof(ContratoTabelaCobrancasVO.UnidadeAtraso)),
            FracionamentoAtraso = Texto(tabela, nameof(ContratoTabelaCobrancasVO.FracionamentoAtraso)),
            ValorUnidadeAtraso = Moeda(tabela, nameof(ContratoTabelaCobrancasVO.ValorUnidadeAtrasoStr)),
            BaseAvarias = Texto(tabela, nameof(ContratoTabelaCobrancasVO.BaseAvarias))
        };
        if ((versao == 2 && efetiva.IdConfiguracao <= 0) || efetiva.Versao <= 0 || efetiva.FranquiaKm < 0 || efetiva.ToleranciaAtrasoMinutos < 0
            || (efetiva.BaseFranquia != ConstantsMessage.CobrancasExtrasTotal && efetiva.BaseFranquia != ConstantsMessage.CobrancasExtrasPorDiaria)
            || (efetiva.UnidadeAtraso != ConstantsMessage.CobrancasExtrasHora && efetiva.UnidadeAtraso != ConstantsMessage.CobrancasExtrasDiaria)
            || (efetiva.FracionamentoAtraso != ConstantsMessage.CobrancasExtrasIniciada && efetiva.FracionamentoAtraso != ConstantsMessage.CobrancasExtrasProporcional)
            || efetiva.BaseAvarias != ConstantsMessage.CobrancasExtrasEstimativaVistoria)
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return efetiva;
    }

    public static bool MesmasRegras(ConfiguracaoCobrancaExtra candidata, ConfiguracaoCobrancaExtra assinada)
    {
        return candidata.Versao == assinada.Versao && candidata.FranquiaKm == assinada.FranquiaKm && candidata.BaseFranquia == assinada.BaseFranquia
            && candidata.ValorKmExcedente == assinada.ValorKmExcedente && candidata.ValorTanqueCompleto == assinada.ValorTanqueCompleto
            && candidata.ToleranciaAtrasoMinutos == assinada.ToleranciaAtrasoMinutos && candidata.UnidadeAtraso == assinada.UnidadeAtraso
            && candidata.FracionamentoAtraso == assinada.FracionamentoAtraso && candidata.ValorUnidadeAtraso == assinada.ValorUnidadeAtraso
            && candidata.BaseAvarias == assinada.BaseAvarias;
    }

    /// <summary>
    /// Politica de REFERENCIA do contrato com tabela: so identificador e categoria. Os valores e a versao vem sempre da tabela assinada.
    /// Versao 2: a linha do identificador gravado, mesmo desativada. Versao 1 (sem identificador), nesta ordem: (1) a correspondencia
    /// UNICA por MesmasRegras entre todas as linhas, inclusive desativadas; (2) senao, a ativa mais recente; (3) senao, a mais recente
    /// de todas. Nula quando nao ha nenhuma (ou o identificador da versao 2 nao existe).
    /// </summary>
    public static ConfiguracaoCobrancaExtra? EscolherReferencia(ConfiguracaoCobrancaExtra assinada, IReadOnlyCollection<ConfiguracaoCobrancaExtra> daLocadoraECategoria)
    {
        if (assinada.IdConfiguracao > 0)
        {
            ConfiguracaoCobrancaExtra? porIdentificador = daLocadoraECategoria.FirstOrDefault(x => x.IdConfiguracao == assinada.IdConfiguracao);

            return porIdentificador;
        }

        List<ConfiguracaoCobrancaExtra> iguais = daLocadoraECategoria.Where(x => MesmasRegras(x, assinada)).ToList();

        if (iguais.Count == 1)
        {
            return iguais[0];
        }

        List<ConfiguracaoCobrancaExtra> ativas = daLocadoraECategoria.Where(x => x.DisabledAt == null).ToList();
        ConfiguracaoCobrancaExtra? escolhida = ativas.OrderByDescending(x => x.IdConfiguracao).FirstOrDefault()
            ?? daLocadoraECategoria.OrderByDescending(x => x.IdConfiguracao).FirstOrDefault();

        return escolhida;
    }

    private static JsonElement Campo(JsonElement objeto, string propriedade)
    {
        string nome = ConstantsValues.ContratoOpcoesJson.PropertyNamingPolicy!.ConvertName(propriedade);
        if (objeto.ValueKind != JsonValueKind.Object || !objeto.TryGetProperty(nome, out JsonElement campo))
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return campo;
    }

    private static int Inteiro(JsonElement objeto, string propriedade)
    {
        JsonElement campo = Campo(objeto, propriedade);
        if (campo.ValueKind != JsonValueKind.Number || !campo.TryGetInt32(out int numero))
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return numero;
    }

    private static string Texto(JsonElement objeto, string propriedade)
    {
        JsonElement campo = Campo(objeto, propriedade);
        if (campo.ValueKind != JsonValueKind.String || string.IsNullOrEmpty(campo.GetString()))
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return campo.GetString()!;
    }

    /// <summary>Confere o numero e a faixa da moeda; o texto pode vir em outra formatacao do mesmo numero (a formatacao da cultura pode mudar).</summary>
    private static decimal Moeda(JsonElement objeto, string propriedade)
    {
        string texto = Texto(objeto, propriedade);
        if (!decimal.TryParse(texto, NumberStyles.Currency, CultureInfo.GetCultureInfo("pt-BR"), out decimal valor)
            || valor <= 0m || valor > 99999999.99m)
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return valor;
    }
}
