using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Filtros de enum da plataforma por HTTP, nos cinco filtros (reservas, locacoes, estagio e forma das vendas, situacao das
    /// propostas): nome exato passa (200); seis formas de recusa dao 400 com o mesmo corpo dentro de cada filtro (lista com
    /// virgula, numero, lista de numeros, chave repetida, minusculas e nome desconhecido); valor vazio vale como ausente (200).
    /// A reflexao fixa o conjunto EXATO das propriedades enum dos filtros da plataforma. Os alugueis usam a fabrica publica
    /// PlataformaAluguelWebFactory (sem alterar o arquivo dela); as vendas usam a fabrica de PlataformaVendaHttpTests.
    /// </summary>
    public class EnumNomeExatoFiltroHttpTests
    {
        private const string TraceId = "traceId";
        private const string RotaReservas = "/api/plataforma/alugueis/reservas";
        private const string RotaLocacoes = "/api/plataforma/alugueis/locacoes";
        private const string RotaVendas = "/api/plataforma/vendas";
        private const string RotaPropostas = "/api/plataforma/vendas/propostas";
        private const string NomeDesconhecido = "NAO_EXISTE";
        private const string NumeroUm = "1";
        private const string NumeroDois = "2";

        /// <summary>Os cinco filtros de enum: rota, nome da chave na query, um nome valido e um segundo nome valido.</summary>
        public static IEnumerable<object[]> FiltrosDeAluguel()
        {
            yield return new object[] { RotaReservas, "situacao", "CANCELADA", "ATIVA" };
            yield return new object[] { RotaLocacoes, "situacao", "ATRASADA", "EM_ANDAMENTO" };
        }

        public static IEnumerable<object[]> FiltrosDeVendaEProposta()
        {
            yield return new object[] { RotaVendas, "estagio", "CONCLUIDA", "PENDENTE" };
            yield return new object[] { RotaVendas, "forma", "FINANCIAMENTO", "A_VISTA" };
            yield return new object[] { RotaPropostas, "situacao", "ENVIADA", "ACEITA" };
        }

        [Theory]
        [MemberData(nameof(FiltrosDeAluguel))]
        public async Task FiltroDeAluguel_SoNomeExatoPassaESeisRecusasTemOMesmoCorpo(string rota, string campo, string nomeValido, string nomeSegundo)
        {
            using PlataformaAluguelHttpTests.PlataformaAluguelWebFactory fabrica = new PlataformaAluguelHttpTests.PlataformaAluguelWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeAdministradorDaOperadora(fabrica.ChaveJwt, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            await VerificarFiltroAsync(cliente, token, rota, campo, nomeValido, nomeSegundo);
        }

        [Theory]
        [MemberData(nameof(FiltrosDeVendaEProposta))]
        public async Task FiltroDeVendaOuProposta_SoNomeExatoPassaESeisRecusasTemOMesmoCorpo(string rota, string campo, string nomeValido, string nomeSegundo)
        {
            using PlataformaVendaHttpTests.PlataformaVendaWebFactory fabrica = new PlataformaVendaHttpTests.PlataformaVendaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            string token = TokenDeAdministradorDaOperadora(fabrica.ChaveJwt, fabrica.AdminOperadora, fabrica.EmpresaOperadora.IdEmpresa);

            await VerificarFiltroAsync(cliente, token, rota, campo, nomeValido, nomeSegundo);
        }

        /// <summary>Nome exato: 200. As seis recusas: 400 cada, e o mesmo corpo (sem o traceId, que muda a cada pedido).</summary>
        private static async Task VerificarFiltroAsync(HttpClient cliente, string token, string rota, string campo, string nomeValido, string nomeSegundo)
        {
            using HttpResponseMessage exato = await cliente.SendAsync(Requisicao(rota + "?" + campo + "=" + nomeValido, token));
            Assert.Equal(HttpStatusCode.OK, exato.StatusCode);

            using HttpResponseMessage vazio = await cliente.SendAsync(Requisicao(rota + "?" + campo + "=", token));
            Assert.Equal(HttpStatusCode.OK, vazio.StatusCode);

            List<string> consultas = new List<string>
            {
                rota + "?" + campo + "=" + nomeValido + "," + nomeSegundo,
                rota + "?" + campo + "=" + NumeroUm,
                rota + "?" + campo + "=" + NumeroUm + "," + NumeroDois,
                rota + "?" + campo + "=" + nomeValido + "&" + campo + "=" + nomeSegundo,
                rota + "?" + campo + "=" + nomeValido.ToLowerInvariant(),
                rota + "?" + campo + "=" + NomeDesconhecido
            };

            List<string> corpos = new List<string>();

            foreach (string consulta in consultas)
            {
                using HttpResponseMessage recusa = await cliente.SendAsync(Requisicao(consulta, token));

                Assert.Equal(HttpStatusCode.BadRequest, recusa.StatusCode);
                corpos.Add(CorpoSemTraceId(await recusa.Content.ReadAsStringAsync()));
            }

            string primeiro = corpos[0];

            foreach (string corpo in corpos)
            {
                Assert.Equal(primeiro, corpo);
            }
        }

        /// <summary>Corpo como texto canonico (propriedades em ordem) sem o traceId, que e diferente em cada pedido.</summary>
        private static string CorpoSemTraceId(string texto)
        {
            using JsonDocument documento = JsonDocument.Parse(texto);
            List<string> partes = new List<string>();

            foreach (JsonProperty propriedade in documento.RootElement.EnumerateObject())
            {
                if (propriedade.Name != TraceId)
                {
                    partes.Add(propriedade.Name + "=" + propriedade.Value.GetRawText());
                }
            }

            partes.Sort(StringComparer.Ordinal);

            return string.Join("|", partes);
        }

        /// <summary>Conjunto EXATO das propriedades enum (ou enum anulavel) dos tipos atribuiveis a FiltroPlataformaComprasVO.</summary>
        [Fact]
        public void PropriedadesEnumDosFiltros_SaoExatamenteAsCinco()
        {
            List<string> encontradas = typeof(FiltroPlataformaComprasVO).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(FiltroPlataformaComprasVO).IsAssignableFrom(tipo))
                .SelectMany(tipo => tipo.GetProperties(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                    .Where(propriedade => EhEnumOuAnulavel(propriedade.PropertyType))
                    .Select(propriedade => tipo.Name + "." + propriedade.Name))
                .OrderBy(nome => nome, StringComparer.Ordinal)
                .ToList();

            List<string> esperadas = new List<string>
            {
                "FiltroPlataformaLocacaoVO.Situacao",
                "FiltroPlataformaPropostaVO.Situacao",
                "FiltroPlataformaReservaVO.Situacao",
                "FiltroPlataformaVendaVO.Estagio",
                "FiltroPlataformaVendaVO.Forma"
            };

            Assert.Equal(esperadas, encontradas);
        }

        private static bool EhEnumOuAnulavel(Type tipo)
        {
            Type tipoSemAnulavel = Nullable.GetUnderlyingType(tipo) ?? tipo;

            return tipoSemAnulavel.IsEnum;
        }

        private static HttpRequestMessage Requisicao(string url, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static string TokenDeAdministradorDaOperadora(string chaveJwt, Funcionario funcionario, int idEmpresa)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = AutenticacaoWebFactory.Emissor,
                Audiencia = AutenticacaoWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = chaveJwt
            };
            TokenService tokens = new TokenService(opcoes, new FakeLogService());
            string versaoSessao = tokens.CalcularVersaoSessao(funcionario.SenhaHash!);

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, funcionario.IdFuncionario, funcionario.Nome, CargoFuncionario.ADMINISTRADOR, versaoSessao, false, idEmpresa).Token;
        }
    }
}
