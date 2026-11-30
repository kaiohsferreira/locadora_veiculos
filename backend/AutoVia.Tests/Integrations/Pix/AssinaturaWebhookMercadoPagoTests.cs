using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Pix;

namespace AutoVia.Tests.Integrations.Pix
{
    /// <summary>
    /// Assinatura do aviso do Mercado Pago (P7-BE-03, RF-33): formato dos cabecalhos (sem segredo) e HMAC (com segredo de teste
    /// inventado). A assinatura esperada sai de HmacSignature.ComputeHex sobre o manifesto escrito a mao em cada teste.
    /// </summary>
    public class AssinaturaWebhookMercadoPagoTests
    {
        private const string Segredo = "segredo-de-teste-inventado-123";
        private const string DataId = "123456789";
        private const string RequestId = "req-abc.123:xyz";
        private const string TsSegundos = "1732960000";
        private static readonly string HexZeros = new string('0', 64);

        private static string Hex(string manifesto)
        {
            return HmacSignature.ComputeHex(manifesto, Segredo);
        }

        private static AssinaturaWebhookMercadoPago.PartesAssinatura PartesValidas(string? xSignature, string? xRequestId)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato(xSignature, xRequestId);

            Assert.True(formato.Valido, formato.Motivo);
            Assert.NotNull(formato.Partes);

            return formato.Partes;
        }

        // --- Assinatura valida: segundos e milissegundos seguem o mesmo codigo; sem janela de tempo ---

        [Theory]
        [InlineData("1732960000")]
        [InlineData("1732960000123")]
        [InlineData("1000000000")]
        public void ConferirHmac_AssinaturaValida_AceitaSegundosOuMilissegundos(string ts)
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + ts + ";";
            string xSignature = "ts=" + ts + ",v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        // --- HMAC diferente: v1 trocado, segredo trocado, data.id trocado ---

