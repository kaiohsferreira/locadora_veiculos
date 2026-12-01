using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;

namespace AutoVia.Tests.Unicidade
{
    /// <summary>
    /// Testes do UnicidadeUsuarioService (e-mail unico entre cliente e funcionario de qualquer locadora): normalizacao,
    /// as DUAS consultas sempre (sem atalho), falha do banco com log e relancamento, e o e-mail fora do log.
    /// Usa os repositorios em memoria e o log em memoria.
    /// </summary>
    public class UnicidadeUsuarioServiceTests
    {
        private const string EmailTeste = "maria.silva@exemplo.com";
        private const string EmailTesteComMaiusculas = "  MARIA.Silva@EXEMPLO.com ";
        private const string CpfFuncionario = "52998224725";
        private const string CpfCliente = "12345678909";
        private const int EmpresaDeOutraLocadora = 2;

        [Fact]
        public async Task EmailDeClienteAtivo_EstaEmUso()
        {
            FakeClienteRepository clientes = new FakeClienteRepository();
            clientes.Adicionar(CriarCliente(EmailTeste));
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, new FakeEmpresaRepository(), new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.True(emUso);
        }

        [Fact]
        public async Task EmailDeFuncionarioAtivoDeOutraLocadora_EstaEmUso()
        {
            FakeEmpresaRepository empresas = new FakeEmpresaRepository();
            empresas.AdicionarFuncionario(CriarFuncionario(EmailTeste, CpfFuncionario, EmpresaDeOutraLocadora));
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(new FakeClienteRepository(), empresas, new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.True(emUso);
        }

        /// <summary>Decisao U3 (Kaio): funcionario desativado pela equipe (Ativo falso, DisabledAt nulo) continua segurando o e-mail.</summary>
        [Fact]
        public async Task FuncionarioInativoComDisabledAtNulo_AindaSegura_OEmail()
        {
            FakeEmpresaRepository empresas = new FakeEmpresaRepository();
            Funcionario inativo = CriarFuncionario(EmailTeste, CpfFuncionario, EmpresaDeOutraLocadora);
            inativo.Ativo = false;
            empresas.AdicionarFuncionario(inativo);
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(new FakeClienteRepository(), empresas, new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.True(emUso);
        }

        [Fact]
        public async Task MaiusculasEBordas_CasamNasDuasFontes()
        {
            FakeClienteRepository clientes = new FakeClienteRepository();
            clientes.Adicionar(CriarCliente(EmailTeste));
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, new FakeEmpresaRepository(), new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTesteComMaiusculas);

            Assert.True(emUso);
        }

        [Fact]
        public async Task EmailLivre_NaoEstaEmUso()
        {
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(new FakeClienteRepository(), new FakeEmpresaRepository(), new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.False(emUso);
        }

        [Fact]
        public async Task EmailVazioDepoisDeAparado_RespondeFalseSemConsultar()
        {
            FakeClienteRepository clientes = new FakeClienteRepository();
            FakeEmpresaRepository empresas = new FakeEmpresaRepository();
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, empresas, new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync("   ");

            Assert.False(emUso);
            Assert.Equal(0, clientes.ConsultasDeExistencia);
            Assert.Equal(0, empresas.ConsultasDeEmailDeFuncionario);
        }

        [Fact]
        public async Task ClienteEncontrado_MesmoAssim_ConsultaOFuncionario()
        {
            FakeClienteRepository clientes = new FakeClienteRepository();
            clientes.Adicionar(CriarCliente(EmailTeste));
            FakeEmpresaRepository empresas = new FakeEmpresaRepository();
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, empresas, new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.True(emUso);
            Assert.Equal(1, clientes.ConsultasDeExistencia);
            Assert.Equal(1, empresas.ConsultasDeEmailDeFuncionario);
        }

        [Fact]
        public async Task FuncionarioEncontrado_MesmoAssim_ConsultaOClienteQueVemDepois()
        {
            FakeClienteRepository clientes = new FakeClienteRepository();
            FakeEmpresaRepository empresas = new FakeEmpresaRepository();
            empresas.AdicionarFuncionario(CriarFuncionario(EmailTeste, CpfFuncionario, EmpresaDeOutraLocadora));
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, empresas, new FakeLogService());

            bool emUso = await servico.EmailEmUsoAsync(EmailTeste);

            Assert.True(emUso);
            Assert.Equal(1, clientes.ConsultasDeExistencia);
            Assert.Equal(1, empresas.ConsultasDeEmailDeFuncionario);
        }

        [Fact]
        public async Task FalhaNaConsultaDeCliente_RegistraNoLogRelancaESemOEmail()
        {
            FakeClienteRepository clientes = new FakeClienteRepository { ExcecaoAoConsultarExistencia = new InvalidOperationException("falha simulada") };
            FakeLogService log = new FakeLogService();
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(clientes, new FakeEmpresaRepository(), log);

            InvalidOperationException excecao = await Assert.ThrowsAsync<InvalidOperationException>(() => servico.EmailEmUsoAsync(EmailTesteComMaiusculas));

            Assert.Equal("falha simulada", excecao.Message);
            List<string> entradas = log.Snapshot();
            Assert.Contains(entradas, entrada => entrada.Contains(ConstantsMessage.ErroConsultarUnicidadeEmail, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, entrada => entrada.Contains(EmailTeste, StringComparison.OrdinalIgnoreCase));
        }

        [Fact]
        public async Task FalhaNaConsultaDeFuncionario_RegistraNoLogRelancaESemOEmail()
        {
            FakeEmpresaRepository empresas = new FakeEmpresaRepository { ExcecaoAoConsultar = new InvalidOperationException("falha simulada") };
            FakeLogService log = new FakeLogService();
            UnicidadeUsuarioService servico = new UnicidadeUsuarioService(new FakeClienteRepository(), empresas, log);

            await Assert.ThrowsAsync<InvalidOperationException>(() => servico.EmailEmUsoAsync(EmailTeste));

            List<string> entradas = log.Snapshot();
            Assert.Contains(entradas, entrada => entrada.Contains(ConstantsMessage.ErroConsultarUnicidadeEmail, StringComparison.Ordinal));
            Assert.DoesNotContain(entradas, entrada => entrada.Contains(EmailTeste, StringComparison.OrdinalIgnoreCase));
        }

        private static Cliente CriarCliente(string email)
        {
            Cliente cliente = new Cliente
            {
                Nome = "Maria Silva",
                Cpf = CpfCliente,
                DataNascimento = new DateOnly(1990, 5, 20),
                Email = email,
                Telefone = "11987654321",
                CnhNumero = "12345678901",
                CnhCategoria = CategoriaCnh.B,
                CnhValidade = new DateOnly(2031, 1, 1),
                StatusCadastro = StatusCadastroCliente.PENDENTE
            };

            return cliente;
        }

        private static Funcionario CriarFuncionario(string? email, string cpf, int idEmpresa)
        {
            Funcionario funcionario = new Funcionario
            {
                Nome = "Vendedor de outra locadora",
                Cpf = cpf,
                Matricula = "B-009",
                Cargo = CargoFuncionario.VENDEDOR,
                Email = email,
                DataAdmissao = new DateOnly(2024, 1, 1),
                Ativo = true,
                IdEmpresa = idEmpresa
            };

            return funcionario;
        }
    }
}
