using AutoMapper;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// As tres leituras de categoria (GetAllAsync, GetByIdAsync e GetAllPlataformaAsync) preenchem a foto pelo FotoCategoriaService:
    /// com chave, a URL assinada; com a assinatura falhando, 200 com ErroFotoCategoria so no item que tem foto. Cada leitura tem um
    /// teste proprio, para que tirar a chamada de uma delas faca o teste dela falhar.
    /// </summary>
    public sealed class CategoriaFotoLeiturasTests
    {
        private sealed class Cenario
        {
            public FakeCategoriaRepository Repositorio { get; } = new FakeCategoriaRepository();
            public FakeArmazenamentoGateway Armazenamento { get; } = new FakeArmazenamentoGateway();
            public FakeLogService Log { get; } = new FakeLogService();
            public IMapper Mapper { get; } = new MapperConfiguration(cfg => cfg.AddProfile<CategoriaProfile>(), NullLoggerFactory.Instance).CreateMapper();

            public CategoriaService Servico()
            {
                return new CategoriaService(Repositorio, Mapper, Log, ContextoEmpresaDeTeste.Criar(empresaOperadora: true), new FotoCategoriaService(Armazenamento, Log));
            }

            public void Adicionar(int id, string? chave)
            {
                Repositorio.Adicionar(new Categoria
                {
                    IdCategoria = id,
                    Nome = "Categoria " + id,
                    ValorDiariaBase = 100m,
                    ChaveFoto = chave
                });
            }
        }

        [Fact]
        public async Task GetAll_CategoriaComChave_TrazFotoCategoriaAssinadaESemChave()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(1, "categorias/1/foto/a.jpg");
            cenario.Adicionar(2, null);

            PaginaVO<ReturnCategoriaVO> pagina = await cenario.Servico().GetAllAsync(new FiltroPaginacaoVO());

            ReturnCategoriaVO comFoto = pagina.Itens.Single(item => item.IdCategoria == 1);
            ReturnCategoriaVO semFoto = pagina.Itens.Single(item => item.IdCategoria == 2);
            Assert.NotNull(comFoto.FotoCategoria);
            Assert.False(string.IsNullOrWhiteSpace(comFoto.FotoCategoria!.Url));
            Assert.Null(comFoto.ErroFotoCategoria);
            Assert.Null(semFoto.FotoCategoria);
            Assert.Null(semFoto.ErroFotoCategoria);
        }

        [Fact]
        public async Task GetAll_AssinaturaFalhando_Responde200ComErroSoNoItemComFoto()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(1, "categorias/1/foto/a.jpg");
            cenario.Adicionar(2, null);
            cenario.Armazenamento.FalharAssinatura = true;

            PaginaVO<ReturnCategoriaVO> pagina = await cenario.Servico().GetAllAsync(new FiltroPaginacaoVO());

            ReturnCategoriaVO comFoto = pagina.Itens.Single(item => item.IdCategoria == 1);
            ReturnCategoriaVO semFoto = pagina.Itens.Single(item => item.IdCategoria == 2);
            Assert.Null(comFoto.FotoCategoria);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, comFoto.ErroFotoCategoria);
            Assert.Null(semFoto.ErroFotoCategoria);
        }

        [Fact]
        public async Task GetById_CategoriaComChave_TrazFotoCategoriaAssinada()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(3, "categorias/3/foto/b.jpg");

            ReturnCategoriaVO retorno = await cenario.Servico().GetByIdAsync(3);

            Assert.NotNull(retorno.FotoCategoria);
            Assert.False(string.IsNullOrWhiteSpace(retorno.FotoCategoria!.Url));
            Assert.Null(retorno.ErroFotoCategoria);
        }

        [Fact]
        public async Task GetById_AssinaturaFalhando_Responde200ComErro()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(3, "categorias/3/foto/b.jpg");
            cenario.Armazenamento.FalharAssinatura = true;

            ReturnCategoriaVO retorno = await cenario.Servico().GetByIdAsync(3);

            Assert.Null(retorno.FotoCategoria);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, retorno.ErroFotoCategoria);
        }

        [Fact]
        public async Task GetAllPlataforma_CategoriaComChave_TrazFotoCategoriaAssinada()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(4, "categorias/4/foto/c.jpg");
            cenario.Adicionar(5, null);

            PaginaVO<ReturnCategoriaPlataformaVO> pagina = await cenario.Servico().GetAllPlataformaAsync(new FiltroCategoriaPlataformaVO());

            ReturnCategoriaPlataformaVO comFoto = pagina.Itens.Single(item => item.IdCategoria == 4);
            ReturnCategoriaPlataformaVO semFoto = pagina.Itens.Single(item => item.IdCategoria == 5);
            Assert.NotNull(comFoto.FotoCategoria);
            Assert.Null(semFoto.FotoCategoria);
        }

        [Fact]
        public async Task GetAllPlataforma_AssinaturaFalhando_Responde200ComErroSoNoItemComFoto()
        {
            Cenario cenario = new Cenario();
            cenario.Adicionar(4, "categorias/4/foto/c.jpg");
            cenario.Adicionar(5, null);
            cenario.Armazenamento.FalharAssinatura = true;

            PaginaVO<ReturnCategoriaPlataformaVO> pagina = await cenario.Servico().GetAllPlataformaAsync(new FiltroCategoriaPlataformaVO());

            ReturnCategoriaPlataformaVO comFoto = pagina.Itens.Single(item => item.IdCategoria == 4);
            ReturnCategoriaPlataformaVO semFoto = pagina.Itens.Single(item => item.IdCategoria == 5);
            Assert.Null(comFoto.FotoCategoria);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, comFoto.ErroFotoCategoria);
            Assert.Null(semFoto.ErroFotoCategoria);
        }
    }
}
