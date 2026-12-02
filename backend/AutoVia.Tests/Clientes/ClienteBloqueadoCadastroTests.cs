using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using AutoMapper;
using Microsoft.Extensions.Logging.Abstractions;
using System.Text.Json;

namespace AutoVia.Tests.Clientes
{
    /// <summary>
    /// Cliente bloqueado segue ocupando CPF e e-mail no cadastro (409), e o campo ativo que o corpo do cadastro traga e ignorado:
    /// o cliente novo nasce ativo, porque o ClienteVO nao tem o campo e o Ignore do ClienteProfile barra o mapeamento.
    /// </summary>
    public class ClienteBloqueadoCadastroTests
    {
        private const string CpfBloqueado = "12345678909";
        private const string EmailBloqueado = "bloqueado.cadastro@exemplo.com";
        private const string CnhNumero = "98765432100";

        private static IMapper CriarMapper()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<ClienteProfile>(), NullLoggerFactory.Instance);

            return configuracao.CreateMapper();
        }

        private static ClienteVO CriarVO(string cpf, string email)
        {
            return new ClienteVO
            {
                Nome = "Cadastro Novo",
                Cpf = cpf,
                DataNascimento = new DateOnly(1990, 1, 1),
                Email = email,
                Telefone = "11999999999",
                CnhNumero = CnhNumero,
                CnhCategoria = CategoriaCnh.B,
                CnhValidade = new DateOnly(2035, 1, 1),
                Senha = "senha1234"
            };
        }

        private static ClienteService CriarServico(FakeClienteRepository repositorio, FakeLogService log)
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(1, CargoFuncionario.ATENDENTE, false);
            IUnicidadeUsuarioService unicidade = new UnicidadeUsuarioService(repositorio, new FakeEmpresaRepository(), log);

            return new ClienteService(repositorio, unicidade, new FakeSenhaHasher(), CriarMapper(), log, contexto);
        }

        private static Cliente CriarBloqueado()
        {
            return new Cliente { Nome = "Bloqueado", Cpf = CpfBloqueado, Email = EmailBloqueado, StatusCadastro = StatusCadastroCliente.APROVADO, Ativo = false };
        }

        [Fact]
        public async Task Cadastro_ComCpfDeClienteBloqueado_LancaCpfDuplicado()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            repositorio.Adicionar(CriarBloqueado());
            ClienteService servico = CriarServico(repositorio, new FakeLogService());

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(CriarVO(CpfBloqueado, "outro.cadastro@exemplo.com")));

            Assert.Equal(ConstantsMessage.ErroClienteCpfDuplicado, excecao.Message);
        }

        [Fact]
        public async Task Cadastro_ComEmailDeClienteBloqueado_LancaEmailDuplicado()
        {
            FakeClienteRepository repositorio = new FakeClienteRepository();
            repositorio.Adicionar(CriarBloqueado());
            ClienteService servico = CriarServico(repositorio, new FakeLogService());

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(() => servico.InsertAsync(CriarVO("39053344705", EmailBloqueado)));

            Assert.Equal(ConstantsMessage.ErroClienteEmailDuplicado, excecao.Message);
        }

        [Fact]
        public void MapeamentoDeEntrada_ClienteComAtivoFalseNoCorpo_CriaClienteAtivo()
        {
            ClienteVO vo = JsonSerializer.Deserialize<ClienteVO>(
                "{\"nome\":\"Cadastro Novo\",\"cpf\":\"12345678909\",\"ativo\":false}",
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

            Cliente cliente = CriarMapper().Map<Cliente>(vo);

            Assert.True(cliente.Ativo);
        }
    }
}
