using AutoMapper;
using FluentValidation;
using System.Linq;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Servico da area da plataforma de locadoras com repositorio em memoria, log em memoria e sessao de teste. Cobre 404 (inexistente,
    /// desativada e operadora), 409 da operadora lida do campo, mesmo estado com invalidacao, invalidacao de cada id, ordem dos ids
    /// antes da gravacao e o registro sem dado pessoal.
    /// </summary>
    public class PlataformaLocadoraServiceTests
    {
        private const int IdLocadora = 2;
        private const int IdOperadora = 1;
        private const string NomeLocadora = "Locadora Beta";
        private const string EmailLocadora = "contato@beta.example";
        private const string CnpjLocadora = "12345678000199";

        private static Empresa CriarEmpresa(int idEmpresa, bool ativo, bool operadora = false)
        {
            return new Empresa
            {
                IdEmpresa = idEmpresa,
                NomeFantasia = idEmpresa == IdLocadora ? NomeLocadora : "Locadora " + idEmpresa,
                RazaoSocial = "Razao " + idEmpresa,
                Cnpj = idEmpresa == IdLocadora ? CnpjLocadora : "98765432000100",
                Email = EmailLocadora,
                Cidade = "Campinas",
                Uf = "SP",
                Ativo = ativo,
                Operadora = operadora,
                CreatedAt = new DateTime(2026, 11, 1, 10, 0, 0)
            };
        }

        private static PlataformaLocadoraService CriarServico(FakePlataformaLocadoraRepository repositorio, FakeLogService log, FakeSessaoService sessao)
        {
            IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaLocadoraProfile>(), NullLoggerFactory.Instance).CreateMapper();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdOperadora, CargoFuncionario.ADMINISTRADOR, true);

            return new PlataformaLocadoraService(repositorio, mapper, log, contexto, sessao);
        }

        private static FakePlataformaLocadoraRepository CriarRepositorioComLocadora(bool ativa, bool operadora = false)
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            repositorio.Empresas.Add(CriarEmpresa(IdLocadora, ativa, operadora));
            repositorio.IdsFuncionarios[IdLocadora] = new List<int> { 11, 12 };

            return repositorio;
        }

        [Fact]
        public async Task Detalhe_Inexistente_Responde404ComAMensagemDaLocadora()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterDetalheAsync(99));

            Assert.Equal(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task Detalhe_Operadora_Responde404IgualAoInexistente()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true, operadora: true);
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterDetalheAsync(IdLocadora));

            Assert.Equal(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task Detalhe_ComExclusaoLogica_Responde404()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            repositorio.Empresas[0].DisabledAt = new DateTime(2026, 11, 2);
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            await Assert.ThrowsAsync<NotFoundException>(() => servico.ObterDetalheAsync(IdLocadora));
        }

        [Fact]
        public async Task Detalhe_DevolveOsNumerosDaLocadora()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            repositorio.Veiculos[IdLocadora] = 3;
            repositorio.FuncionariosAtivos[IdLocadora] = 2;
            repositorio.FuncionariosInativos[IdLocadora] = 1;
            repositorio.Vinculos[IdLocadora] = 4;
            repositorio.Locacoes[IdLocadora] = 5;
            repositorio.Reservas[IdLocadora] = 6;
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnPlataformaLocadoraDetalheVO detalhe = await servico.ObterDetalheAsync(IdLocadora);

            Assert.Equal(3, detalhe.TotalVeiculos);
            Assert.Equal(2, detalhe.TotalFuncionariosAtivos);
            Assert.Equal(1, detalhe.TotalFuncionariosInativos);
            Assert.Equal(4, detalhe.TotalClientesAprovados);
            Assert.Equal(5, detalhe.TotalLocacoesAbertas);
            Assert.Equal(6, detalhe.TotalReservasAbertas);
        }

        [Fact]
        public async Task Lista_NaoTrazaOperadora()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            repositorio.Empresas.Add(CriarEmpresa(IdOperadora, true, operadora: true));
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            PaginaVO<ReturnPlataformaLocadoraVO> pagina = await servico.ListarAsync(new FiltroPlataformaLocadoraVO());

            Assert.Equal(1, pagina.Total);
            Assert.DoesNotContain(pagina.Itens, item => item.IdEmpresa == IdOperadora);
        }

        [Fact]
        public async Task Lista_SituacaoDesativadas_SoAsComAtivoFalso()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            repositorio.Empresas.Add(CriarEmpresa(3, false));
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            PaginaVO<ReturnPlataformaLocadoraVO> pagina = await servico.ListarAsync(new FiltroPlataformaLocadoraVO { Situacao = SituacaoLocadoraFiltro.DESATIVADAS });

            Assert.Equal(1, pagina.Total);
            Assert.Equal(3, pagina.Itens[0].IdEmpresa);
            Assert.False(pagina.Itens[0].Ativo);
        }

        [Fact]
        public async Task Lista_BuscaSoDigitos_CasaOCnpj()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            PaginaVO<ReturnPlataformaLocadoraVO> pagina = await servico.ListarAsync(new FiltroPlataformaLocadoraVO { Busca = "12.345.678" });

            Assert.Equal(1, pagina.Total);
            Assert.Equal(IdLocadora, pagina.Itens[0].IdEmpresa);
        }

        [Fact]
        public async Task Lista_ContagensDeVeiculosEFuncionariosAtivos()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            repositorio.Veiculos[IdLocadora] = 7;
            repositorio.FuncionariosAtivos[IdLocadora] = 3;
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            PaginaVO<ReturnPlataformaLocadoraVO> pagina = await servico.ListarAsync(new FiltroPlataformaLocadoraVO());

            Assert.Equal(7, pagina.Itens[0].TotalVeiculos);
            Assert.Equal(3, pagina.Itens[0].TotalFuncionariosAtivos);
        }

        [Fact]
        public async Task Situacao_Inexistente_Responde404()
        {
            FakePlataformaLocadoraRepository repositorio = new FakePlataformaLocadoraRepository();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoAsync(99, new SituacaoLocadoraVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroClienteLocadoraEmpresaNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task Situacao_Operadora_Responde409LendoOCampoDoBancoEAntesNaoGrava()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true, operadora: true);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroPlataformaOperadoraNaoDesativa, excecao.Message);
            Assert.DoesNotContain(repositorio.Sequencia, passo => passo.StartsWith("gravar:", StringComparison.Ordinal));
            Assert.Equal(0, sessao.Invalidacoes);
        }

        [Fact]
        public async Task Situacao_OperadoraReativar_TambemResponde409()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true, operadora: true);
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = true }));
        }

        /// <summary>Ativo nulo chega ao servico como ValidationException (400), sem gravar e sem invalidar a sessao.</summary>
        [Fact]
        public async Task Situacao_AtivoNulo_ChegaComoValidationException()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true, operadora: false);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = null }));

            Assert.Equal(ConstantsValues.NomeCampoSituacaoAtivo, excecao.Errors.Single().PropertyName);
            Assert.DoesNotContain(repositorio.Sequencia, passo => passo.StartsWith("gravar:", StringComparison.Ordinal));
            Assert.Equal(0, sessao.Invalidacoes);
        }

        [Fact]
        public async Task Situacao_MesmoEstado_Responde204SemGravarMasInvalidaAsSessoes()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = true });

            Assert.DoesNotContain(repositorio.Sequencia, passo => passo.StartsWith("gravar:", StringComparison.Ordinal));
            Assert.Equal(new List<int> { 11, 12 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task Desativar_LeOsIdsAntesDeGravarEInvalidaCadaUm()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = false });

            Assert.False(repositorio.Empresas[0].Ativo);
            Assert.Equal(new List<string> { "ids:" + IdLocadora, "gravar:" + IdLocadora }, repositorio.Sequencia);
            Assert.Equal(new List<int> { 11, 12 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task Reativar_GravaEInvalidaCadaIdDaEquipe()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(false);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaLocadoraService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = true });

            Assert.True(repositorio.Empresas[0].Ativo);
            Assert.Equal(new List<int> { 11, 12 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task Registro_NaoTrazBuscaNomeCnpjNemEmail()
        {
            FakePlataformaLocadoraRepository repositorio = CriarRepositorioComLocadora(true);
            FakeLogService log = new FakeLogService();
            PlataformaLocadoraService servico = CriarServico(repositorio, log, new FakeSessaoService());

            await servico.ListarAsync(new FiltroPlataformaLocadoraVO { Busca = "Beta" });
            await servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = false });

            string registros = string.Join("\n", log.Snapshot());
            Assert.Contains("Plataforma locadoras DESATIVAR: operador", registros);
            Assert.DoesNotContain("DESATIVAR_SEM_EFEITO", registros);
            Assert.DoesNotContain(NomeLocadora, registros);
            Assert.DoesNotContain(CnpjLocadora, registros);
            Assert.DoesNotContain(EmailLocadora, registros);
            Assert.DoesNotContain("Beta", registros);
        }

        /// <summary>Desativar locadora inexistente (404) deixa registro de recusa com o motivo, sem nome, CNPJ nem e-mail.</summary>
        [Fact]
        public async Task Recusa404_RegistraDesativarRecusadaComMotivo_SemDadoPessoal()
        {
            FakeLogService log = new FakeLogService();
            PlataformaLocadoraService servico = CriarServico(CriarRepositorioComLocadora(true), log, new FakeSessaoService());

            await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoAsync(99, new SituacaoLocadoraVO { Ativo = false }));

            string registros = string.Join("\n", log.Snapshot());
            Assert.Contains("Plataforma locadoras DESATIVAR RECUSADA", registros);
            Assert.Contains("motivo NAO_ENCONTRADO", registros);
            Assert.DoesNotContain(NomeLocadora, registros);
            Assert.DoesNotContain(CnpjLocadora, registros);
            Assert.DoesNotContain(EmailLocadora, registros);
        }

        /// <summary>409 da operadora, desativando e reativando, deixa registro de recusa com o motivo OPERADORA e sem dado pessoal.</summary>
        [Fact]
        public async Task Recusa409DaOperadora_RegistraRecusaComMotivoOperadora_NosDoisSentidos()
        {
            FakeLogService log = new FakeLogService();
            PlataformaLocadoraService servico = CriarServico(CriarRepositorioComLocadora(true, operadora: true), log, new FakeSessaoService());

            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = false }));
            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(IdLocadora, new SituacaoLocadoraVO { Ativo = true }));

            string registros = string.Join("\n", log.Snapshot());
            Assert.Contains("Plataforma locadoras DESATIVAR RECUSADA", registros);
            Assert.Contains("Plataforma locadoras REATIVAR RECUSADA", registros);
            Assert.Equal(2, registros.Split("motivo OPERADORA").Length - 1);
            Assert.DoesNotContain(NomeLocadora, registros);
            Assert.DoesNotContain(CnpjLocadora, registros);
            Assert.DoesNotContain(EmailLocadora, registros);
        }
    }
}
