using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Equipe;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using FluentValidation;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Servico da area da plataforma para usuarios, com repositorio em memoria, log em memoria e sessao de teste. Cobre a busca de
    /// funcionarios (termo, mascara, teto, limiteAtingido), a busca de clientes (so com termo, teto de 20, vinculos por situacao) e
    /// desativar ou reativar o acesso (404, proprio acesso isolado, ultimo administrador, mesmo estado, Invalidar sempre) e o rastro
    /// sem dado pessoal. A operadora fora da lista e o PATCH fora do alcance NAO sao provados aqui (o repositorio em memoria ja
    /// devolve a lista sem ela): ficam na prova de SQL (PlataformaUsuarioConsultasSqlTests) e nas provas em PostgreSQL
    /// (PlataformaUsuarioPgTests: PATCH no administrador da propria operadora e em funcionario excluido, busca pelo CPF da operadora).
    /// </summary>
    public class PlataformaUsuarioServiceTests
    {
        private const int IdOperador = 1;
        private const int IdLocadoraA = 2;
        private const int IdLocadoraB = 3;
        private const string NomeAna = "Ana Souza Lima";
        private const string EmailAna = "ana.lima@locadora.example";
        private const string CpfAna = "12345678909";
        private const string CpfAnaComMascara = "123.456.789-09";
        private const string TermoNomeAna = "Ana Souza";
        private const string TermoInvalido = "xy";
        private const string NomeLocadoraA = "Locadora Alfa";
        private const string LimiteDeTermoDeNome = "Ana";
        private const int TotalExcedente = 101;

        private static PlataformaUsuarioService CriarServico(FakePlataformaUsuarioRepository repositorio, FakeLogService log, FakeSessaoService sessao)
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true);

            return new PlataformaUsuarioService(repositorio, log, contexto, sessao);
        }

        /// <summary>Servico com o id do funcionario autenticado informado EXPLICITAMENTE (o proprio acesso depende dele).</summary>
        private static PlataformaUsuarioService CriarServicoComOperador(FakePlataformaUsuarioRepository repositorio, FakeLogService log, FakeSessaoService sessao, int idOperador)
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.CriarComFuncionario(IdLocadoraA, idOperador, CargoFuncionario.ADMINISTRADOR, true);

            return new PlataformaUsuarioService(repositorio, log, contexto, sessao);
        }

        private static FuncionarioGestaoLinha CriarFuncionario(int id, string nome, string cpf, string? email, int idLocadora, CargoFuncionario cargo, bool ativo)
        {
            return new FuncionarioGestaoLinha
            {
                IdFuncionario = id,
                Nome = nome,
                Cpf = cpf,
                Matricula = "M" + id,
                Cargo = cargo,
                Email = email,
                Ativo = ativo,
                IdEmpresa = idLocadora,
                NomeFantasiaEmpresa = idLocadora == IdLocadoraA ? NomeLocadoraA : "Locadora Beta",
                EmpresaAtiva = true
            };
        }

        private static FakePlataformaUsuarioRepository CriarRepositorioComAna()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(10, NomeAna, CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ATENDENTE, true));
            repositorio.Funcionarios.Add(CriarFuncionario(11, "Bruno Costa", "98765432100", "bruno@beta.example", IdLocadoraB, CargoFuncionario.ADMINISTRADOR, true));

            return repositorio;
        }

        private static BuscaPlataformaFuncionarioVO BuscaComTermo(string? termo)
        {
            return new BuscaPlataformaFuncionarioVO { Termo = termo };
        }

        [Fact]
        public async Task BuscaSemTermo_ListaAbertaComOsFiltros_NaoExigeTermo()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(new BuscaPlataformaFuncionarioVO { IdLocadora = IdLocadoraB });

            Assert.Equal(TipoBuscaPessoa.NENHUM, retorno.TipoBusca);
            Assert.Equal(1, retorno.Total);
            Assert.Single(retorno.Itens);
            Assert.Equal(IdLocadoraB, retorno.Itens[0].IdLocadora);
        }

        [Fact]
        public async Task BuscaComTermoInvalido_Responde400ComAMensagemDeConstante_SemRepetirOTermo()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.BuscarFuncionariosAsync(BuscaComTermo(TermoInvalido)));

            Assert.Equal(ConstantsMessage.ErroPlataformaBuscaTermoInvalido, excecao.Errors.First().ErrorMessage);
            Assert.DoesNotContain(TermoInvalido, excecao.Errors.First().ErrorMessage);
            Assert.DoesNotContain(TermoInvalido, string.Join("|", log.Snapshot()));
        }

        [Fact]
        public async Task BuscaPorCpfComMascara_TipoCpf_CpfMascarado_EmailMascarado()
        {
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(BuscaComTermo(CpfAnaComMascara));

            Assert.Equal(TipoBuscaPessoa.CPF, retorno.TipoBusca);
            Assert.Single(retorno.Itens);
            ReturnPlataformaFuncionarioVO ana = retorno.Itens[0];
            Assert.Equal(StaticMethods.MascararCpf(CpfAna), ana.CpfMascarado);
            Assert.DoesNotContain(CpfAna, ana.CpfMascarado);
            Assert.True(ana.EmailMascarado);
            Assert.DoesNotContain(EmailAna, ana.Email);
            Assert.Equal("a***@locadora.example", ana.Email);
        }

        [Fact]
        public async Task BuscaPorEmailCompleto_EmailCompleto_EmailMascaradoFalso()
        {
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(BuscaComTermo(EmailAna));

            Assert.Equal(TipoBuscaPessoa.EMAIL, retorno.TipoBusca);
            Assert.Equal(EmailAna, retorno.Itens[0].Email);
            Assert.False(retorno.Itens[0].EmailMascarado);
        }

        [Fact]
        public async Task BuscaPorNome_EmailMascaradoMesmoComONomeAchado()
        {
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(BuscaComTermo(TermoNomeAna));

            Assert.Equal(TipoBuscaPessoa.NOME, retorno.TipoBusca);
            Assert.Single(retorno.Itens);
            Assert.NotEqual(EmailAna, retorno.Itens[0].Email);
            Assert.True(retorno.Itens[0].EmailMascarado);
        }

        [Fact]
        public async Task BuscaComMaisDe100_LimiteAtingidoVerdadeiro_TotalDeVerdade()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();

            for (int indice = 1; indice <= TotalExcedente; indice++)
            {
                repositorio.Funcionarios.Add(CriarFuncionario(indice, LimiteDeTermoDeNome + " " + indice.ToString("D3"), CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ATENDENTE, true));
            }

            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(BuscaComTermo(LimiteDeTermoDeNome));

            Assert.Equal(TotalExcedente, retorno.Total);
            Assert.True(retorno.LimiteAtingido);
            Assert.Equal(20, retorno.Itens.Count);
        }

        [Fact]
        public async Task Registros_DaBuscaNaoTrazemTermoNomeCpfNemEmail()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            await servico.BuscarFuncionariosAsync(BuscaComTermo(TermoNomeAna));
            await servico.BuscarFuncionariosAsync(BuscaComTermo(CpfAnaComMascara));
            await servico.BuscarFuncionariosAsync(BuscaComTermo(EmailAna));

            string registros = string.Join("|", log.Snapshot());

            Assert.DoesNotContain(TermoNomeAna, registros);
            Assert.DoesNotContain(CpfAna, registros);
            Assert.DoesNotContain(CpfAnaComMascara, registros);
            Assert.DoesNotContain(EmailAna, registros);
            Assert.DoesNotContain(NomeAna, registros);
            Assert.Contains("BUSCAR_FUNCIONARIOS", registros);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("xy")]
        [InlineData("Ana")]
        [InlineData("Ana Souza")]
        [InlineData("123456789")]
        public async Task BuscaDeClientesSemTermoOuTermoNaoCpfNemEmail_Responde400ComAFraseDeCliente_SemConsultar(string? termo)
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 1, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna });
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(repositorio, log, new FakeSessaoService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = termo }));

            Assert.Equal(ConstantsMessage.ErroPlataformaBuscaClienteTermoInvalido, excecao.Errors.First().ErrorMessage);
            Assert.Equal(0, repositorio.ConsultasDeClientes);
            Assert.Empty(log.Snapshot());
        }

        [Fact]
        public async Task BuscaDeClientesPorNomeComTresLetras_Responde400SemRepetirOTermoNemConsultarABase()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 1, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna });
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = TermoNomeAna }));

            Assert.DoesNotContain(TermoNomeAna, excecao.Errors.First().ErrorMessage);
            Assert.Equal(0, repositorio.ConsultasDeClientes);
        }

        [Fact]
        public async Task BuscaDeClientes_TravaDeVinte_MesmoComMaisCorrespondencias()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();

            for (int indice = 1; indice <= 21; indice++)
            {
                repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = indice, Nome = LimiteDeTermoDeNome + " " + indice.ToString("D2"), Cpf = CpfAna, Email = EmailAna });
            }

            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaClienteVO retorno = await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = CpfAnaComMascara });

            Assert.Equal(20, retorno.Itens.Count);
            Assert.Equal(TipoBuscaPessoa.CPF, retorno.TipoBusca);
            Assert.Equal(1, repositorio.ConsultasDeClientes);
        }

        /// <summary>A resposta da busca leva o campo ativo: verdadeiro para o cliente ativo e falso para o bloqueado (sem ele a tela perde o estado).</summary>
        [Fact]
        public async Task BuscaDeClientes_RespostaTemAtivoVerdadeiroEFalso()
        {
            const string CpfBloqueado = "52998224725";
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 7, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna, Ativo = true });
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 8, Nome = "Bruno Bloqueado", Cpf = CpfBloqueado, Email = "bruno@cliente.example", Ativo = false });
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaClienteVO ativo = await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = CpfAnaComMascara });
            ReturnBuscaPlataformaClienteVO bloqueado = await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = "529.982.247-25" });

            Assert.True(ativo.Itens.Single().Ativo == true);
            Assert.True(bloqueado.Itens.Single().Ativo == false);
        }

        [Fact]
        public async Task BuscaDeClientes_RegistroTemOsIdsEDispensaOTermo()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 7, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna });
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(repositorio, log, new FakeSessaoService());

            await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = EmailAna });

            string registros = string.Join("|", log.Snapshot());

            Assert.Contains("BUSCAR_CLIENTES", registros);
            Assert.Contains("ids 7", registros);
            Assert.DoesNotContain(EmailAna, registros);
            Assert.DoesNotContain("mais", registros);
        }

        [Fact]
        public async Task BuscaDeFuncionariosPorCpf_RegistroTemOsIdsSemOTermo()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            await servico.BuscarFuncionariosAsync(BuscaComTermo(CpfAnaComMascara));

            string registros = string.Join("|", log.Snapshot());

            Assert.Contains("ids 10", registros);
            Assert.DoesNotContain(CpfAnaComMascara, registros);
            Assert.DoesNotContain(CpfAna, registros);
        }

        [Fact]
        public async Task BuscaDeFuncionariosPorNome_RegistroSoTemAContagem()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            await servico.BuscarFuncionariosAsync(BuscaComTermo(TermoNomeAna));

            string registros = string.Join("|", log.Snapshot());

            Assert.DoesNotContain("ids", registros);
            Assert.Contains("total 1", registros);
        }

        [Fact]
        public async Task BuscaComExatamenteCemFuncionarios_LimiteAtingidoFalso()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();

            for (int indice = 1; indice <= ConstantsValues.LimiteTotalFuncionariosParaRefinar; indice++)
            {
                repositorio.Funcionarios.Add(CriarFuncionario(indice, LimiteDeTermoDeNome + " " + indice.ToString("D3"), CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ATENDENTE, true));
            }

            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaFuncionarioVO retorno = await servico.BuscarFuncionariosAsync(BuscaComTermo(LimiteDeTermoDeNome));

            Assert.Equal(ConstantsValues.LimiteTotalFuncionariosParaRefinar, retorno.Total);
            Assert.False(retorno.LimiteAtingido);
        }

        [Fact]
        public async Task BuscaDeClientes_VinculosContadosPorSituacaoECpfMascarado()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 7, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna });
            repositorio.Vinculos.Add((7, StatusCadastroCliente.APROVADO, 2));
            repositorio.Vinculos.Add((7, StatusCadastroCliente.PENDENTE, 1));
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaClienteVO retorno = await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = CpfAnaComMascara });

            ReturnPlataformaClienteVO cliente = retorno.Itens[0];
            Assert.Equal(2, cliente.VinculosAprovados);
            Assert.Equal(1, cliente.VinculosPendentes);
            Assert.Equal(0, cliente.VinculosRecusados);
            Assert.Equal(StaticMethods.MascararCpf(CpfAna), cliente.CpfMascarado);
            Assert.True(cliente.EmailMascarado);
        }

        [Fact]
        public async Task BuscaDeClientesPorEmailCompleto_EmailSaiCompleto()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Clientes.Add(new ClienteGestaoLinha { IdCliente = 7, Nome = NomeAna, Cpf = CpfAna, Email = EmailAna });
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ReturnBuscaPlataformaClienteVO retorno = await servico.BuscarClientesAsync(new BuscaPlataformaClienteVO { Termo = EmailAna });

            Assert.Equal(EmailAna, retorno.Itens[0].Email);
            Assert.False(retorno.Itens[0].EmailMascarado);
        }

        [Fact]
        public async Task Desativar_FuncionarioForaDoAlcance_Responde404()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoFuncionarioAsync(999, new SituacaoFuncionarioVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroEquipeFuncionarioNaoEncontrado, excecao.Message);
            Assert.Empty(repositorio.Gravacoes);
        }

        [Fact]
        public async Task Desativar_PropriaConta_409_IsoladoComUmOutroAdministrador()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(IdOperador, "Eu Mesmo", CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            repositorio.Funcionarios.Add(CriarFuncionario(20, "Outro Admin", "98765432100", "outro@alfa.example", IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaUsuarioService servico = CriarServicoComOperador(repositorio, new FakeLogService(), sessao, IdOperador);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoFuncionarioAsync(IdOperador, new SituacaoFuncionarioVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroEquipePropriaConta, excecao.Message);
            Assert.Empty(repositorio.Gravacoes);
            Assert.Equal(0, sessao.Invalidacoes);
        }

        [Fact]
        public async Task Desativar_PropriaConta_RegistraRecusaComOMotivoSemDadoPessoal()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(IdOperador, "Eu Mesmo", CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServicoComOperador(repositorio, log, new FakeSessaoService(), IdOperador);

            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoFuncionarioAsync(IdOperador, new SituacaoFuncionarioVO { Ativo = false }));

            string registros = string.Join("|", log.Snapshot());

            Assert.Contains("DESATIVAR_FUNCIONARIO RECUSADA", registros);
            Assert.Contains("motivo PROPRIA_CONTA", registros);
            Assert.DoesNotContain(EmailAna, registros);
            Assert.DoesNotContain(CpfAna, registros);
        }

        [Fact]
        public async Task Desativar_NaoEncontrado_RegistraRecusaNaoEncontrado()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoFuncionarioAsync(999, new SituacaoFuncionarioVO { Ativo = true }));

            string registros = string.Join("|", log.Snapshot());

            Assert.Contains("REATIVAR_FUNCIONARIO RECUSADA", registros);
            Assert.Contains("motivo NAO_ENCONTRADO", registros);
        }

        [Fact]
        public async Task Desativar_UltimoAdministrador_RegistraRecusaComOMotivo()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(30, "Unico Admin", CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(repositorio, log, new FakeSessaoService());

            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoFuncionarioAsync(30, new SituacaoFuncionarioVO { Ativo = false }));

            string registros = string.Join("|", log.Snapshot());

            Assert.Contains("motivo ULTIMO_ADMINISTRADOR", registros);
            Assert.DoesNotContain(EmailAna, registros);
        }

        [Fact]
        public async Task Situacao_AtivoNulo_ChegaComoValidationException_NuncaInvalidOperation()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.AlterarSituacaoFuncionarioAsync(10, new SituacaoFuncionarioVO { Ativo = null }));

            Assert.Equal(ConstantsMessage.ErroRequisicaoInvalida, excecao.Errors.First().ErrorMessage);
            Assert.Empty(repositorio.Gravacoes);
        }

        [Fact]
        public async Task Desativar_UltimoAdministradorAtivoDaLocadoraDoAlvo_409()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(30, "Unico Admin", CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            repositorio.Funcionarios.Add(CriarFuncionario(31, "Admin Da Beta", "98765432100", "beta@beta.example", IdLocadoraB, CargoFuncionario.ADMINISTRADOR, true));
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), new FakeSessaoService());

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoFuncionarioAsync(30, new SituacaoFuncionarioVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroEquipeUltimoAdministrador, excecao.Message);
            Assert.Empty(repositorio.Gravacoes);
        }

        [Fact]
        public async Task Desativar_AdministradorComOutroAtivoNaMesmaLocadora_GravaEInvalida()
        {
            FakePlataformaUsuarioRepository repositorio = new FakePlataformaUsuarioRepository();
            repositorio.Funcionarios.Add(CriarFuncionario(40, "Admin Um", CpfAna, EmailAna, IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            repositorio.Funcionarios.Add(CriarFuncionario(41, "Admin Dois", "98765432100", "dois@alfa.example", IdLocadoraA, CargoFuncionario.ADMINISTRADOR, true));
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoFuncionarioAsync(40, new SituacaoFuncionarioVO { Ativo = false });

            Assert.Equal(new List<(int IdFuncionario, bool Ativo)> { (40, false) }, repositorio.Gravacoes);
            Assert.Equal(new List<int> { 40 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task Desativar_InvalidaASessaoSempre_ComGravacao()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoFuncionarioAsync(10, new SituacaoFuncionarioVO { Ativo = false });

            Assert.Equal(new List<int> { 10 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task MesmoEstado_NaoGrava_MasInvalidaERegistraSemEfeito()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            FakeSessaoService sessao = new FakeSessaoService();
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(repositorio, log, sessao);

            await servico.AlterarSituacaoFuncionarioAsync(10, new SituacaoFuncionarioVO { Ativo = true });

            Assert.Empty(repositorio.Gravacoes);
            Assert.Equal(new List<int> { 10 }, sessao.IdsInvalidados);
            Assert.Contains(log.Snapshot(), registro => registro.Contains("REATIVAR_FUNCIONARIO_SEM_EFEITO"));
        }

        [Fact]
        public async Task Reativar_GravaEInvalidaASessao()
        {
            FakePlataformaUsuarioRepository repositorio = CriarRepositorioComAna();
            repositorio.Funcionarios[0].Ativo = false;
            FakeSessaoService sessao = new FakeSessaoService();
            PlataformaUsuarioService servico = CriarServico(repositorio, new FakeLogService(), sessao);

            await servico.AlterarSituacaoFuncionarioAsync(10, new SituacaoFuncionarioVO { Ativo = true });

            Assert.Equal(new List<(int IdFuncionario, bool Ativo)> { (10, true) }, repositorio.Gravacoes);
            Assert.Equal(new List<int> { 10 }, sessao.IdsInvalidados);
        }

        [Fact]
        public async Task RegistroDaSituacao_NaoTemNomeNemEmail()
        {
            FakeLogService log = new FakeLogService();
            PlataformaUsuarioService servico = CriarServico(CriarRepositorioComAna(), log, new FakeSessaoService());

            await servico.AlterarSituacaoFuncionarioAsync(10, new SituacaoFuncionarioVO { Ativo = false });

            string registros = string.Join("|", log.Snapshot());
            Assert.Contains("DESATIVAR_FUNCIONARIO", registros);
            Assert.DoesNotContain(NomeAna, registros);
            Assert.DoesNotContain(EmailAna, registros);
            Assert.DoesNotContain(CpfAna, registros);
        }
    }
}
