using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 8 da B6c: medicao de fumaca do tempo da equipe AUTOVIA em "Todas as locadoras" (sem filtro e com idLocadora) sobre o
    /// cenario de volume pequeno (5 locadoras com 360 locacoes cada), e os totais do painel do dia com mais de 200 retiradas e devolucoes.
    /// Nao e prova de escala. Cada rota tem um aquecimento,
    /// cinco medicoes e a mediana na saida do teste. O teto e folgado (3 s por chamada). As cotas de consulta sao subidas so
    /// neste teste (WithWebHostBuilder), porque a medicao faz mais chamadas do que a cota por minuto da equipe.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class ConsultaPlataformaMedicaoPgTests
    {
        /// <summary>Rota das locacoes (lista da equipe).</summary>
        public const string RotaLocacoes = "/api/locacoes";

        /// <summary>Rota dos veiculos (listagem da frota).</summary>
        public const string RotaVeiculos = "/api/veiculos";

        /// <summary>Rota dos titulos financeiros (lista do painel financeiro).</summary>
        public const string RotaTitulos = "/api/painel/financeiro/titulos";

        /// <summary>Rota do painel financeiro (indicadores).</summary>
        public const string RotaPainelFinanceiro = "/api/painel/financeiro";

        /// <summary>Rota do custo e resultado da frota.</summary>
        public const string RotaCustoResultado = "/api/painel/custo-resultado-frota";

        /// <summary>Rota do painel do dia (retiradas e devolucoes de hoje).</summary>
        public const string RotaPainelDoDia = "/api/painel-operacional/hoje";

        /// <summary>Inicio do periodo de doze meses usado nos paineis.</summary>
        public const string PeriodoDe = "2025-12-04";

        /// <summary>Fim do periodo de doze meses usado nos paineis (o dia de hoje do cenario).</summary>
        public const string PeriodoAte = "2026-12-04";

        /// <summary>URL do painel financeiro com doze meses.</summary>
        public const string UrlPainelFinanceiroDozeMeses = RotaPainelFinanceiro + "?de=" + PeriodoDe + "&ate=" + PeriodoAte;

        /// <summary>URL do custo e resultado com doze meses.</summary>
        public const string UrlCustoResultadoDozeMeses = RotaCustoResultado + "?de=" + PeriodoDe + "&ate=" + PeriodoAte;

        /// <summary>Nome do parametro de locadora nas rotas.</summary>
        public const string ParametroIdLocadora = "idLocadora";

        /// <summary>Limite alto para as quatro cotas de consulta, so neste teste.</summary>
        public const string LimiteAltoDaCota = "100000";

        /// <summary>Teto folgado por chamada, em milissegundos.</summary>
        public const double TetoMilissegundosPorChamada = 3000.0;

        /// <summary>Medicoes por rota (depois do aquecimento).</summary>
        public const int RepeticoesMedidas = 5;

        /// <summary>Teto de itens por lista do painel do dia (o corte acontece depois da carga).</summary>
        public const int TetoItensPorLista = 200;

        /// <summary>Chave JSON do total de retiradas do painel do dia.</summary>
        public const string ChaveRetiradasTotal = "retiradasTotal";

        /// <summary>Chave JSON do total de devolucoes do painel do dia.</summary>
        public const string ChaveDevolucoesTotal = "devolucoesTotal";

        /// <summary>Chave JSON do aviso de lista cortada.</summary>
        public const string ChaveListasCortadas = "listasCortadas";

        /// <summary>Chave JSON da lista de retiradas.</summary>
        public const string ChaveRetiradas = "retiradas";

        /// <summary>Chave JSON da lista de devolucoes.</summary>
        public const string ChaveDevolucoes = "devolucoes";

        /// <summary>Mensagem quando uma chamada passa do teto folgado.</summary>
        public const string MensagemTempoAcimaDoTeto = "Uma chamada da equipe passou do teto folgado de 3 segundos.";

        /// <summary>Formato da linha de cada chamada medida.</summary>
        public const string FormatoChamada = "Medicao {0}, chamada {1}: {2:F1} ms.";

        /// <summary>Formato da linha de mediana de cada rota.</summary>
        public const string FormatoMediana = "Medicao {0}: mediana {1:F1} ms, maximo {2:F1} ms.";

        /// <summary>Formato da linha de volume do banco do teste.</summary>
        public const string FormatoVolume = "Volume: locacoes {0}, reservas {1}, pagamentos {2}, veiculos {3}, empresas {4}.";

        /// <summary>Texto da nota de carga, junto dos tempos: medicao de fumaca, com volume pequeno, que prova os totais do painel do dia e nao prova escala.</summary>
        public const string NotaDeCarga = "Carga de fumaca: 5 locadoras com 360 locacoes cada, em volume pequeno. A medicao prova os totais do painel do dia; nao prova escala.";

        /// <summary>Formato da linha da tabela final.</summary>
        public const string FormatoTabela = "Tabela | {0} | sem filtro {1:F1} ms | com idLocadora {2:F1} ms";

        /// <summary>Nome do conjunto de medicoes do painel do dia com locadora.</summary>
        public const string NomeMedicaoPainelDoDia = "painel do dia";

        /// <summary>Nome das listas e paineis medidos.</summary>
        public const string NomeLocacoes = "locacoes";

        /// <summary>Nome da lista de veiculos.</summary>
        public const string NomeVeiculos = "veiculos";

        /// <summary>Nome da lista de titulos.</summary>
        public const string NomeTitulos = "titulos financeiros";

        /// <summary>Nome do painel financeiro com doze meses.</summary>
        public const string NomePainelFinanceiro = "painel financeiro 12 meses";

        /// <summary>Nome do custo e resultado com doze meses.</summary>
        public const string NomeCustoResultado = "custo e resultado 12 meses";

        private readonly ITestOutputHelper saida;

        /// <summary>Recebe a saida do xUnit (onde ficam os tempos).</summary>
        public ConsultaPlataformaMedicaoPgTests(ITestOutputHelper saida)
        {
            this.saida = saida;
        }

        /// <summary>
        /// A equipe AUTOVIA le as telas de volume sem filtro e com idLocadora, dentro do teto; o painel do dia tem os totais
        /// certos e a lista cortada em 200.
        /// </summary>
        [FatoPostgres]
        public async Task EquipeMedeTodasAsLocadorasEOPainelDoDiaComTotaisCertos()
        {
            DateTime hoje = new DateTime(2026, 12, 4, 10, 0, 0);
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(hoje);
            CenarioVolumeConsultaPlataforma volume = await CenarioVolumeConsultaPlataforma.CriarAsync(cenario, hoje);
            int idLocadoraA = volume.IdsLocadoras[0];

            using WebApplicationFactory<Program> fabricaMedicao = cenario.Fabrica.WithWebHostBuilder(builder =>
                builder.ConfigureAppConfiguration((contexto, configuracao) => configuracao.AddInMemoryCollection(ValoresDeCotaAlta())));
            using HttpClient http = fabricaMedicao.CreateClient();

            string tokenEquipe = await ClienteHttp.LoginFuncionarioAsync(http, CenarioVolumeConsultaPlataforma.CpfEquipe, Semente.SenhaDeTeste);

            saida.WriteLine(await LerVolumeAsync(cenario));

            DateTime inicioDoDia = hoje.Date;
            DateTime fimDoDia = inicioDoDia.AddDays(1);
            int esperadoRetiradas = await ContarRetiradasDoDiaAsync(cenario, inicioDoDia, fimDoDia);
            int esperadoDevolucoes = await ContarDevolucoesDoDiaAsync(cenario, inicioDoDia, fimDoDia);

            await VerificarPainelDoDiaAsync(http, tokenEquipe, esperadoRetiradas, esperadoDevolucoes);

            List<string> linhasDaTabela = new List<string>();
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, RotaLocacoes, NomeLocacoes, idLocadoraA));
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, RotaVeiculos, NomeVeiculos, idLocadoraA));
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, RotaTitulos, NomeTitulos, idLocadoraA));
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, UrlPainelFinanceiroDozeMeses, NomePainelFinanceiro, idLocadoraA));
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, UrlCustoResultadoDozeMeses, NomeCustoResultado, idLocadoraA));
            linhasDaTabela.Add(await MedirSemEComFiltroAsync(http, tokenEquipe, RotaPainelDoDia, NomeMedicaoPainelDoDia, idLocadoraA));

            saida.WriteLine(NotaDeCarga);

            foreach (string linha in linhasDaTabela)
            {
                saida.WriteLine(linha);
            }
        }

        private async Task<string> MedirSemEComFiltroAsync(HttpClient http, string token, string url, string nome, int idLocadora)
        {
            double medianaSemFiltro = await MedirRotaAsync(http, token, url, nome + " (sem filtro)");
            double medianaComFiltro = await MedirRotaAsync(http, token, ComIdLocadora(url, idLocadora), nome + " (com idLocadora)");

            return string.Format(System.Globalization.CultureInfo.InvariantCulture, FormatoTabela, nome, medianaSemFiltro, medianaComFiltro);
        }

        private async Task<double> MedirRotaAsync(HttpClient http, string token, string url, string nomeMedicao)
        {
            using HttpResponseMessage aquecimento = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
            Assert.Equal(HttpStatusCode.OK, aquecimento.StatusCode);

            List<double> tempos = new List<double>();

            for (int i = 0; i < RepeticoesMedidas; i++)
            {
                Stopwatch cronometro = Stopwatch.StartNew();
                using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, url, token, null);
                cronometro.Stop();

                Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
                tempos.Add(cronometro.Elapsed.TotalMilliseconds);
                saida.WriteLine(string.Format(System.Globalization.CultureInfo.InvariantCulture, FormatoChamada, nomeMedicao, i + 1, cronometro.Elapsed.TotalMilliseconds));
            }

            double mediana = Mediana(tempos);
            double maximo = Maximo(tempos);
            saida.WriteLine(string.Format(System.Globalization.CultureInfo.InvariantCulture, FormatoMediana, nomeMedicao, mediana, maximo));
            Assert.True(maximo < TetoMilissegundosPorChamada, MensagemTempoAcimaDoTeto);

            return mediana;
        }

        private async Task VerificarPainelDoDiaAsync(HttpClient http, string token, int esperadoRetiradas, int esperadoDevolucoes)
        {
            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Get, RotaPainelDoDia, token, null);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);

            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);

            Assert.Equal(esperadoRetiradas, corpo.GetProperty(ChaveRetiradasTotal).GetInt32());
            Assert.Equal(esperadoDevolucoes, corpo.GetProperty(ChaveDevolucoesTotal).GetInt32());
            Assert.True(corpo.GetProperty(ChaveListasCortadas).GetBoolean());
            Assert.Equal(TetoItensPorLista, corpo.GetProperty(ChaveRetiradas).GetArrayLength());
            Assert.Equal(TetoItensPorLista, corpo.GetProperty(ChaveDevolucoes).GetArrayLength());
        }

        /// <summary>
        /// Oraculo: conta no banco bruto (IgnoreQueryFilters). O contexto sem escopo nao enxerga reservas nem locacoes, porque o
        /// filtro global exige IdEmpresaContexto &gt; 0; os predicados de exclusao, status, data e empresa ficam explicitos aqui.
        /// </summary>
        private static async Task<int> ContarRetiradasDoDiaAsync(CenarioPostgres cenario, DateTime inicio, DateTime fim)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int reservas = await db.Reservas.IgnoreQueryFilters().CountAsync(r => r.DisabledAt == null
                && (r.Status == StatusReserva.ATIVA || r.Status == StatusReserva.CONFIRMADA)
                && r.DataRetiradaPrevista >= inicio && r.DataRetiradaPrevista < fim
                && r.Veiculo.Empresa.Operadora == false && r.Veiculo.Empresa.DisabledAt == null);

            int locacoes = await db.Locacoes.IgnoreQueryFilters().CountAsync(l => l.DisabledAt == null
                && (l.Status == StatusLocacao.EM_ANDAMENTO || l.Status == StatusLocacao.ATRASADA)
                && l.DataRetirada >= inicio && l.DataRetirada < fim
                && l.Veiculo.Empresa.Operadora == false && l.Veiculo.Empresa.DisabledAt == null);

            return reservas + locacoes;
        }

        private static async Task<int> ContarDevolucoesDoDiaAsync(CenarioPostgres cenario, DateTime inicio, DateTime fim)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            return await db.Locacoes.IgnoreQueryFilters().CountAsync(l => l.DisabledAt == null
                && (l.Status == StatusLocacao.EM_ANDAMENTO || l.Status == StatusLocacao.ATRASADA)
                && l.DataDevolucaoPrevista >= inicio && l.DataDevolucaoPrevista < fim
                && l.Veiculo.Empresa.Operadora == false && l.Veiculo.Empresa.DisabledAt == null);
        }

        private static async Task<string> LerVolumeAsync(CenarioPostgres cenario)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int locacoes = await db.Locacoes.IgnoreQueryFilters().CountAsync();
            int reservas = await db.Reservas.IgnoreQueryFilters().CountAsync();
            int pagamentos = await db.Pagamentos.IgnoreQueryFilters().CountAsync();
            int veiculos = await db.Veiculos.IgnoreQueryFilters().CountAsync();
            int empresas = await db.Empresas.IgnoreQueryFilters().CountAsync();

            return string.Format(CultureInfo.InvariantCulture, FormatoVolume, locacoes, reservas, pagamentos, veiculos, empresas);
        }

        private static string ComIdLocadora(string url, int idLocadora)
        {
            string separador = url.Contains("?") ? "&" : "?";

            return url + separador + ParametroIdLocadora + "=" + idLocadora.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }

        private static Dictionary<string, string?> ValoresDeCotaAlta()
        {
            return new Dictionary<string, string?>
            {
                { ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorMinuto, LimiteAltoDaCota },
                { ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorDia, LimiteAltoDaCota },
                { ConstantsValues.ChaveLimiteConsultaPadraoPorEmpresaOperadoraMinuto, LimiteAltoDaCota },
                { ConstantsValues.ChaveLimiteConsultaPadraoPorEmpresaOperadoraDia, LimiteAltoDaCota }
            };
        }

        private static double Mediana(List<double> valores)
        {
            List<double> ordenados = new List<double>(valores);
            ordenados.Sort();

            int meio = ordenados.Count / 2;

            if (ordenados.Count % 2 == 1)
            {
                return ordenados[meio];
            }

            return (ordenados[meio - 1] + ordenados[meio]) / 2.0;
        }

        private static double Maximo(List<double> valores)
        {
            double maior = valores[0];

            foreach (double valor in valores)
            {
                if (valor > maior)
                {
                    maior = valor;
                }
            }

            return maior;
        }
    }
}
