using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes do PlataformaCategoriaController chamado direto (sem servidor HTTP): a listagem devolve 200 com a pagina em VO,
    /// a situacao devolve 204, e as excecoes de negocio sobem para o ErrorHandlingMiddleware.
    /// Usa CategoriaService real, o repositorio em memoria (FakeCategoriaRepository), o mapper real e o log em memoria.
    /// </summary>
    public class PlataformaCategoriaControllerTests
    {
        [Fact]
        public async Task GetAll_DevolveOkComAPaginaDaPlataforma()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria sedan = new Categoria { Nome = "Sedan", ValorDiariaBase = 110m };
            repositorio.Adicionar(sedan);
            repositorio.DefinirVeiculosAtivos(sedan.IdCategoria, 3);
            PlataformaCategoriaController controller = CriarController(repositorio);

            IActionResult resultado = await controller.GetAll(new FiltroCategoriaPlataformaVO { Situacao = SituacaoCategoriaFiltro.TODAS });

            OkObjectResult ok = Assert.IsType<OkObjectResult>(resultado);
            PaginaVO<ReturnCategoriaPlataformaVO> pagina = Assert.IsType<PaginaVO<ReturnCategoriaPlataformaVO>>(ok.Value);
            Assert.Equal(1, pagina.Total);
            Assert.True(pagina.Itens[0].Ativa);
            Assert.Equal(3, pagina.Itens[0].TotalVeiculosAtivos);
        }

        [Fact]
        public async Task AlterarSituacao_Valida_DevolveNoContent()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria pickup = new Categoria { Nome = "Pickup", ValorDiariaBase = 200m };
            repositorio.Adicionar(pickup);
            PlataformaCategoriaController controller = CriarController(repositorio);

            IActionResult resultado = await controller.AlterarSituacao(pickup.IdCategoria, new SituacaoCategoriaVO { Ativo = false });

            Assert.IsType<NoContentResult>(resultado);
            Assert.Equal(0, await repositorio.ContarVeiculosAtivosAsync(pickup.IdCategoria));
            Assert.Single(repositorio.Armazenados);
            Assert.NotNull(repositorio.Armazenados[0].DisabledAt);
        }

        [Fact]
        public async Task AlterarSituacao_EmUso_PropagaEmUsoParaOMiddleware()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            Categoria hatch = new Categoria { Nome = "Hatch", ValorDiariaBase = 120m };
            repositorio.Adicionar(hatch);
            repositorio.DefinirVeiculosAtivos(hatch.IdCategoria, 1);
            PlataformaCategoriaController controller = CriarController(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => controller.AlterarSituacao(hatch.IdCategoria, new SituacaoCategoriaVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroCategoriaEmUso, excecao.Message);
        }

        [Fact]
        public async Task AlterarSituacao_IdInexistente_PropagaNaoEncontrada()
        {
            FakeCategoriaRepository repositorio = new FakeCategoriaRepository();
            PlataformaCategoriaController controller = CriarController(repositorio);

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => controller.AlterarSituacao(99, new SituacaoCategoriaVO { Ativo = false }));

            Assert.Equal(ConstantsMessage.ErroCategoriaNaoEncontrada, excecao.Message);
        }

        private static PlataformaCategoriaController CriarController(FakeCategoriaRepository repositorio)
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<CategoriaProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            FakeLogService logService = new FakeLogService();
            FotoCategoriaService fotos = new FotoCategoriaService(new FakeArmazenamentoGateway(), logService);
            CategoriaService servico = new CategoriaService(repositorio, mapper, logService, new ContextoEmpresa(logService), fotos);
            CategoriaFotoService categoriaFotos = new CategoriaFotoService(repositorio, new FakeProcessadorFotoService(), new FakeArmazenamentoGateway(), new ContextoEmpresa(logService), mapper, fotos, logService);
            PlataformaCategoriaController controller = new PlataformaCategoriaController(servico, categoriaFotos, logService);

            return controller;
        }
    }
}
