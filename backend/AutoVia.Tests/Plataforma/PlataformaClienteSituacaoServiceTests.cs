using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using FluentValidation;
using System.Linq;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Bloquear e desbloquear cliente pela plataforma: 404 para inexistente ou desativado, gravacao so quando o estado difere,
    /// desativacao dos links de recuperacao pendentes sempre (tambem no mesmo estado), Invalidar da sessao sempre, DisabledAt
    /// intocado, defesa do campo ativo nulo (400 de servico) e registro informativo sem nome, CPF nem e-mail.
    /// </summary>
    public class PlataformaClienteSituacaoServiceTests
    {
        private const int IdOperador = 1;
        private const int IdCliente = 7;
        private const string NomeCliente = "Ana Souza Lima";
        private const string EmailCliente = "ana.lima@cliente.example";
        private const string CpfCliente = "12345678909";

        private static PlataformaClienteSituacaoService CriarServico(FakeClienteRepository repositorio, FakeSessaoService sessao, FakeLogService log)
        {
            return CriarServico(repositorio, new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository()), sessao, log);
        }

        private static PlataformaClienteSituacaoService CriarServico(
            FakeClienteRepository repositorio,
            FakeRedefinicaoSenhaRepository redefinicoes,
            FakeSessaoService sessao,
            FakeLogService log)
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdOperador, CargoFuncionario.ADMINISTRADOR, true);

            return new PlataformaClienteSituacaoService(repositorio, redefinicoes, sessao, contexto, log);
        }

        private static FakeClienteRepository CriarRepositorio(bool ativo, DateTime? desativadoEm = null)
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente cliente = new Cliente
            {
                IdCliente = IdCliente,
                Nome = NomeCliente,
                Cpf = CpfCliente,
                Email = EmailCliente,
                StatusCadastro = StatusCadastroCliente.APROVADO,
                Ativo = ativo,
                DisabledAt = desativadoEm
            };
            repositorio.Adicionar(cliente);

            return repositorio;
        }

        [Fact]
        public async Task Bloquear_ClienteAtivo_GravaInvalidaERegistraSemDadoPessoal()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true);
            FakeSessaoService sessao = new FakeSessaoService();
            FakeLogService log = new FakeLogService();
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository());
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, sessao, log);

            await servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = false });

            Assert.Equal(1, repositorio.GravacoesDeSituacao);
            Assert.False(repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).Ativo);
            Assert.Equal(1, repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).VersaoSessao);
            Assert.Equal(1, redefinicoes.DesativacoesDoCliente);
            Assert.Contains(IdCliente, sessao.IdsInvalidados);
            Assert.Contains(log.Snapshot(), registro => registro.Contains("BLOQUEAR_CLIENTE"));
            Assert.DoesNotContain(log.Snapshot(), registro => registro.Contains(NomeCliente) || registro.Contains(CpfCliente) || registro.Contains(EmailCliente));
        }

        [Fact]
        public async Task Desbloquear_ClienteBloqueado_GravaDesativaLinksInvalidaERegistra()
        {
            FakeClienteRepository repositorio = CriarRepositorio(false);
            FakeSessaoService sessao = new FakeSessaoService();
            FakeLogService log = new FakeLogService();
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository());
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, sessao, log);

            await servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = true });

            Assert.Equal(1, repositorio.GravacoesDeSituacao);
            Assert.True(repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).Ativo);
            Assert.Equal(1, repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).VersaoSessao);
            Assert.Equal(1, redefinicoes.DesativacoesDoCliente);
            Assert.Contains(IdCliente, sessao.IdsInvalidados);
            Assert.Contains(log.Snapshot(), registro => registro.Contains("DESBLOQUEAR_CLIENTE"));
        }

        [Fact]
        public async Task MesmoEstado_NaoGrava_MasDesativaLinksInvalidaERegistraSemEfeito()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true);
            FakeSessaoService sessao = new FakeSessaoService();
            FakeLogService log = new FakeLogService();
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository());
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, sessao, log);

            await servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = true });

            Assert.Equal(0, repositorio.GravacoesDeSituacao);
            Assert.Equal(1, redefinicoes.DesativacoesDoCliente);
            Assert.Contains(IdCliente, sessao.IdsInvalidados);
            Assert.Contains(log.Snapshot(), registro => registro.Contains("DESBLOQUEAR_CLIENTE_SEM_EFEITO"));
            Assert.Equal(0, repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).VersaoSessao);
        }

        [Fact]
        public async Task MesmoEstadoDeBloqueio_TambemDesativaOsLinksPendentes()
        {
            FakeClienteRepository repositorio = CriarRepositorio(false);
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository());
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, new FakeSessaoService(), new FakeLogService());

            await servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = false });

            Assert.Equal(0, repositorio.GravacoesDeSituacao);
            Assert.Equal(1, redefinicoes.DesativacoesDoCliente);
        }

        [Fact]
        public async Task ClienteInexistente_Responde404SemGravarNemInvalidar()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true);
            FakeSessaoService sessao = new FakeSessaoService();
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository());
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, sessao, new FakeLogService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(
                () => servico.AlterarSituacaoClienteAsync(999, new SituacaoClienteVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroClienteNaoEncontrada, excecao.Message);
            Assert.Equal(0, repositorio.GravacoesDeSituacao);
            Assert.Equal(0, redefinicoes.DesativacoesDoCliente);
            Assert.Empty(sessao.IdsInvalidados);
        }

        /// <summary>Bloquear cliente inexistente (404) deixa registro de recusa com o motivo, sem nome, CPF nem e-mail.</summary>
        [Fact]
        public async Task RecusaDe404_RegistraBloquearRecusadoComMotivo_SemDadoPessoal()
        {
            FakeLogService log = new FakeLogService();
            PlataformaClienteSituacaoService servico = CriarServico(CriarRepositorio(true), new FakeSessaoService(), log);

            await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoClienteAsync(999, new SituacaoClienteVO { Ativo = false }));

            string registros = string.Join("\n", log.Snapshot());
            Assert.Contains("Plataforma usuarios BLOQUEAR_CLIENTE RECUSADA", registros);
            Assert.Contains("motivo NAO_ENCONTRADO", registros);
            Assert.DoesNotContain(NomeCliente, registros);
            Assert.DoesNotContain(CpfCliente, registros);
            Assert.DoesNotContain(EmailCliente, registros);
        }

        [Fact]
        public async Task ClienteDesativadoPorExclusaoLogica_Responde404()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true, DateTime.Now);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, sessao, new FakeLogService());

            await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = false }));

            Assert.Equal(0, repositorio.GravacoesDeSituacao);
            Assert.Empty(sessao.IdsInvalidados);
        }

        /// <summary>Se a limpeza dos links falhar depois da gravacao, a sessao desta instancia ja foi invalidada (Invalidar vem antes da limpeza).</summary>
        [Fact]
        public async Task FalhaNaLimpezaDosLinks_DepoisDeGravarEInvalidar()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true);
            FakeSessaoService sessao = new FakeSessaoService();
            FakeRedefinicaoSenhaRepository redefinicoes = new FakeRedefinicaoSenhaRepository(new FakeAutenticacaoRepository())
            {
                ExcecaoAoGravar = new InvalidOperationException("falha simulada na limpeza dos links")
            };
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, redefinicoes, sessao, new FakeLogService());

            await Assert.ThrowsAsync<InvalidOperationException>(() => servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = false }));

            Assert.False(repositorio.Armazenados.Single(x => x.IdCliente == IdCliente).Ativo);
            Assert.Contains(IdCliente, sessao.IdsInvalidados);
        }

        /// <summary>Campo ativo nulo chega ao servico como ValidationException (400), sem gravar e sem invalidar a sessao.</summary>
        [Fact]
        public async Task Situacao_AtivoNulo_ChegaComoValidationException()
        {
            FakeClienteRepository repositorio = CriarRepositorio(true);
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaClienteSituacaoService servico = CriarServico(repositorio, sessao, new FakeLogService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(
                () => servico.AlterarSituacaoClienteAsync(IdCliente, new SituacaoClienteVO { Ativo = null }));

            Assert.Equal(ConstantsValues.NomeCampoSituacaoAtivo, excecao.Errors.Single().PropertyName);
            Assert.Equal(0, repositorio.GravacoesDeSituacao);
            Assert.Empty(sessao.IdsInvalidados);
        }
    }
}
