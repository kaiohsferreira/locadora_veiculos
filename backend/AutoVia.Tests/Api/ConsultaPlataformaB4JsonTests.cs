using AutoVia.Communication.ViewObjects.Manutencao;
using AutoVia.Communication.ViewObjects.Seguros;
using System.Text.Json;
using System.Text.Json.Serialization;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// JSON dos VOs da B4 (manutencao, alertas, seguros e sinistros) com os campos idLocadora e nomeLocadora. Fora da visao da
    /// equipe (nulos) os campos nao saem no JSON, para a resposta de quem nao e da equipe ficar igual a de hoje. Na visao, com
    /// valores, saem.
    /// </summary>
    public class ConsultaPlataformaB4JsonTests
    {
        private const string CampoIdLocadora = "idLocadora";
        private const string CampoNomeLocadora = "nomeLocadora";
        private const int IdLocadora = 5;
        private const string NomeLocadora = "Locadora Teste";

        [Fact]
        public void ForaDaVisao_ReturnManutencaoListaVO_NaoTemOsCamposDaLocadora()
        {
            ReturnManutencaoListaVO vo = new ReturnManutencaoListaVO();

            string json = Serializar(vo);

            Assert.DoesNotContain(CampoIdLocadora, json);
            Assert.DoesNotContain(CampoNomeLocadora, json);
        }

        [Fact]
        public void ForaDaVisao_ReturnAlertaRevisaoVO_NaoTemOsCamposDaLocadora()
        {
            ReturnAlertaRevisaoVO vo = new ReturnAlertaRevisaoVO();

            string json = Serializar(vo);

            Assert.DoesNotContain(CampoIdLocadora, json);
            Assert.DoesNotContain(CampoNomeLocadora, json);
        }

        [Fact]
        public void ForaDaVisao_ReturnSeguroVO_NaoTemOsCamposDaLocadora()
        {
            ReturnSeguroVO vo = new ReturnSeguroVO();

            string json = Serializar(vo);

            Assert.DoesNotContain(CampoIdLocadora, json);
            Assert.DoesNotContain(CampoNomeLocadora, json);
        }

        [Fact]
        public void ForaDaVisao_ReturnSinistroVO_NaoTemOsCamposDaLocadora()
        {
            ReturnSinistroVO vo = new ReturnSinistroVO();

            string json = Serializar(vo);

            Assert.DoesNotContain(CampoIdLocadora, json);
            Assert.DoesNotContain(CampoNomeLocadora, json);
        }

        [Fact]
        public void NaVisao_ReturnManutencaoListaVO_TrazOsCamposDaLocadora()
        {
            ReturnManutencaoListaVO vo = new ReturnManutencaoListaVO { IdLocadora = IdLocadora, NomeLocadora = NomeLocadora };

            string json = Serializar(vo);

            Assert.Contains("\"" + CampoIdLocadora + "\":" + IdLocadora, json);
            Assert.Contains("\"" + CampoNomeLocadora + "\":\"" + NomeLocadora + "\"", json);
        }

        [Fact]
        public void NaVisao_ReturnAlertaRevisaoVO_TrazOsCamposDaLocadora()
        {
            ReturnAlertaRevisaoVO vo = new ReturnAlertaRevisaoVO { IdLocadora = IdLocadora, NomeLocadora = NomeLocadora };

            string json = Serializar(vo);

            Assert.Contains("\"" + CampoIdLocadora + "\":" + IdLocadora, json);
            Assert.Contains("\"" + CampoNomeLocadora + "\":\"" + NomeLocadora + "\"", json);
        }

        [Fact]
        public void NaVisao_ReturnSeguroVO_TrazOsCamposDaLocadora()
        {
            ReturnSeguroVO vo = new ReturnSeguroVO { IdLocadora = IdLocadora, NomeLocadora = NomeLocadora };

            string json = Serializar(vo);

            Assert.Contains("\"" + CampoIdLocadora + "\":" + IdLocadora, json);
            Assert.Contains("\"" + CampoNomeLocadora + "\":\"" + NomeLocadora + "\"", json);
        }

        [Fact]
        public void NaVisao_ReturnSinistroVO_TrazOsCamposDaLocadora()
        {
            ReturnSinistroVO vo = new ReturnSinistroVO { IdLocadora = IdLocadora, NomeLocadora = NomeLocadora };

            string json = Serializar(vo);

            Assert.Contains("\"" + CampoIdLocadora + "\":" + IdLocadora, json);
            Assert.Contains("\"" + CampoNomeLocadora + "\":\"" + NomeLocadora + "\"", json);
        }

        /// <summary>Serializa com o nome de propriedade em camelCase, como a API devolve.</summary>
        private static string Serializar(object vo)
        {
            JsonSerializerOptions opcoes = new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };

            return JsonSerializer.Serialize(vo, opcoes);
        }
    }
}
