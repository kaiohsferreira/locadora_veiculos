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
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Tetos da busca de clientes da plataforma: quatro janelas em ordem (minuto e dia do funcionario, minuto e dia da operadora
    /// inteira). A busca recusada nao gasta nenhuma janela (TentarBuscaClientes confere antes de consumir); a ordem vale quando mais
    /// de uma janela esta esgotada; cada recusa registra o nome do seu teto; o pedido 400 consome a cota; e a conferencia nao gasta
    /// a janela dos outros tetos. O filtro real roda em todos os casos, e a trava aguenta chamadas em paralelo.
    /// </summary>
    public class TetoPlataformaBuscaClientesFilterTests
    {
        private const int IdEmpresaDeTeste = 5;
        private const int IdEmpresaOutra = 9;
        private const int IdFuncionarioDeTeste = 7;
        private const int IdFuncionarioOutro = 8;
        private const int LimiteGrandeDeTeste = 1000;
        private const int LimiteBuscaFuncionarioMinutoDeTeste = 2;
        private const int RecusasDaSegundaASexta = 5;
        private const int LinhasAposAOutraEmpresa = 6;
        private const int TotalChamadasConcorrentes = 50;
        private const int LimiteMinutoFuncionarioConcorrente = 10;
        private const int ChamadasRecusadasConcorrentes = TotalChamadasConcorrentes - LimiteMinutoFuncionarioConcorrente;

        private static TetoPlataformaPorOperador CriarTetoComLimites(int buscaMinuto, int buscaDia, int empresaMinuto, int empresaDia)
        {
            return new TetoPlataformaPorOperador(
                LimiteGrandeDeTeste,
                buscaMinuto,
                buscaDia,
                empresaMinuto,
                empresaDia,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste,
                LimiteGrandeDeTeste);
        }

        private static TetoPlataformaBuscaClientesFilter CriarFiltro(TetoPlataformaPorOperador teto, int idEmpresa, int idFuncionario, FakeLogService log)
        {
            return new TetoPlataformaBuscaClientesFilter(teto, new ContextoDeTesteBuscaClientes(idEmpresa, idFuncionario), log);
        }

        /// <summary>Roda o filtro com uma acao que devolve 400 (o model binding recusa depois do filtro, por isso a cota ja foi consumida).</summary>
        private static Task ExecutarComPedidoInvalido(TetoPlataformaBuscaClientesFilter filtro)
        {
            DefaultHttpContext httpContext = new DefaultHttpContext();
            ActionContext acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
            List<IFilterMetadata> filtros = new List<IFilterMetadata>();
            ResourceExecutingContext contexto = new ResourceExecutingContext(acao, filtros, new List<IValueProviderFactory>());
            ResourceExecutionDelegate proximo = () => Task.FromResult(new ResourceExecutedContext(acao, filtros) { Result = new BadRequestResult() });

            return filtro.OnResourceExecutionAsync(contexto, proximo);
        }

        /// <summary>Roda o filtro com uma acao que anota cada execucao em execucoes (a acao so roda quando o filtro deixa passar).</summary>
        private static Task ExecutarContandoAcao(TetoPlataformaBuscaClientesFilter filtro, List<bool> execucoes)
        {
            DefaultHttpContext httpContext = new DefaultHttpContext();
            ActionContext acao = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
            List<IFilterMetadata> filtros = new List<IFilterMetadata>();
            ResourceExecutingContext contexto = new ResourceExecutingContext(acao, filtros, new List<IValueProviderFactory>());
            ResourceExecutionDelegate proximo = () =>
            {
                execucoes.Add(true);

                return Task.FromResult(new ResourceExecutedContext(acao, filtros));
            };

            return filtro.OnResourceExecutionAsync(contexto, proximo);
        }

        /// <summary>Recusa nao gasta nenhuma janela: da 2a a 6a a operadora minuto recusa (5 linhas); em outra empresa o dia do funcionario ainda tem uma passagem.</summary>
        [Fact]
        public async Task RecusaNaoGastaNada_DaSegundaSextaRecusaPelaOperadoraMinuto_E_OProprioDiaFicaLivre()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: 10, buscaDia: 2, empresaMinuto: 1, empresaDia: 10);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroDaEmpresa = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtroDaEmpresa);

            for (int chamada = 2; chamada <= RecusasDaSegundaASexta + 1; chamada++)
            {
                await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroDaEmpresa));
            }

            List<string> registrosDaEmpresa = log.Snapshot();
            Assert.Equal(RecusasDaSegundaASexta, registrosDaEmpresa.Count);
            Assert.All(registrosDaEmpresa, linha => Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha));

            TetoPlataformaBuscaClientesFilter filtroDeOutraEmpresa = CriarFiltro(teto, IdEmpresaOutra, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtroDeOutraEmpresa);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroDeOutraEmpresa));

            List<string> registrosFinais = log.Snapshot();
            Assert.Equal(LinhasAposAOutraEmpresa, registrosFinais.Count);
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesDia, registrosFinais[registrosFinais.Count - 1]);
        }

        /// <summary>Conferir nao consome: as recusas pela operadora nao gastam o minuto nem o dia do funcionario, que seguem com uma passagem.</summary>
        [Fact]
        public async Task Conferir_NaoConsome_AsJanelasQueAindaTinhamPermissao()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: 2, buscaDia: 2, empresaMinuto: 1, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroDaEmpresa = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtroDaEmpresa);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroDaEmpresa));
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroDaEmpresa));

            List<string> registrosDaEmpresa = log.Snapshot();
            Assert.Equal(2, registrosDaEmpresa.Count);
            Assert.All(registrosDaEmpresa, linha => Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha));

            TetoPlataformaBuscaClientesFilter filtroDeOutraEmpresa = CriarFiltro(teto, IdEmpresaOutra, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtroDeOutraEmpresa);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroDeOutraEmpresa));

            List<string> registrosFinais = log.Snapshot();
            Assert.Equal(3, registrosFinais.Count);
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto, registrosFinais[registrosFinais.Count - 1]);
        }

        /// <summary>Com mais de uma janela esgotada, vale a primeira na ordem (funcionario minuto, funcionario dia, operadora minuto, operadora dia).</summary>
        [Fact]
        public async Task OrdemDasJanelas_QuandoVariasEstaoEsgotadas_ValeAPrimeiraDaOrdem()
        {
            using TetoPlataformaPorOperador tudoEsgotado = CriarTetoComLimites(buscaMinuto: 1, buscaDia: 1, empresaMinuto: 1, empresaDia: 1);
            FakeLogService logTudoEsgotado = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroTudoEsgotado = CriarFiltro(tudoEsgotado, IdEmpresaDeTeste, IdFuncionarioDeTeste, logTudoEsgotado);

            await ExecutarComPedidoInvalido(filtroTudoEsgotado);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroTudoEsgotado));
            string linhaTudoEsgotado = Assert.Single(logTudoEsgotado.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto, linhaTudoEsgotado);

            using TetoPlataformaPorOperador minutoEDiaDaOperadora = CriarTetoComLimites(buscaMinuto: 1, buscaDia: LimiteGrandeDeTeste, empresaMinuto: LimiteGrandeDeTeste, empresaDia: 1);
            FakeLogService logMinutoEDiaDaOperadora = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroMinutoEDiaDaOperadora = CriarFiltro(minutoEDiaDaOperadora, IdEmpresaDeTeste, IdFuncionarioDeTeste, logMinutoEDiaDaOperadora);

            await ExecutarComPedidoInvalido(filtroMinutoEDiaDaOperadora);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroMinutoEDiaDaOperadora));
            string linhaMinutoEDia = Assert.Single(logMinutoEDiaDaOperadora.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto, linhaMinutoEDia);

            using TetoPlataformaPorOperador operadoraMinutoEDia = CriarTetoComLimites(buscaMinuto: LimiteGrandeDeTeste, buscaDia: LimiteGrandeDeTeste, empresaMinuto: 1, empresaDia: 1);
            FakeLogService logOperadoraMinutoEDia = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroOperadoraPrimeiro = CriarFiltro(operadoraMinutoEDia, IdEmpresaDeTeste, IdFuncionarioDeTeste, logOperadoraMinutoEDia);
            TetoPlataformaBuscaClientesFilter filtroOperadoraSegundo = CriarFiltro(operadoraMinutoEDia, IdEmpresaDeTeste, IdFuncionarioOutro, logOperadoraMinutoEDia);

            await ExecutarComPedidoInvalido(filtroOperadoraPrimeiro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroOperadoraSegundo));
            string linhaOperadoraMinutoEDia = Assert.Single(logOperadoraMinutoEDia.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linhaOperadoraMinutoEDia);
        }

        /// <summary>B4: sem o minuto do funcionario (e com as outras tres janelas esgotadas), o primeiro teto que recusa e o dia do funcionario.</summary>
        [Fact]
        public async Task OrdemB4_SemOMinutoDoFuncionario_SaiODiaDoFuncionario()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteGrandeDeTeste, buscaDia: 1, empresaMinuto: 1, empresaDia: 1);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesDia, linha);
        }

        /// <summary>Dois funcionarios da mesma empresa: cada um tem a sua janela de minuto e os dois somam na janela da operadora.</summary>
        [Fact]
        public async Task DoisFuncionariosDaMesmaEmpresa_CadaUmComSuaJanelaESomamNaOperadora()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteBuscaFuncionarioMinutoDeTeste, buscaDia: LimiteGrandeDeTeste, empresaMinuto: 3, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtroPrimeiro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);
            TetoPlataformaBuscaClientesFilter filtroSegundo = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioOutro, log);

            await ExecutarComPedidoInvalido(filtroPrimeiro);
            await ExecutarComPedidoInvalido(filtroPrimeiro);
            await ExecutarComPedidoInvalido(filtroSegundo);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtroSegundo));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha);
        }

        [Fact]
        public async Task RecusaDoMinutoDoFuncionario_RegistraONomeDoTeto()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: 1, buscaDia: LimiteGrandeDeTeste, empresaMinuto: LimiteGrandeDeTeste, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesMinuto, linha);
            Assert.DoesNotContain(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha);
        }

        [Fact]
        public async Task RecusaDoDiaDoFuncionario_RegistraONomeDoTeto()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteGrandeDeTeste, buscaDia: 2, empresaMinuto: LimiteGrandeDeTeste, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesDia, linha);
        }

        [Fact]
        public async Task RecusaDoMinutoDaOperadora_RegistraONomeDoTeto()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteGrandeDeTeste, buscaDia: LimiteGrandeDeTeste, empresaMinuto: 1, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, linha);
        }

        [Fact]
        public async Task RecusaDoDiaDaOperadora_RegistraONomeDoTeto()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteGrandeDeTeste, buscaDia: LimiteGrandeDeTeste, empresaMinuto: LimiteGrandeDeTeste, empresaDia: 1);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Contains(ConstantsValues.NomeTetoBuscaClientesEmpresaDia, linha);
        }

        /// <summary>
        /// Pedido 400 consome a cota: com o minuto do funcionario em 2, dois pedidos com 400 passam sem registrar nada (nao sao recusa)
        /// e a terceira recusa registra uma linha so, com o operador e o teto do minuto do funcionario.
        /// </summary>
        [Fact]
        public async Task PedidoComErro400_ConsomeACota()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteBuscaFuncionarioMinutoDeTeste, buscaDia: LimiteGrandeDeTeste, empresaMinuto: LimiteGrandeDeTeste, empresaDia: LimiteGrandeDeTeste);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);

            await ExecutarComPedidoInvalido(filtro);
            await ExecutarComPedidoInvalido(filtro);
            await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarComPedidoInvalido(filtro));

            string linha = Assert.Single(log.Snapshot());
            Assert.Equal(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, IdFuncionarioDeTeste, ConstantsValues.NomeTetoBuscaClientesMinuto), linha);
        }

        /// <summary>
        /// Trava da busca: 50 chamadas em paralelo contra um limite de 10 no minuto do funcionario. Exatamente 10 passam (nulo) e as
        /// outras 40 recusam pelo minuto do funcionario. Nao espera sinal nem usa sleep: so Parallel.For, que termina sozinho.
        /// </summary>
        [Fact]
        public void BuscaConcorrente_MinutoDoFuncionarioEmDezCedeDezNulosERecusaOsDemais()
        {
            using TetoPlataformaPorOperador teto = CriarTetoComLimites(buscaMinuto: LimiteMinutoFuncionarioConcorrente, buscaDia: LimiteGrandeDeTeste, empresaMinuto: LimiteGrandeDeTeste, empresaDia: LimiteGrandeDeTeste);
            string chaveFuncionario = ConstantsValues.PrefixoChaveOperadorPessoas + IdFuncionarioDeTeste.ToString();
            string chaveEmpresa = ConstantsValues.PrefixoChaveEmpresaOperadora + IdEmpresaDeTeste.ToString();
            string?[] resultados = new string?[TotalChamadasConcorrentes];

            Parallel.For(0, TotalChamadasConcorrentes, (int indice) =>
            {
                resultados[indice] = teto.TentarBuscaClientes(chaveFuncionario, chaveEmpresa);
            });

            int passaram = resultados.Count((string? resultado) => resultado == null);
            int recusadasPeloMinuto = resultados.Count((string? resultado) => resultado == ConstantsValues.NomeTetoBuscaClientesMinuto);

            Assert.Equal(LimiteMinutoFuncionarioConcorrente, passaram);
            Assert.Equal(ChamadasRecusadasConcorrentes, recusadasPeloMinuto);
        }

        /// <summary>
        /// Para cada um dos quatro tetos (limite 1 so nele): a 1a passa e roda a acao; a 2a recusa sem rodar a acao, com a mensagem
        /// padrao, e o log tem so o operador e o nome do teto, sem erro gravado.
        /// </summary>
        [Theory]
        [InlineData(0)]
        [InlineData(1)]
        [InlineData(2)]
        [InlineData(3)]
        public async Task RecusaDeCadaTeto_NaoExecutaAAcao_SaiComAMensagemPadrao_E_RegistraSoOOperadorEONomeDoTeto(int indiceDoTeto)
        {
            string[] nomesDosTetos = { ConstantsValues.NomeTetoBuscaClientesMinuto, ConstantsValues.NomeTetoBuscaClientesDia, ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto, ConstantsValues.NomeTetoBuscaClientesEmpresaDia };
            int[] limites = { LimiteGrandeDeTeste, LimiteGrandeDeTeste, LimiteGrandeDeTeste, LimiteGrandeDeTeste };
            limites[indiceDoTeto] = 1;

            using TetoPlataformaPorOperador teto = CriarTetoComLimites(limites[0], limites[1], limites[2], limites[3]);
            FakeLogService log = new FakeLogService();
            TetoPlataformaBuscaClientesFilter filtro = CriarFiltro(teto, IdEmpresaDeTeste, IdFuncionarioDeTeste, log);
            List<bool> execucoes = new List<bool>();

            await ExecutarContandoAcao(filtro, execucoes);
            Assert.Single(execucoes);

            LimiteExcedidoException excecao = await Assert.ThrowsAsync<LimiteExcedidoException>(() => ExecutarContandoAcao(filtro, execucoes));
            Assert.Equal(ConstantsMessage.ErroLimiteRequisicoes, excecao.Message);
            Assert.Single(execucoes);

            string linha = Assert.Single(log.Snapshot());
            Assert.Equal(string.Format(ConstantsMessage.LogPlataformaTetoAtingido, IdFuncionarioDeTeste, nomesDosTetos[indiceDoTeto]), linha);
            Assert.Empty(log.Erros);
        }

        /// <summary>Contexto de teste com a empresa e o funcionario informados (sem regra do contexto real).</summary>
        private sealed class ContextoDeTesteBuscaClientes : IContextoEmpresa
        {
            public ContextoDeTesteBuscaClientes(int idEmpresa, int idFuncionario)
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
