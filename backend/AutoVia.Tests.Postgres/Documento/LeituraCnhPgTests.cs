using AutoVia.Integrations.Helpers.Documento;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Documento
{
    /// <summary>
    /// Leitura automatica da CNH (P2-BE-04, lote 4 de 30/11/2026) em PostgreSQL real: o seed deixa a integracao DOCUMENTO
    /// resolvivel (provedor FAKE, SANDBOX, confianca minima 0,85), e a rota publica le a imagem de ponta a ponta, sem gravar
    /// a imagem nem o resultado. So roda com a variavel AUTOVIA_TESTE_PG_CONEXAO; sem ela, fica ignorado.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class LeituraCnhPgTests
    {
        private const string Rota = "/api/clientes/leitura-cnh";
        private const string CampoArquivo = "arquivo";
        private const string NomeCnh = "cnh.jpg";
        private const string NomeDeBaixaConfianca = "cnh-baixa-confianca.jpg";
        private const string PropriedadeNumeroCnh = "numeroCnh";
        private const string PropriedadeRequerConferencia = "requerConferenciaManual";
        private const string PropriedadeConfiancaMinima = "confiancaMinima";

        /// <summary>Soma das linhas de TODAS as tabelas do schema publico do banco do cenario (SQL puro, sem filtro de locadora).</summary>
        private const string SqlTotalDeLinhasDoBanco = "SELECT COALESCE(SUM((xpath('/row/c/text()', query_to_xml(format('SELECT COUNT(*) AS c FROM %I', table_name), false, true, '')))[1]::text::bigint), 0)::bigint FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'";

        private static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly byte[] JpegValido = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };

        private static MultipartFormDataContent FormularioCnh(string nome)
        {
            MultipartFormDataContent formulario = new MultipartFormDataContent();
            ByteArrayContent arquivo = new ByteArrayContent(JpegValido);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue(ConstantsDocumento.TipoJpeg);
            formulario.Add(arquivo, CampoArquivo, nome);

            return formulario;
        }

        /// <summary>Seed da integracao DOCUMENTO resolvido de verdade: a rota publica devolve a leitura do provedor FAKE.</summary>
        [FatoPostgres]
        public async Task LeituraCnh_RotaPublica_UsaOSeedDaIntegracaoDocumentoDePontaAPonta()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            using MultipartFormDataContent formulario = FormularioCnh(NomeCnh);

            using HttpResponseMessage resposta = await http.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal("12345678901", corpo.GetProperty(PropriedadeNumeroCnh).GetString());
            Assert.False(corpo.GetProperty(PropriedadeRequerConferencia).GetBoolean());
            Assert.Equal(0.85m, corpo.GetProperty(PropriedadeConfiancaMinima).GetDecimal());
        }

        /// <summary>Com o nome de baixa confianca, o mesmo caminho pede conferencia manual.</summary>
        [FatoPostgres]
        public async Task LeituraCnh_NomeDeBaixaConfianca_PedeConferenciaManualPeloMesmoCaminho()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            using MultipartFormDataContent formulario = FormularioCnh(NomeDeBaixaConfianca);

            using HttpResponseMessage resposta = await http.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.True(corpo.GetProperty(PropriedadeRequerConferencia).GetBoolean());
        }

        /// <summary>
        /// Leitura 200 pela rota de verdade: nenhuma linha nova em nenhuma tabela do banco (a soma das linhas de todas as tabelas
        /// nao muda) e nenhum arquivo enviado ou removido no armazenamento. O resultado so vive na resposta (decisao D18).
        /// </summary>
        [FatoPostgres]
        public async Task LeituraCnh_RotaPublica_NaoGravaLinhaNemArquivo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            long? linhasAntes = await cenario.ConsultarEscalarAsync<long>(SqlTotalDeLinhasDoBanco);
            using MultipartFormDataContent formulario = FormularioCnh(NomeCnh);

            using HttpResponseMessage resposta = await http.PostAsync(Rota, formulario);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            long? linhasDepois = await cenario.ConsultarEscalarAsync<long>(SqlTotalDeLinhasDoBanco);
            Assert.True(linhasAntes > 0);
            Assert.Equal(linhasAntes, linhasDepois);
            Assert.Equal(0, cenario.Fabrica.Armazenamento.UploadCount);
            Assert.Equal(0, cenario.Fabrica.Armazenamento.DeleteCount);
        }
    }
}
