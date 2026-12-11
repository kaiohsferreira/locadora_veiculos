using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Testes do CategoriaService na area da plataforma: situacao (desativar e reativar), uso por veiculo ativo (409),
    /// nome sem acento e sem caixa entre as ativas, normalizacao do nome, listagem com desativadas e totais, e log de falha.
    /// Usa o repositorio em memoria (FakeCategoriaRepository) e o log em memoria.
    /// </summary>
    public class PlataformaCategoriaServiceTests
    {
        private const int IdEmpresaDeTeste = 1;
        private const int IdFuncionarioDeTeste = 77;
        private const string NomeSedanLuxo = "Sedan Luxo";
        private const string NomeSedanLuxoComDoisEspacos = "Sedan  Luxo";
        private const string NomeUtilitarioComAcento = "Utilitário";
        private const string NomeUtilitarioSemAcento = "Utilitario";
        private const string NomeCatLargura = "ＣＡＴ";
        private const string NomeCat = "CAT";
        private const string NomeComInvisivelNoMeio = "Ca\x200Bt";
        private const string NomeCatMinusculo = "Cat";
        private const string NomeSedanProva = "Sedan Prova";
        private const string NomeRepetido = "Pickup";
        private const int IdMaiorDoDesempate = 20;
        private const int IdMenorDoDesempate = 10;
        private const string SoInvisiveis = "\x200B\x00AD\xFEFF";

        [Fact]
        public async Task Listagem_UmaUnicaContagemDeVeiculosPorPagina()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = "Sedan", ValorDiariaBase = 110m });
            repositorio.Adicionar(new Categoria { Nome = "Economico", ValorDiariaBase = 80m });
            repositorio.Adicionar(new Categoria { Nome = "Minivan", ValorDiariaBase = 120m });
            CategoriaService servico = CriarServico(repositorio);

            await Pagina(servico, SituacaoCategoriaFiltro.TODAS);

            Assert.Equal(1, repositorio.ChamadasContagemPorCategoria);
        }

        [Fact]
        public async Task Renomear_MudandoSoOAcentoDaPropriaCategoria_Passa()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria utilitario = new Categoria { Nome = NomeUtilitarioComAcento, ValorDiariaBase = 150m };
            repositorio.Adicionar(utilitario);
            CategoriaService servico = CriarServico(repositorio);

            await servico.UpdateAsync(utilitario.IdCategoria, new CategoriaVO { Nome = NomeUtilitarioSemAcento, ValorDiariaBase = 150m });

            ReturnCategoriaVO lida = await servico.GetByIdAsync(utilitario.IdCategoria);
            Assert.Equal(NomeUtilitarioSemAcento, lida.Nome);
        }

        [Fact]
        public async Task Insert_NomeComEspacosInternosDiferentesDeOutraAtiva_LancaNomeDuplicado()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = NomeSedanLuxo, ValorDiariaBase = 150m });
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(new CategoriaVO { Nome = NomeSedanLuxoComDoisEspacos, ValorDiariaBase = 160m }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Insert_LarguraTotalColideComNomeAsciiDeAtiva()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = NomeCat, ValorDiariaBase = 150m });
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(new CategoriaVO { Nome = NomeCatLargura, ValorDiariaBase = 160m }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Insert_InvisivelNoMeioColideComNomeSemInvisivel()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = NomeCatMinusculo, ValorDiariaBase = 150m });
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(new CategoriaVO { Nome = NomeComInvisivelNoMeio, ValorDiariaBase = 160m }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Insert_NomeSoComInvisiveis_LancaValidacaoNoCampoNome()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            CategoriaService servico = CriarServico(repositorio);

            FluentValidation.ValidationException excecao = await Assert.ThrowsAsync<FluentValidation.ValidationException>(() => servico.InsertAsync(new CategoriaVO { Nome = SoInvisiveis, ValorDiariaBase = 160m }));

            Assert.Equal(nameof(CategoriaVO.Nome), excecao.Errors.Single().PropertyName);
            Assert.Equal(ConstantsMessage.ErroCategoriaNomeObrigatorio, excecao.Errors.Single().ErrorMessage);
            Assert.Empty(repositorio.Armazenados);
        }

        [Fact]
        public async Task Update_NomeSoComInvisiveis_LancaValidacaoNoCampoNome()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = 110m };
            repositorio.Adicionar(sedan);
            CategoriaService servico = CriarServico(repositorio);

            FluentValidation.ValidationException excecao = await Assert.ThrowsAsync<FluentValidation.ValidationException>(() => servico.UpdateAsync(sedan.IdCategoria, new CategoriaVO { Nome = SoInvisiveis, ValorDiariaBase = 110m }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeObrigatorio, excecao.Errors.Single().ErrorMessage);
        }

        [Theory]
        [InlineData("Sedan\x3164Prova")]
        [InlineData("Sedan Prova\U000E0041")]
        public async Task Insert_NomeComEnchimentoOuTagDeAtivaExistente_LancaNomeDuplicado(string nomeDisfarcado)
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = NomeSedanProva, ValorDiariaBase = 150m });
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(new CategoriaVO { Nome = nomeDisfarcado, ValorDiariaBase = 160m }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Theory]
        [InlineData("\x3164")]
        [InlineData("\x0301\xFE0F")]
        public async Task Insert_NomeSemConteudoDepoisDeNormalizar_LancaValidacaoNoCampoNomeSemErroNoLog(string nomeSemConteudo)
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            FakeLogService log = new FakeLogService();
            CategoriaService servico = CriarServico(repositorio, log);

            FluentValidation.ValidationException excecao = await Assert.ThrowsAsync<FluentValidation.ValidationException>(() => servico.InsertAsync(new CategoriaVO { Nome = nomeSemConteudo, ValorDiariaBase = 160m }));

            Assert.Equal(nameof(CategoriaVO.Nome), excecao.Errors.Single().PropertyName);
            Assert.Equal(ConstantsMessage.ErroCategoriaNomeObrigatorio, excecao.Errors.Single().ErrorMessage);
            Assert.Empty(log.Erros);
            Assert.Empty(repositorio.Armazenados);
        }

        /// <summary>
        /// Duas categorias de mesmo nome, paginas de 1: exercita o FakeCategoriaRepository (que desempata por id), nao o repositorio
        /// real; a ordem de verdade e provada no PostgreSQL (PlataformaCategoriaPgTests).
        /// </summary>
        [Fact]
        public async Task Listagem_NomeIgualEmDuasCategorias_PaginasDeUmSaemEmOrdemDeIdSemRepetir()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria maior = new Categoria { IdCategoria = IdMaiorDoDesempate, Nome = NomeRepetido, ValorDiariaBase = 200m };
            maior.Disable();
            repositorio.Adicionar(maior);
            Categoria menor = new Categoria { IdCategoria = IdMenorDoDesempate, Nome = NomeRepetido, ValorDiariaBase = 150m };
            repositorio.Adicionar(menor);
            CategoriaService servico = CriarServico(repositorio);

            PaginaVO<ReturnCategoriaPlataformaVO> pagina1 = await PaginaComTamanho(servico, 1, 1);
            PaginaVO<ReturnCategoriaPlataformaVO> pagina2 = await PaginaComTamanho(servico, 2, 1);

            Assert.Equal(2, pagina1.Total);
            Assert.Equal(IdMenorDoDesempate, pagina1.Itens.Single().IdCategoria);
            Assert.Equal(IdMaiorDoDesempate, pagina2.Itens.Single().IdCategoria);
        }

        [Fact]
        public async Task Auditoria_DesativarEReativarGravamOsDoisIds_MesmoEstadoENegocioNaoGravam()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria pickup = new Categoria { Nome = "Pickup", ValorDiariaBase = 200m };
            repositorio.Adicionar(pickup);
            Categoria hatch = new Categoria { Nome = "Hatch", ValorDiariaBase = 120m };
            repositorio.Adicionar(hatch);
            repositorio.DefinirVeiculosAtivos(hatch.IdCategoria, 1);
            FakeLogService log = new FakeLogService();
            CategoriaService servico = CriarServico(repositorio, log);
            string mensagemDesativada = string.Format(ConstantsMessage.LogCategoriaDesativada, pickup.IdCategoria, IdFuncionarioDeTeste);
            string mensagemReativada = string.Format(ConstantsMessage.LogCategoriaReativada, pickup.IdCategoria, IdFuncionarioDeTeste);

            await servico.AlterarSituacaoAsync(pickup.IdCategoria, Situacao(false));
            Assert.Contains(mensagemDesativada, log.Entries);

            await servico.AlterarSituacaoAsync(pickup.IdCategoria, Situacao(false));
            Assert.Equal(1, log.Entries.Count(entrada => entrada == mensagemDesativada));

            await servico.AlterarSituacaoAsync(pickup.IdCategoria, Situacao(true));
            Assert.Contains(mensagemReativada, log.Entries);

            await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(hatch.IdCategoria, Situacao(false)));
            Assert.Equal(0, log.Entries.Count(entrada => entrada.Contains(string.Format(ConstantsMessage.LogCategoriaDesativada, hatch.IdCategoria, IdFuncionarioDeTeste))));
        }

        [Fact]
        public async Task Desativar_ComVeiculoAtivoDeQualquerLocadora_LancaEmUsoESemEfeito()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria hatch = new Categoria { Nome = "Hatch", ValorDiariaBase = 120m };
            repositorio.Adicionar(hatch);
            repositorio.DefinirVeiculosAtivos(hatch.IdCategoria, 2);
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(hatch.IdCategoria, Situacao(false)));

            Assert.Equal(ConstantsMessage.ErroCategoriaEmUso, excecao.Message);
            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);
            Assert.Equal(1, ativas.Total);
        }

        [Fact]
        public async Task Desativar_SemVeiculoAtivo_SomeDasAtivasECaiNaListaDeDesativadas()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria pickup = new Categoria { Nome = "Pickup", ValorDiariaBase = 200m };
            repositorio.Adicionar(pickup);
            CategoriaService servico = CriarServico(repositorio);

            await servico.AlterarSituacaoAsync(pickup.IdCategoria, Situacao(false));

            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);
            PaginaVO<ReturnCategoriaPlataformaVO> desativadas = await Pagina(servico, SituacaoCategoriaFiltro.DESATIVADAS);
            Assert.Equal(0, ativas.Total);
            Assert.Equal(1, desativadas.Total);
            Assert.False(desativadas.Itens[0].Ativa);
        }

        [Fact]
        public async Task Desativar_JaDesativadaComVeiculoAtivo_EhMesmoEstadoSemEfeito()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria antiga = new Categoria { Nome = "Antiga", ValorDiariaBase = 90m };
            antiga.Disable();
            repositorio.Adicionar(antiga);
            repositorio.DefinirVeiculosAtivos(antiga.IdCategoria, 1);
            CategoriaService servico = CriarServico(repositorio);

            await servico.AlterarSituacaoAsync(antiga.IdCategoria, Situacao(false));

            PaginaVO<ReturnCategoriaPlataformaVO> desativadas = await Pagina(servico, SituacaoCategoriaFiltro.DESATIVADAS);
            Assert.Equal(1, desativadas.Total);
        }

        [Fact]
        public async Task AtivarCategoriaJaAtiva_EhMesmoEstadoSemEfeito()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = 110m };
            repositorio.Adicionar(sedan);
            CategoriaService servico = CriarServico(repositorio);

            await servico.AlterarSituacaoAsync(sedan.IdCategoria, Situacao(true));

            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);
            Assert.Equal(1, ativas.Total);
        }

        [Fact]
        public async Task Reativar_ComNomeRepetidoSemAcentoESemCaixa_LancaNomeDuplicadoEFicaDesativada()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = "Utilitário", ValorDiariaBase = 150m });
            Categoria desativada = new Categoria { Nome = "utilitario", ValorDiariaBase = 140m };
            desativada.Disable();
            repositorio.Adicionar(desativada);
            CategoriaService servico = CriarServico(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.AlterarSituacaoAsync(desativada.IdCategoria, Situacao(true)));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
            PaginaVO<ReturnCategoriaPlataformaVO> desativadas = await Pagina(servico, SituacaoCategoriaFiltro.DESATIVADAS);
            Assert.Equal(1, desativadas.Total);
        }

        [Fact]
        public async Task Reativar_SemConflito_VoltaAAparecerNasAtivas()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria minivan = new Categoria { Nome = "Minivan", ValorDiariaBase = 120m };
            minivan.Disable();
            repositorio.Adicionar(minivan);
            CategoriaService servico = CriarServico(repositorio);

            await servico.AlterarSituacaoAsync(minivan.IdCategoria, Situacao(true));

            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);
            Assert.Equal(1, ativas.Total);
            Assert.True(ativas.Itens[0].Ativa);
        }

        [Fact]
        public async Task AlterarSituacao_IdInexistente_LancaNaoEncontrada()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            CategoriaService servico = CriarServico(repositorio);

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => servico.AlterarSituacaoAsync(99, Situacao(false)));

            Assert.Equal(ConstantsMessage.ErroCategoriaNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task Insert_NomeSemAcentoDeAtivaExistente_LancaNomeDuplicado()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = "Utilitário", ValorDiariaBase = 150m });
            CategoriaService servico = CriarServico(repositorio);
            CategoriaVO vo = new CategoriaVO { Nome = "Utilitario", ValorDiariaBase = 160m };

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(vo));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Insert_NomeComEspacosInternosESemAcento_GravaNormalizadoEPreservaCaixa()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            CategoriaService servico = CriarServico(repositorio);

            ReturnCategoriaVO sedan = await servico.InsertAsync(new CategoriaVO { Nome = "  Sedan   Premium  ", ValorDiariaBase = 180m });
            ReturnCategoriaVO minuscula = await servico.InsertAsync(new CategoriaVO { Nome = "suv compacto", ValorDiariaBase = 190m });

            Assert.Equal("Sedan Premium", sedan.Nome);
            Assert.Equal("suv compacto", minuscula.Nome);
        }

        [Fact]
        public async Task Update_NomeSemAcentoDeOutraAtiva_LancaNomeDuplicado()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            repositorio.Adicionar(new Categoria { Nome = "Sedã", ValorDiariaBase = 110m });
            Categoria suv = new Categoria { Nome = "SUV", ValorDiariaBase = 200m };
            repositorio.Adicionar(suv);
            CategoriaService servico = CriarServico(repositorio);
            CategoriaVO vo = new CategoriaVO { Nome = "SEDA", ValorDiariaBase = 210m };

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.UpdateAsync(suv.IdCategoria, vo));

            Assert.Equal(ConstantsMessage.ErroCategoriaNomeDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Listagem_FiltraPorSituacaoETrazTotaisDeVeiculosAtivos()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = 110m };
            repositorio.Adicionar(sedan);
            repositorio.DefinirVeiculosAtivos(sedan.IdCategoria, 2);
            Categoria economico = new Categoria { Nome = "Economico", ValorDiariaBase = 80m };
            repositorio.Adicionar(economico);
            Categoria antiga = new Categoria { Nome = "Antiga", ValorDiariaBase = 50m };
            antiga.Disable();
            repositorio.Adicionar(antiga);
            repositorio.DefinirVeiculosAtivos(antiga.IdCategoria, 1);
            CategoriaService servico = CriarServico(repositorio);

            PaginaVO<ReturnCategoriaPlataformaVO> todas = await Pagina(servico, SituacaoCategoriaFiltro.TODAS);
            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);
            PaginaVO<ReturnCategoriaPlataformaVO> desativadas = await Pagina(servico, SituacaoCategoriaFiltro.DESATIVADAS);

            Assert.Equal(3, todas.Total);
            Assert.Equal(new List<string> { "Antiga", "Economico", "Sedan" }, todas.Itens.Select(x => x.Nome).ToList());
            Assert.Equal(2, ativas.Total);
            Assert.Equal(1, desativadas.Total);
            Assert.False(desativadas.Itens[0].Ativa);
            Assert.Equal(1, desativadas.Itens[0].TotalVeiculosAtivos);
            ReturnCategoriaPlataformaVO sedanLido = ativas.Itens.Single(x => x.Nome == "Sedan");
            Assert.Equal(2, sedanLido.TotalVeiculosAtivos);
            Assert.Equal(StaticMethods.FormateToMonetary(110m), sedanLido.ValorDiariaBaseStr);
            ReturnCategoriaPlataformaVO economicoLido = ativas.Itens.Single(x => x.Nome == "Economico");
            Assert.Equal(0, economicoLido.TotalVeiculosAtivos);
        }

        [Fact]
        public async Task Listagem_TotalDeLocadorasConta_LocadorasDistintasComVeiculoAtivo()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria suv = new Categoria { Nome = "SUV", ValorDiariaBase = 150m };
            repositorio.Adicionar(suv);
            repositorio.DefinirVeiculosAtivos(suv.IdCategoria, 3, 2);
            Categoria vazia = new Categoria { Nome = "Vazia", ValorDiariaBase = 60m };
            repositorio.Adicionar(vazia);
            CategoriaService servico = CriarServico(repositorio);

            PaginaVO<ReturnCategoriaPlataformaVO> ativas = await Pagina(servico, SituacaoCategoriaFiltro.ATIVAS);

            ReturnCategoriaPlataformaVO suvLido = ativas.Itens.Single(x => x.Nome == "SUV");
            Assert.Equal(3, suvLido.TotalVeiculosAtivos);
            Assert.Equal(2, suvLido.TotalLocadoras);
            ReturnCategoriaPlataformaVO vaziaLida = ativas.Itens.Single(x => x.Nome == "Vazia");
            Assert.Equal(0, vaziaLida.TotalVeiculosAtivos);
            Assert.Equal(0, vaziaLida.TotalLocadoras);
        }

        [Fact]
        public async Task Listagem_FalhaDoBanco_RegistraLogERelanca()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            InvalidOperationException excecaoSimulada = new InvalidOperationException("falha simulada");
            repositorio.ExcecaoAoListar = excecaoSimulada;
            FakeLogService log = new FakeLogService();
            CategoriaService servico = CriarServico(repositorio, log);

            InvalidOperationException lancada = await Assert.ThrowsAsync<InvalidOperationException>(() => Pagina(servico, SituacaoCategoriaFiltro.TODAS));

            Assert.Same(excecaoSimulada, lancada);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroListarCategorias));
        }

        [Fact]
        public async Task AlterarSituacao_FalhaDoBanco_RegistraLogERelanca()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            InvalidOperationException excecaoSimulada = new InvalidOperationException("falha simulada");
            repositorio.ExcecaoAoBuscarPorId = excecaoSimulada;
            FakeLogService log = new FakeLogService();
            CategoriaService servico = CriarServico(repositorio, log);

            InvalidOperationException lancada = await Assert.ThrowsAsync<InvalidOperationException>(() => servico.AlterarSituacaoAsync(1, Situacao(false)));

            Assert.Same(excecaoSimulada, lancada);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroSalvarCategoria));
        }

        private static SituacaoCategoriaVO Situacao(bool ativo)
        {
            SituacaoCategoriaVO situacao = new SituacaoCategoriaVO { Ativo = ativo };

            return situacao;
        }

        private static Task<PaginaVO<ReturnCategoriaPlataformaVO>> Pagina(CategoriaService servico, SituacaoCategoriaFiltro situacao)
        {
            FiltroCategoriaPlataformaVO filtro = new FiltroCategoriaPlataformaVO { Situacao = situacao, Pagina = 1, TamanhoPagina = 20 };

            return servico.GetAllPlataformaAsync(filtro);
        }

        private static Task<PaginaVO<ReturnCategoriaPlataformaVO>> PaginaComTamanho(CategoriaService servico, int pagina, int tamanho)
        {
            FiltroCategoriaPlataformaVO filtro = new FiltroCategoriaPlataformaVO { Situacao = SituacaoCategoriaFiltro.TODAS, Pagina = pagina, TamanhoPagina = tamanho };

            return servico.GetAllPlataformaAsync(filtro);
        }

        private static CategoriaService CriarServico(FakeCategoriaRepository repositorio, FakeLogService log)
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<CategoriaProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            ContextoEmpresa contexto = new ContextoEmpresa(log);
            contexto.Definir(IdEmpresaDeTeste, IdFuncionarioDeTeste, CargoFuncionario.ADMINISTRADOR, true);
            CategoriaService servico = new CategoriaService(repositorio, mapper, log, contexto, new FotoCategoriaService(new FakeArmazenamentoGateway(), log));

            return servico;
        }

        private static CategoriaService CriarServico(FakeCategoriaRepository repositorio)
        {
            return CriarServico(repositorio, new FakeLogService());
        }
    }
}
