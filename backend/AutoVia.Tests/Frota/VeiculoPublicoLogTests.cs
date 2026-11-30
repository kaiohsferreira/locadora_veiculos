using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.IO;
using System.Threading;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Guarda de codigo-fonte do log (D-9) nos dois arquivos de repositorio das leituras publicas de veiculo: todo
    /// catch (Exception ex) grava log com a constante do metodo e relanca; nenhum catch de regra (BusinessException ou
    /// NotFoundException) entra no repositorio. Nao abre conexao com banco.
    /// </summary>
    public class VeiculoPublicoLogTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string ArquivoDisponibilidade = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Disponibilidade.cs";
        private const string ArquivoCatalogo = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Catalogo.cs";
        private const string CatchGenerico = "catch (Exception ex)";
        private const string CatchDeRegraNegocio = "catch (BusinessException";
        private const string CatchDeNaoEncontrado = "catch (NotFoundException";
        private const string LogDaBusca = "_logService.Write(ex, ConstantsMessage.ErroConsultarDisponibilidade";
        private const string LogDoCatalogo = "_logService.Write(ex, ConstantsMessage.ErroListarCatalogo";
        private const string Relancamento = "throw;";
        private const int MetodosComCatchNaBusca = 6;
        private const int MetodosComCatchNoCatalogo = 4;
        private const string ArquivoRepositorioLocacao = "AutoVia.Infrastructure/Repositories/VeiculoRepository.Locacao.cs";
        private const string CatchCancelamento = "catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)";
        private const int CancelamentosNoRepositorioDaLocacao = 1;

        private static string RaizDoBackend()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null && !File.Exists(Path.Combine(pasta.FullName, NomeSolucao)))
            {
                pasta = pasta.Parent;
            }

            Assert.NotNull(pasta);

            return pasta!.FullName;
        }

        private static string LerArquivo(string caminhoRelativo)
        {
            return File.ReadAllText(Path.Combine(RaizDoBackend(), caminhoRelativo));
        }

        private static int Ocorrencias(string texto, string trecho)
        {
            return texto.Split(trecho).Length - 1;
        }

        [Fact]
        public void RepositorioDaBusca_TodoCatchGravaLogComAConstanteERelanca()
        {
            string codigo = LerArquivo(ArquivoDisponibilidade);

            Assert.Equal(MetodosComCatchNaBusca, Ocorrencias(codigo, CatchGenerico));
            Assert.Equal(MetodosComCatchNaBusca, Ocorrencias(codigo, LogDaBusca));
            Assert.Equal(MetodosComCatchNaBusca, Ocorrencias(codigo, Relancamento));
            Assert.Equal(0, Ocorrencias(codigo, CatchDeRegraNegocio));
            Assert.Equal(0, Ocorrencias(codigo, CatchDeNaoEncontrado));
        }

        [Fact]
        public void RepositorioDoCatalogo_TodoCatchGravaLogComAConstanteERelanca()
        {
            string codigo = LerArquivo(ArquivoCatalogo);

            Assert.Equal(MetodosComCatchNoCatalogo, Ocorrencias(codigo, CatchGenerico));
            Assert.Equal(MetodosComCatchNoCatalogo, Ocorrencias(codigo, LogDoCatalogo));
            Assert.Equal(MetodosComCatchNoCatalogo, Ocorrencias(codigo, Relancamento));
            Assert.Equal(0, Ocorrencias(codigo, CatchDeRegraNegocio));
            Assert.Equal(0, Ocorrencias(codigo, CatchDeNaoEncontrado));
        }

        [Fact]
        public void RepositorioDaLocacao_CancelamentoTratadoAntesDoCatchGenericoSemLog()
        {
            string codigo = LerArquivo(ArquivoRepositorioLocacao);
            int posicaoCancelamento = codigo.IndexOf(CatchCancelamento, StringComparison.Ordinal);
            int posicaoGenerico = codigo.IndexOf(CatchGenerico, StringComparison.Ordinal);

            Assert.Equal(CancelamentosNoRepositorioDaLocacao, Ocorrencias(codigo, CatchCancelamento));
            Assert.True(posicaoCancelamento >= 0 && posicaoCancelamento < posicaoGenerico);
        }
    }

    /// <summary>
    /// Consulta cancelada da ficha de locacao nao grava erro (B2 e B3): o cancelamento sobe sem log na controller e no
    /// servico, e a falha de verdade continua gravando. O cancelamento e a falha vem da galeria, pelo
    /// FakeArmazenamentoGateway; o que foi gravado e conferido no FakeLogService. Nao abre conexao com banco.
    /// </summary>
    public class VeiculoLocacaoCancelamentoLogTests
    {
        private const int IdVeiculoDaFicha = 7;
        private const string ChaveDaFoto = "foto-da-ficha";

        [Fact]
        public async Task ConsultaCancelada_NaoGravaLogNoServico()
        {
            FakeLogService log = new FakeLogService();
            FakeArmazenamentoGateway gateway = new FakeArmazenamentoGateway { LancarCancelamentoAssinatura = true };
            VeiculoService servico = CriarServico(gateway, log);
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();

            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => servico.GetParaLocacaoAsync(IdVeiculoDaFicha, new FiltroVeiculoLocacaoVO(), cancelamento.Token));

            Assert.Empty(log.Entries);
        }

        [Fact]
        public async Task ConsultaCancelada_NaoGravaLogNaController()
        {
            FakeLogService log = new FakeLogService();
            FakeArmazenamentoGateway gateway = new FakeArmazenamentoGateway { LancarCancelamentoAssinatura = true };
            VeiculoController controller = new VeiculoController(CriarServico(gateway, log), log);
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();

            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => controller.GetParaLocacao(IdVeiculoDaFicha, new FiltroVeiculoLocacaoVO(), cancelamento.Token));

            Assert.Empty(log.Entries);
        }

        [Fact]
        public async Task FalhaDeVerdade_GravaLogNoServico()
        {
            FakeLogService log = new FakeLogService();
            FakeArmazenamentoGateway gateway = new FakeArmazenamentoGateway { LancarExcecaoGenericaAssinatura = true };
            VeiculoService servico = CriarServico(gateway, log);

            await Assert.ThrowsAsync<InvalidOperationException>(() => servico.GetParaLocacaoAsync(IdVeiculoDaFicha, new FiltroVeiculoLocacaoVO(), CancellationToken.None));

            int registros = log.Entries.Count(entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarVeiculoLocacao, StringComparison.Ordinal));
            Assert.Equal(1, registros);
        }

        [Fact]
        public async Task FalhaDeVerdade_GravaLogNaController()
        {
            FakeLogService log = new FakeLogService();
            FakeArmazenamentoGateway gateway = new FakeArmazenamentoGateway { LancarExcecaoGenericaAssinatura = true };
            VeiculoController controller = new VeiculoController(CriarServico(gateway, log), log);

            await Assert.ThrowsAsync<InvalidOperationException>(() => controller.GetParaLocacao(IdVeiculoDaFicha, new FiltroVeiculoLocacaoVO(), CancellationToken.None));

            // O servico grava antes (1 entrada) e a controller grava por ultimo (2 entradas). Sem o catch da controller, sobra 1.
            int registros = log.Entries.Count(entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarVeiculoLocacao, StringComparison.Ordinal));
            Assert.Equal(2, registros);
        }

        private static VeiculoService CriarServico(FakeArmazenamentoGateway gateway, FakeLogService log)
        {
            FakeVeiculoRepository repositorio = new FakeVeiculoRepository();
            repositorio.Adicionar(CriarVeiculoComFoto());
            IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<VeiculoLocacaoProfile>(), NullLoggerFactory.Instance).CreateMapper();

            return new VeiculoService(repositorio, new FakeCategoriaRepository(), mapper, log, ContextoEmpresaDeTeste.Criar(), new FotoCapaVeiculoService(gateway, log));
        }

        private static Veiculo CriarVeiculoComFoto()
        {
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = "SUV", ValorDiariaBase = 200m };
            Empresa empresa = new Empresa { IdEmpresa = 1, NomeFantasia = "Locadora Teste", Cidade = "Curitiba", Uf = "PR", Ativo = true };
            Veiculo veiculo = new Veiculo
            {
                IdVeiculo = IdVeiculoDaFicha,
                IdCategoria = categoria.IdCategoria,
                Categoria = categoria,
                IdEmpresa = empresa.IdEmpresa,
                Empresa = empresa,
                Placa = "ABC1D23",
                Chassi = "9BWZZZ377VT004251",
                Renavam = "12345678901",
                Marca = "Fiat",
                Modelo = "Toro",
                AnoFabricacao = 2025,
                AnoModelo = 2026,
                ValorDiaria = 150m,
                Status = StatusVeiculo.DISPONIVEL
            };
            veiculo.Fotos.Add(new VeiculoFoto { IdVeiculo = IdVeiculoDaFicha, IdVeiculoFoto = 1, Ordem = 1, ChaveObjeto = ChaveDaFoto });

            return veiculo;
        }
    }
}
