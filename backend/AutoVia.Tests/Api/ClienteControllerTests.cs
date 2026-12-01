using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.ClienteLocadora;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Logging.Abstractions;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes do ClienteController chamado direto (sem servidor HTTP): 200 na listagem e na
    /// consulta, 201 com CreatedAtAction apontando para GetById, propagacao de 404 e 409 para
    /// o ErrorHandlingMiddleware, e a checagem por reflexao das politicas de cada rota
    /// (Insert anonimo; GetAll e GetById exigem a politica de funcionario).
    /// </summary>
    public class ClienteControllerTests
    {
        private const string CpfA = "12345678909";
        private const string CnhA = "12345678901";
        private const string SenhaTeste = "senha1234";
        private const int EmpresaDoContexto = 1;
        private const int EmpresaOutra = 2;

        [Fact]
        public async Task GetAll_DevolveOkComPaginaSoDeAtivosDaEmpresaDoContexto()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente ana = CriarCliente("Ana", "11111111111", "CNH001", StatusCadastroCliente.PENDENTE);
            Cliente bruno = CriarCliente("Bruno", "22222222222", "CNH002", StatusCadastroCliente.APROVADO);
            Cliente desativado = CriarCliente("Carla", "33333333333", "CNH003", StatusCadastroCliente.PENDENTE);
            desativado.Disable();
            AdicionarVinculado(repositorio, ana);
            AdicionarVinculado(repositorio, bruno);
            AdicionarVinculado(repositorio, desativado);
            ClienteController controller = CriarController(repositorio);

            IActionResult resultado = await controller.GetAll(new ClienteFiltroVO { Pagina = 1, TamanhoPagina = 20 });

            OkObjectResult ok = Assert.IsType<OkObjectResult>(resultado);
            PaginaVO<ReturnClienteVO> pagina = Assert.IsType<PaginaVO<ReturnClienteVO>>(ok.Value);
            Assert.Equal(2, pagina.Total);
            Assert.Equal(new List<string> { "Ana", "Bruno" }, pagina.Itens.Select(x => x.Nome).ToList());
        }

        [Fact]
        public async Task GetById_ClienteAtivo_DevolveOkComOCliente()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente ativo = CriarCliente("Maria", CpfA, CnhA, StatusCadastroCliente.PENDENTE);
            AdicionarVinculado(repositorio, ativo);
            ClienteController controller = CriarController(repositorio);

            IActionResult resultado = await controller.GetById(ativo.IdCliente);

            OkObjectResult ok = Assert.IsType<OkObjectResult>(resultado);
            ReturnClienteVO cliente = Assert.IsType<ReturnClienteVO>(ok.Value);
            Assert.Equal(ativo.IdCliente, cliente.IdCliente);
            Assert.Equal("123.456.789-09", cliente.CpfStr);
        }

        [Fact]
        public async Task GetById_IdInexistente_PropagaNaoEncontrada()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            ClienteController controller = CriarController(repositorio);

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => controller.GetById(99));

            Assert.Equal(ConstantsMessage.ErroClienteNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task GetById_ClienteDesativado_PropagaNaoEncontrada()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente desativado = CriarCliente("Diego", CpfA, CnhA, StatusCadastroCliente.PENDENTE);
            desativado.Disable();
            AdicionarVinculado(repositorio, desativado);
            ClienteController controller = CriarController(repositorio);

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => controller.GetById(desativado.IdCliente));

            Assert.Equal(ConstantsMessage.ErroClienteNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task GetById_ClienteDeOutraLocadora_PropagaNaoEncontradaComAMesmaMensagem()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente deOutra = CriarCliente("Elisa", CpfA, CnhA, StatusCadastroCliente.APROVADO);
            repositorio.Adicionar(deOutra);
            repositorio.VincularAEmpresa(deOutra.IdCliente, EmpresaOutra);
            ClienteController controller = CriarController(repositorio);

            NotFoundException excecao = await Assert.ThrowsAsync<NotFoundException>(() => controller.GetById(deOutra.IdCliente));

            Assert.Equal(ConstantsMessage.ErroClienteNaoEncontrada, excecao.Message);
        }

        [Fact]
        public async Task Insert_Valido_DevolveCreatedAtApontandoParaGetById()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            ClienteController controller = CriarController(repositorio);

            IActionResult resultado = await controller.Insert(CriarVOValido());

            CreatedAtActionResult criado = Assert.IsType<CreatedAtActionResult>(resultado);
            Assert.Equal(StatusCodes.Status201Created, criado.StatusCode);
            Assert.Equal(nameof(ClienteController.GetById), criado.ActionName);
            ReturnClienteVO valor = Assert.IsType<ReturnClienteVO>(criado.Value);
            Assert.Equal(StatusCadastroCliente.PENDENTE, valor.StatusCadastro);
            object? idRota = criado.RouteValues?["id"];
            Assert.Equal(valor.IdCliente, Convert.ToInt32(idRota));
        }

        [Fact]
        public async Task Insert_CpfDeClienteAtivo_PropagaCpfDuplicado()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            repositorio.Adicionar(CriarCliente("Existente", CpfA, "CNH999", StatusCadastroCliente.APROVADO));
            ClienteController controller = CriarController(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => controller.Insert(CriarVOValido()));

            Assert.Equal(ConstantsMessage.ErroClienteCpfDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Insert_CnhDeClienteAtivo_PropagaCnhDuplicada()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            repositorio.Adicionar(CriarCliente("Existente", "98765432100", CnhA, StatusCadastroCliente.PENDENTE));
            ClienteController controller = CriarController(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => controller.Insert(CriarVOValido()));

            Assert.Equal(ConstantsMessage.ErroClienteCnhDuplicada, excecao.Message);
        }

        [Fact]
        public async Task Insert_EmailDeClienteAtivo_PropagaEmailDuplicado()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            Cliente existente = CriarCliente("Existente", "98765432100", "CNH998", StatusCadastroCliente.APROVADO);
            existente.Email = "maria.silva@exemplo.com";
            repositorio.Adicionar(existente);
            ClienteController controller = CriarController(repositorio);

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => controller.Insert(CriarVOValido()));

            Assert.Equal(ConstantsMessage.ErroClienteEmailDuplicado, excecao.Message);
        }

        [Fact]
        public async Task VerificarCadastro_CpfDeClienteAtivo_DevolveOkComExisteVerdadeiro()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            repositorio.Adicionar(CriarCliente("Maria", CpfA, CnhA, StatusCadastroCliente.PENDENTE));
            ClienteController controller = CriarController(repositorio);
            VerificarCadastroVO vo = new VerificarCadastroVO { Campo = CampoVerificacaoCadastro.CPF, Valor = "123.456.789-09" };

            IActionResult resultado = await controller.VerificarCadastro(vo);

            OkObjectResult ok = Assert.IsType<OkObjectResult>(resultado);
            ReturnVerificacaoCadastroVO corpo = Assert.IsType<ReturnVerificacaoCadastroVO>(ok.Value);
            Assert.True(corpo.Existe);
        }

        [Fact]
        public async Task VerificarCadastro_CnhLivre_DevolveOkComExisteFalso()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            ClienteController controller = CriarController(repositorio);
            VerificarCadastroVO vo = new VerificarCadastroVO { Campo = CampoVerificacaoCadastro.CNH, Valor = CnhA };

            IActionResult resultado = await controller.VerificarCadastro(vo);

            OkObjectResult ok = Assert.IsType<OkObjectResult>(resultado);
            ReturnVerificacaoCadastroVO corpo = Assert.IsType<ReturnVerificacaoCadastroVO>(ok.Value);
            Assert.False(corpo.Existe);
        }

        [Fact]
        public void VerificarCadastro_EhRotaAnonimaComPoliticaPropriaDeLimite()
        {
            MethodInfo metodo = ObterMetodo(nameof(ClienteController.VerificarCadastro));

            Assert.NotNull(metodo.GetCustomAttribute<AllowAnonymousAttribute>());
            Assert.Null(metodo.GetCustomAttribute<AuthorizeAttribute>());
            EnableRateLimitingAttribute? limite = metodo.GetCustomAttribute<EnableRateLimitingAttribute>();
            Assert.NotNull(limite);
            Assert.Equal(ConstantsValues.PoliticaLimiteVerificacaoCadastro, limite.PolicyName);
            Assert.NotEqual(ConstantsValues.PoliticaLimitePublico, limite.PolicyName);
        }

        [Fact]
        public void VerificarCadastro_NaoGravaCacheENaoAceitaCorpoAcimaDoTeto()
        {
            MethodInfo metodo = ObterMetodo(nameof(ClienteController.VerificarCadastro));

            ResponseCacheAttribute? cache = metodo.GetCustomAttribute<ResponseCacheAttribute>();
            RequestSizeLimitAttribute? tamanho = metodo.GetCustomAttribute<RequestSizeLimitAttribute>();

            Assert.NotNull(cache);
            Assert.True(cache.NoStore);
            Assert.Equal(ResponseCacheLocation.None, cache.Location);
            Assert.NotNull(tamanho);
            IRequestSizeLimitMetadata metadadoTamanho = tamanho;
            Assert.Equal<long?>(ConstantsValues.TamanhoMaximoCorpoVerificacaoCadastro, metadadoTamanho.MaxRequestBodySize);
        }

        [Fact]
        public void Insert_EhRotaAnonima_SemPoliticaDeAutorizacao()
        {
            MethodInfo metodo = ObterMetodo(nameof(ClienteController.Insert));

            Assert.NotNull(metodo.GetCustomAttribute<AllowAnonymousAttribute>());
            Assert.Null(metodo.GetCustomAttribute<AuthorizeAttribute>());
        }

        [Fact]
        public void GetAllEGetById_ExigemAPoliticaDeFuncionario()
        {
            MethodInfo listagem = ObterMetodo(nameof(ClienteController.GetAll));
            MethodInfo consulta = ObterMetodo(nameof(ClienteController.GetById));

            AuthorizeAttribute? autorizacaoListagem = listagem.GetCustomAttribute<AuthorizeAttribute>();
            AuthorizeAttribute? autorizacaoConsulta = consulta.GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacaoListagem);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacaoListagem.Policy);
            Assert.NotNull(autorizacaoConsulta);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacaoConsulta.Policy);
            Assert.Null(listagem.GetCustomAttribute<AllowAnonymousAttribute>());
            Assert.Null(consulta.GetCustomAttribute<AllowAnonymousAttribute>());
        }

        [Fact]
        public void Controller_TemRotaApiClientes()
        {
            RouteAttribute? rota = typeof(ClienteController).GetCustomAttribute<RouteAttribute>();

            Assert.NotNull(rota);
            Assert.Equal("api/clientes", rota.Template);
        }

        private static MethodInfo ObterMetodo(string nome)
        {
            MethodInfo? metodo = typeof(ClienteController).GetMethod(nome, BindingFlags.Public | BindingFlags.Instance);

            Assert.NotNull(metodo);

            return metodo;
        }

        private static ClienteVO CriarVOValido()
        {
            ClienteVO vo = new ClienteVO
            {
                Nome = "Maria da Silva",
                Cpf = CpfA,
                DataNascimento = new DateOnly(1990, 5, 20),
                Email = "maria.silva@exemplo.com",
                Telefone = "11987654321",
                CnhNumero = CnhA,
                CnhCategoria = CategoriaCnh.B,
                CnhValidade = DateOnly.FromDateTime(DateTime.Now).AddYears(3),
                Senha = SenhaTeste
            };

            return vo;
        }

        private static Cliente CriarCliente(string nome, string cpf, string cnh, StatusCadastroCliente status)
        {
            Cliente cliente = new Cliente
            {
                Nome = nome,
                Cpf = cpf,
                DataNascimento = new DateOnly(1980, 1, 1),
                Email = "existente@exemplo.com",
                Telefone = "11911112222",
                CnhNumero = cnh,
                CnhCategoria = CategoriaCnh.B,
                CnhValidade = new DateOnly(2031, 1, 1),
                StatusCadastro = status
            };

            return cliente;
        }

        /// <summary>Adiciona o cliente ao repositorio ja vinculado a empresa do contexto do teste (reserva, locacao ou venda nela).</summary>
        private static void AdicionarVinculado(FakeClienteRepository repositorio, Cliente cliente)
        {
            repositorio.Adicionar(cliente);
            repositorio.VincularAEmpresa(cliente.IdCliente, EmpresaDoContexto);
        }

        private static ClienteController CriarController(FakeClienteRepository repositorio)
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<ClienteProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            FakeLogService logService = new FakeLogService();
            IContextoEmpresa contextoEmpresa = ContextoEmpresaDeTeste.Criar(EmpresaDoContexto);
            IUnicidadeUsuarioService unicidade = new UnicidadeUsuarioService(repositorio, new FakeEmpresaRepository(), logService);
            ClienteService servico = new ClienteService(repositorio, unicidade, new FakeSenhaHasher(), mapper, logService, contextoEmpresa);
            FakeClienteLocadoraRepository repositorioLocadora = new FakeClienteLocadoraRepository(contextoEmpresa, new ArmazenamentoClienteLocadora());
            ClienteLocadoraService servicoLocadora = new ClienteLocadoraService(repositorioLocadora, contextoEmpresa, new FakeRelogio(DateTime.Now), mapper, logService, new ClientesOptions());
            ClienteController controller = new ClienteController(servico, servicoLocadora, logService);

            return controller;
        }
    }
}
