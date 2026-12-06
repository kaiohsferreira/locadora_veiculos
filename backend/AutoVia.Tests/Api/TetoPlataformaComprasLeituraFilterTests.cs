using AutoVia.Api.Extensions;
using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Tetos de compras da plataforma: quatro janelas em ordem (minuto e dia do funcionario, minuto e dia da operadora inteira).
    /// Pedido recusado nao gasta nenhuma janela (TentarCompras confere antes de consumir); mesma empresa soma na janela da
    /// operadora e cada funcionario tem a sua; a ordem vale quando mais de uma janela esta esgotada. Os quatro padroes (20, 300, 40
    /// e 900) sao provados pelo comportamento, com o construtor de configuracao: os de 300 e 900 com as janelas de minuto altas e
    /// as de dia ausentes, e cada chave de compras lida da configuracao e ligada a janela certa. Filtro com 429 e registro do nome
    /// do teto, pedido 400 consome a cota e janela de 24 horas.
    /// </summary>
    public class TetoPlataformaComprasLeituraFilterTests
    {
        private const int IdEmpresaDeTeste = 5;
        private const int IdEmpresaOutra = 9;
        private const int IdFuncionarioDeTeste = 7;
        private const int IdFuncionarioOutro = 8;
        private const int LimiteGrandeDeTeste = 1000;
        private const int LimitePadraoMinutoFuncionario = 20;
        private const int LimitePadraoMinutoOperadora = 40;

        private static TetoPlataformaPorOperador CriarTetoComLimites(int comprasOperadorMinuto, int comprasOperadorDia, int comprasOperadoraMinuto, int comprasOperadoraDia)
        {
            return new TetoPlataformaPorOperador(
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                comprasOperadorMinuto,
                comprasOperadorDia,
                comprasOperadoraMinuto,
                comprasOperadoraDia);
        }

        private static TetoPlataformaComprasLeituraFilter CriarFiltro(TetoPlataformaPorOperador teto, FakeLogService log)
        {
            return new TetoPlataformaComprasLeituraFilter(teto, new ContextoDeTesteCompras(IdEmpresaDeTeste, IdFuncionarioDeTeste), log);
        }

        private static string ChaveFuncionario(int idFuncionario)
        {
            return ConstantsValues.PrefixoChaveOperadorPessoas + idFuncionario.ToString();
        }

        private static string ChaveEmpresa(int idEmpresa)
        {
            return ConstantsValues.PrefixoChaveEmpresaOperadora + idEmpresa.ToString();
        }

        /// <summary>Roda o filtro com uma acao que devolve 400 (o model binding recusa depois do filtro, por isso a cota ja foi consumida).</summary>
        private static Task ExecutarComPedidoInvalido(TetoPlataformaComprasLeituraFilter filtro)
        {
            DefaultHttpContext httpContext = new DefaultHttpContext();
            ActionContext acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
            List<IFilterMetadata> filtros = new List<IFilterMetadata>();
            ResourceExecutingContext contexto = new ResourceExecutingContext(acao, filtros, new List<IValueProviderFactory>());
            ResourceExecutionDelegate proximo = () => Task.FromResult(new ResourceExecutedContext(acao, filtros) { Result = new BadRequestResult() });

            return filtro.OnResourceExecutionAsync(contexto, proximo);
        }

        [Fact]
        public async Task LimitePadraoDoMinuto_ViraVinte_E_A21aChamadaLevaCom429()
        {
            TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(new ConfigurationBuilder().Build());
            FakeLogService log = new FakeLogService();
            TetoPlataformaComprasLeituraFilter filtro = CriarFiltro(teto, log);

            for (int chamada = 1; chamada <= LimitePadraoMinutoFuncionario; chamada++)
            {
                await ExecutarComPedidoInvalido(filtro);
            }

            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));
        }

        /// <summary>Padrao da operadora inteira no minuto: 40 pedidos de funcionarios diferentes passam e o 41o recusa pela operadora minuto.</summary>
        [Fact]
        public void PadraoDaOperadoraMinuto_E40_NoConstrutorDeConfiguracaoVazia()
        {
            TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(new ConfigurationBuilder().Build());

            for (int funcionario = 1; funcionario <= LimitePadraoMinutoOperadora; funcionario++)
            {
                Assert.Null(teto.TentarCompras(ChaveFuncionario(funcionario), ChaveEmpresa(IdEmpresaDeTeste)));
            }

            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(LimitePadraoMinutoOperadora + 1), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>Construtor de oito argumentos (sem compras): o teste de compras usa o padrao de 20 por minuto do funcionario.</summary>
        [Fact]
        public void ConstrutorComOitoArgumentos_UsaOPadraoDeComprasDaConstante()
        {
            using TetoPlataformaPorOperador teto = new TetoPlataformaPorOperador(1, 1, 1, 1, 1, 1, 1, 1);

            for (int chamada = 1; chamada <= LimitePadraoMinutoFuncionario; chamada++)
            {
                Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            }

            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>
        /// Operador-min 10, operador-dia 2, operadora-min 1, operadora-dia 10: a 1a passa; da 2a a 6a TODAS recusam pela operadora
        /// minuto (ordem: a janela do operador dia nao gasta nas recusas, por isso o funcionario ainda tem um dia livre).
        /// </summary>
        [Fact]
        public void RecusaNaoGastaNada_DaSegundaSextaRecusaPelaOperadoraMinuto_E_OProprioDiaFicaLivre()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: 10, comprasOperadorDia: 2, comprasOperadoraMinuto: 1, comprasOperadoraDia: 10);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));

            for (int chamada = 2; chamada <= 6; chamada++)
            {
                Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            }

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaOutra)));
        }

        /// <summary>Dois funcionarios da mesma empresa: cada um tem a sua janela de minuto e os dois somam na janela da operadora.</summary>
        [Fact]
        public void DoisFuncionariosDaMesmaEmpresa_CadaUmComSuaJanelaESomamNaOperadora()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: 2, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: 3, comprasOperadoraDia: LimiteGrandeDeTeste);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioOutro), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioOutro), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>Com mais de uma janela esgotada, a primeira na ordem (operador minuto, operador dia, operadora minuto, operadora dia) e a que vale.</summary>
        [Fact]
        public void OrdemDasJanelas_QuandoVariasEstaoEsgotadas_ValeAPrimeiraDaOrdem()
        {
            TetoPlataformaPorOperador tudoEsgotado = CriarTetoComLimites(comprasOperadorMinuto: 1, comprasOperadorDia: 1, comprasOperadoraMinuto: 1, comprasOperadoraDia: 1);
            Assert.Null(tudoEsgotado.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorMinuto, tudoEsgotado.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));

            TetoPlataformaPorOperador minutoEDiaDaOperadora = CriarTetoComLimites(comprasOperadorMinuto: 1, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: 1);
            Assert.Null(minutoEDiaDaOperadora.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorMinuto, minutoEDiaDaOperadora.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));

            TetoPlataformaPorOperador operadoraMinutoEDia = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: 1, comprasOperadoraDia: 1);
            Assert.Null(operadoraMinutoEDia.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, operadoraMinutoEDia.TentarCompras(ChaveFuncionario(IdFuncionarioOutro), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>Conferir nao consome: as recusas pela operadora nao gastam o minuto do funcionario, que continua com uma passagem.</summary>
        [Fact]
        public void Conferir_NaoConsome_AsJanelasQueAindaTinhamPermissao()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: 2, comprasOperadorDia: 2, comprasOperadoraMinuto: 1, comprasOperadoraDia: LimiteGrandeDeTeste);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaOutra)));
        }

        [Fact]
        public async Task RecusaDoMinutoDoFuncionario_RegistraONomeDoTeto()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: 1, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaComprasLeituraFilter filtro = CriarFiltro(teto, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            List<string> registros = log.Snapshot();
            Assert.Contains(registros, linha => linha.Contains(ConstantsValues.NomeTetoComprasOperadorMinuto));
            Assert.DoesNotContain(registros, linha => linha.Contains(ConstantsValues.NomeTetoComprasOperadoraMinuto));
        }

        [Fact]
        public async Task RecusaDoDiaDoFuncionario_RegistraONomeDoTeto()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: 2, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaComprasLeituraFilter filtro = CriarFiltro(teto, log);

            await ExecutarComPedidoInvalido(filtro);
            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            Assert.Contains(log.Snapshot(), linha => linha.Contains(ConstantsValues.NomeTetoComprasOperadorDia));
        }

        [Fact]
        public async Task RecusaDoDiaDaOperadora_RegistraONomeDoTetoDaOperadora()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: 1);
            FakeLogService log = new FakeLogService();
            TetoPlataformaComprasLeituraFilter filtro = CriarFiltro(teto, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            Assert.Contains(log.Snapshot(), linha => linha.Contains(ConstantsValues.NomeTetoComprasOperadoraDia));
        }

        [Fact]
        public async Task PedidoComErro400_ConsomeACota()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: 2, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaComprasLeituraFilter filtro = CriarFiltro(teto, log);

            await ExecutarComPedidoInvalido(filtro);
            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));
        }

        /// <summary>Configuracao em memoria com as quatro chaves de compras em 1000 (nenhuma janela esgota nos testes que nao miram nela).</summary>
        private static Dictionary<string, string?> LimitesComprasAltos()
        {
            return new Dictionary<string, string?>
            {
                [ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = "1000",
                [ConstantsValues.ChaveLimiteComprasPorOperadorDia] = "1000",
                [ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto] = "1000",
                [ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia] = "1000"
            };
        }

        private static TetoPlataformaPorOperador CriarTetoPorConfiguracao(Dictionary<string, string?> valores)
        {
            IConfiguration configuracao = new ConfigurationBuilder().AddInMemoryCollection(valores).Build();

            return new TetoPlataformaPorOperador(configuracao);
        }

        /// <summary>B1a: sem a chave de dia do funcionario, o padrao de 300 vale. Minutos altos: so o dia recusa a 301a chamada.</summary>
        [Fact]
        public void PadraoDoDiaDoFuncionario_E300_RecusaA301aComONomeDoTetoDoDia()
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?>
            {
                [ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = "1000",
                [ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto] = "1000"
            };
            TetoPlataformaPorOperador teto = CriarTetoPorConfiguracao(valores);

            for (int chamada = 1; chamada <= 300; chamada++)
            {
                Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            }

            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorDia, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>
        /// B1b: sem a chave de dia da operadora, o padrao de 900 vale. Tres funcionarios com 300 cada passam (900 na operadora); o
        /// primeiro pedido de um quarto funcionario recusa pelo dia da operadora (o dia do proprio funcionario ainda esta livre).
        /// </summary>
        [Fact]
        public void PadraoDoDiaDaOperadora_E900_RecusaOQuartoFuncionarioComONomeDoTetoDaOperadoraDia()
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?>
            {
                [ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = "1000",
                [ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto] = "1000"
            };
            TetoPlataformaPorOperador teto = CriarTetoPorConfiguracao(valores);

            for (int funcionario = 1; funcionario <= 3; funcionario++)
            {
                for (int chamada = 1; chamada <= 300; chamada++)
                {
                    Assert.Null(teto.TentarCompras(ChaveFuncionario(funcionario), ChaveEmpresa(IdEmpresaDeTeste)));
                }
            }

            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraDia, teto.TentarCompras(ChaveFuncionario(4), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>B2: uma chave por vez. Com N=2 nela e as outras em 1000, a 3a chamada recusa com o nome DAQUELE teto.</summary>
        [Theory]
        [InlineData(ConstantsValues.ChaveLimiteComprasPorOperadorMinuto, ConstantsValues.NomeTetoComprasOperadorMinuto)]
        [InlineData(ConstantsValues.ChaveLimiteComprasPorOperadorDia, ConstantsValues.NomeTetoComprasOperadorDia)]
        [InlineData(ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto, ConstantsValues.NomeTetoComprasOperadoraMinuto)]
        [InlineData(ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia, ConstantsValues.NomeTetoComprasOperadoraDia)]
        public void UmaChaveDeCompras_NEPassaEONSeguinteRecusaComONomeDaQuelaJanela(string chave, string nomeTeto)
        {
            Dictionary<string, string?> valores = LimitesComprasAltos();
            valores[chave] = "2";
            TetoPlataformaPorOperador teto = CriarTetoPorConfiguracao(valores);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(nomeTeto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>B2 (zero e negativo): o valor invalido cai no padrao de 20 do minuto do funcionario; a 21a recusa.</summary>
        [Theory]
        [InlineData("0")]
        [InlineData("-5")]
        public void ZeroOuNegativoNaChaveDoMinuto_CaiNoPadraoDe20(string valor)
        {
            Dictionary<string, string?> valores = LimitesComprasAltos();
            valores[ConstantsValues.ChaveLimiteComprasPorOperadorMinuto] = valor;
            TetoPlataformaPorOperador teto = CriarTetoPorConfiguracao(valores);

            for (int chamada = 1; chamada <= LimitePadraoMinutoFuncionario; chamada++)
            {
                Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            }

            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>B3 (empresas): duas operadoras diferentes nao somam uma na outra; cada chave EMPRESA: tem o seu limite de minuto.</summary>
        [Fact]
        public void DuasEmpresasOperadoras_NaoSomamUmaNaOutra()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: 1, comprasOperadoraDia: LimiteGrandeDeTeste);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioOutro), ChaveEmpresa(IdEmpresaOutra)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioOutro), ChaveEmpresa(IdEmpresaOutra)));
        }

        /// <summary>B4: sem o minuto do funcionario (e com as outras tres esgotadas), o primeiro teto que recusa e o dia do funcionario.</summary>
        [Fact]
        public void OrdemB4_SemOMinutoDoFuncionario_SaiODiaDoFuncionario()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: 1, comprasOperadoraMinuto: 1, comprasOperadoraDia: 1);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadorDia, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>B4: sem os dois tetos do funcionario, o primeiro que recusa e o minuto da operadora inteira.</summary>
        [Fact]
        public void OrdemB4_SemOsDoisDoFuncionario_SaiOMinutoDaOperadora()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: 1, comprasOperadoraDia: 1);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraMinuto, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        /// <summary>B4: so o dia da operadora esgotado: sai o dia da operadora.</summary>
        [Fact]
        public void OrdemB4_SoODiaDaOperadoraEsgotado_SaiODiaDaOperadora()
        {
            TetoPlataformaPorOperador teto = CriarTetoComLimites(comprasOperadorMinuto: LimiteGrandeDeTeste, comprasOperadorDia: LimiteGrandeDeTeste, comprasOperadoraMinuto: LimiteGrandeDeTeste, comprasOperadoraDia: 1);

            Assert.Null(teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
            Assert.Equal(ConstantsValues.NomeTetoComprasOperadoraDia, teto.TentarCompras(ChaveFuncionario(IdFuncionarioDeTeste), ChaveEmpresa(IdEmpresaDeTeste)));
        }

        [Fact]
        public void JanelaDiaria_EhDeVinteEQuatroHoras()
        {
            Assert.Equal(TimeSpan.FromHours(24), TetoPlataformaPorOperador.JanelaDoTetoComprasDiario);
        }

        /// <summary>Contexto de teste com a locadora e o funcionario informados (sem regra do contexto real).</summary>
        private sealed class ContextoDeTesteCompras : IContextoEmpresa
        {
            public ContextoDeTesteCompras(int idEmpresa, int idFuncionario)
            {
                IdEmpresa = idEmpresa;
                IdFuncionario = idFuncionario;
            }

            public int IdEmpresa { get; }

            public int IdFuncionario { get; }

            public int IdCliente { get; } = 0;

            public CargoFuncionario? Cargo { get; } = null;

            public bool EmpresaOperadora { get; } = true;

            public bool PodeVerValores { get; } = false;

            public bool EquipeSuporteAutovia { get; } = false;

            public bool VisaoPlataforma { get; } = false;

            public int? IdLocadoraConsulta { get; } = null;

            public void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool empresaOperadora, TipoFuncionario tipo = TipoFuncionario.LOCADORA)
            {
            }

            public void DefinirCliente(int idCliente)
            {
            }

            public void DefinirVisaoPlataforma(int? idLocadora)
            {
            }

            public bool PodeLerEmpresa(int idEmpresaDoRegistro)
            {
                return idEmpresaDoRegistro == IdEmpresa;
            }
        }
    }
}