        [Fact]
        public void ConferirHmac_V1Trocado_Recusa()
        {
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex("outro manifesto qualquer");

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.False(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Fact]
        public void ConferirHmac_SegredoTrocado_Recusa()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.False(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, "outro-segredo-inventado"));
        }

        [Fact]
        public void ConferirHmac_DataIdTrocado_Recusa()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.False(AssinaturaWebhookMercadoPago.ConferirHmac(partes, "987654321", Segredo));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public void ConferirHmac_SegredoAusente_Recusa(string? segredo)
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.False(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, segredo));
        }

        // --- Formato sem segredo: ausente, vazio, v1, tamanho, pares ---

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public void ConferirFormato_AusenteOuVazio_DevolveMotivoAusente(string? xSignature)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato(xSignature, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoAusente, formato.Motivo);
            Assert.Null(formato.Partes);
        }

        [Theory]
        [InlineData("ts=1732960000")]
        [InlineData("ts=1732960000,v1=abc")]
        [InlineData("ts=1732960000,v1=")]
        public void ConferirFormato_V1AusenteOuCurto_DevolveMotivoV1(string xSignature)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato(xSignature, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoV1, formato.Motivo);
        }

        [Fact]
        public void ConferirFormato_V1NaoHexadecimal_DevolveMotivoV1()
        {
            string naoHex = new string('g', 64);

            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",v1=" + naoHex, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoV1, formato.Motivo);
        }

        [Fact]
        public void ConferirFormato_ChaveRepetida_DevolveMotivoFormato()
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",ts=2," + "v1=" + HexZeros, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoFormato, formato.Motivo);
        }

        [Fact]
        public void ConferirFormato_ChaveRepetidaSemDiferenciarMaiusculas_DevolveMotivoFormato()
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",TS=2,v1=" + HexZeros, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoFormato, formato.Motivo);
        }

        [Fact]
        public void ConferirFormato_ParSemIgual_DevolveMotivoFormato()
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",xyz,v1=" + HexZeros, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoFormato, formato.Motivo);
        }

        [Fact]
        public void ConferirFormato_AcimaDe256Caracteres_DevolveMotivoFormato()
        {
            string xSignature = "ts=" + new string('1', 250) + ",v1=" + HexZeros;

            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato(xSignature, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoFormato, formato.Motivo);
        }

        // --- Pares: espacos, maiusculas em v1, chave desconhecida ---

        [Fact]
        public void ConferirFormato_ParesComEspacosEChavesEmMaiusculas_Aceita()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = " TS = " + TsSegundos + " , V1 = " + Hex(manifesto) + " ";

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.Equal(TsSegundos, partes.Ts);
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Fact]
        public void ConferirFormato_ChaveDesconhecida_E_IgnoradaNaConferencia()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",x=1,v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Fact]
        public void ConferirFormato_V1EmMaiusculas_E_Aceito()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex(manifesto).ToUpperInvariant();

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        // --- Ts e x-request-id ausentes saem do manifesto junto com o par ---

        [Fact]
        public void ConferirHmac_TsAusente_ManifestoSemOPar()
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;";
            string xSignature = "v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.Null(partes.Ts);
            Assert.Equal("id:123456789;request-id:req-abc.123:xyz;", AssinaturaWebhookMercadoPago.MontarManifesto(partes, DataId));
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public void ConferirHmac_RequestIdAusente_ManifestoSemOPar(string? xRequestId)
        {
            string manifesto = "id:123456789;ts:" + TsSegundos + ";";
            string xSignature = "ts=" + TsSegundos + ",v1=" + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, xRequestId);

            Assert.Null(partes.RequestId);
            Assert.Equal("id:123456789;ts:" + TsSegundos + ";", AssinaturaWebhookMercadoPago.MontarManifesto(partes, DataId));
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Fact]
        public void MontarManifesto_DataIdAusente_OmiteOSegmentoDoId()
        {
            AssinaturaWebhookMercadoPago.PartesAssinatura partes = new AssinaturaWebhookMercadoPago.PartesAssinatura(TsSegundos, HexZeros, RequestId);

            Assert.Equal("request-id:req-abc.123:xyz;ts:1732960000;", AssinaturaWebhookMercadoPago.MontarManifesto(partes, null));
        }

        [Fact]
        public void MontarManifesto_DataIdEmMaiusculas_ViraMinusculas()
        {
            AssinaturaWebhookMercadoPago.PartesAssinatura partes = new AssinaturaWebhookMercadoPago.PartesAssinatura(TsSegundos, HexZeros, RequestId);

            Assert.Equal("id:abc;request-id:req-abc.123:xyz;ts:1732960000;", AssinaturaWebhookMercadoPago.MontarManifesto(partes, "ABC"));
        }

        // --- x-request-id invalido ---

        [Theory]
        [InlineData("req com espaco")]
        [InlineData("req/123")]
        [InlineData("req@123")]
        public void ConferirFormato_RequestIdForaDoPadrao_DevolveMotivoRequestId(string xRequestId)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",v1=" + HexZeros, xRequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoRequestId, formato.Motivo);
        }

        // --- Ts: vazio conta como ausente; com valor, so digitos (contrato A3) ---

        [Theory]
        [InlineData("ts=,v1=")]
        [InlineData("ts=   ,v1=")]
        public void ConferirFormato_TsVazioOuEmBranco_ContaComoAusente(string prefixo)
        {
            string manifesto = "id:123456789;request-id:req-abc.123:xyz;";
            string xSignature = prefixo + Hex(manifesto);

            AssinaturaWebhookMercadoPago.PartesAssinatura partes = PartesValidas(xSignature, RequestId);

            Assert.Null(partes.Ts);
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, Segredo));
        }

        [Theory]
        [InlineData("17x")]
        [InlineData("1732960000abc")]
        [InlineData("-1")]
        [InlineData("1732960000123456789012")]
        public void ConferirFormato_TsComLetraOuSinalOuMaisDe20Digitos_DevolveMotivoFormato(string ts)
        {
            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + ts + ",v1=" + HexZeros, RequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoFormato, formato.Motivo);
        }

        // --- Vetores de HMAC calculados FORA do codigo (segredo de teste 'segredo-de-teste-webhook'): valor esperado fixo ---

        private const string SegredoDoVetor = "segredo-de-teste-webhook";

        [Theory]
        [InlineData("1742505638683", "bb56a2f1-6aae-46ac-982e-9dcd3581d08e", "id:123456789;request-id:bb56a2f1-6aae-46ac-982e-9dcd3581d08e;ts:1742505638683;", "d35c9a1e854c732b73c8dd03795251bb1a4b6d9802844f0a8c7f45d07e08f9ef")]
        [InlineData("1742505638", null, "id:123456789;ts:1742505638;", "fe9295817d1742c79bedd91f66c5ef5a88a124544b4224fccd1e7ff751ca47ff")]
        [InlineData(null, null, "id:123456789;", "1c67b216a705ffc2d43966b695c32b1f8ce23a22da9a2eb5d6bd35d1c5052ebf")]
        public void VetorDeHmac_ConfereComOValorFixoCalculadoForaDoCodigo(string? ts, string? requestId, string manifestoEsperado, string v1Esperado)
        {
            AssinaturaWebhookMercadoPago.PartesAssinatura partes = new AssinaturaWebhookMercadoPago.PartesAssinatura(ts, v1Esperado, requestId);

            Assert.Equal(manifestoEsperado, AssinaturaWebhookMercadoPago.MontarManifesto(partes, DataId));
            Assert.True(AssinaturaWebhookMercadoPago.ConferirHmac(partes, DataId, SegredoDoVetor));
        }

        [Fact]
        public void ConferirFormato_RequestIdComMaisDe128Caracteres_DevolveMotivoRequestId()
        {
            string xRequestId = new string('a', 129);

            AssinaturaWebhookMercadoPago.ResultadoFormato formato = AssinaturaWebhookMercadoPago.ConferirFormato("ts=" + TsSegundos + ",v1=" + HexZeros, xRequestId);

            Assert.False(formato.Valido);
            Assert.Equal(ConstantsWebhookPix.MotivoRequestId, formato.Motivo);
        }
    }
}
