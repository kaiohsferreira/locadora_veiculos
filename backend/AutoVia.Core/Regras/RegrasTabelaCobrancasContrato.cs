using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using System.Globalization;
using System.Text.Json;

namespace AutoVia.Core.Regras;

/// <summary>Leitura estrita da tabela assinada sem regravar JSON ou comparar seu texto JSONB com o hash original.</summary>
public static class RegrasTabelaCobrancasContrato
{
    public static ConfiguracaoCobrancaExtra Ler(ContratoLocacao contrato, Locacao locacao)
    {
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

    private static decimal Moeda(JsonElement objeto, string propriedade)
    {
        string texto = Texto(objeto, propriedade);
        if (!decimal.TryParse(texto, NumberStyles.Currency, CultureInfo.GetCultureInfo("pt-BR"), out decimal valor)
            || valor <= 0m || valor > 99999999.99m || StaticMethods.FormateToMonetary(valor) != texto)
            throw new BusinessException(ConstantsMessage.ErroTabelaCobrancasContrato);
        return valor;
    }
}
