using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Financeiro;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Net;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Postgres.Unicidade
{
    /// <summary>
    /// E-mail unico entre usuarios da plataforma em PostgreSQL real: a comparacao ignora maiusculas no banco (lower), funcionario
    /// sem e-mail nunca casa, cliente e funcionario desativados nao seguram o e-mail, o cadastro de locadora (responsavel) e a
    /// equipe respondem 409 com e-mail de outro usuario sem gravar nada, a edicao sem mudar o e-mail passa, e o cadastro de
    /// cliente com e-mail de funcionario responde 409.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(ColecaoPostgres.Nome)]
    public class EmailUnicoPgTests
    {
        /// <summary>Rota do cadastro publico de cliente (anonima).</summary>
        public const string RotaClientes = "/api/clientes";

        /// <summary>Rota do cadastro publico de locadora (atras da chave Locadoras:CadastroPublicoHabilitado).</summary>
        public const string RotaEmpresas = "/api/empresas";

        /// <summary>Rota da equipe (criacao e edicao de funcionario).</summary>
        public const string RotaEquipe = "/api/equipe";

        /// <summary>Instante fixo do cenario (sem Kind Local, para o banco aceitar o parametro de data).</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Unspecified);

        /// <summary>CPF de apoio do ADMINISTRADOR da locadora A (sem validacao de digito no login).</summary>
        public const string CpfAdministrador = "00000007001";

        /// <summary>CPF de apoio do ATENDENTE da locadora A (dono do e-mail repetido na edicao).</summary>
        public const string CpfAtendente = "00000007002";

        /// <summary>CPF de apoio do VENDEDOR da locadora B (dono do e-mail gravado em maiusculas).</summary>
        public const string CpfVendedor = "00000007003";

        /// <summary>CPF de apoio do funcionario que fica desativado com e-mail (teste de desativado).</summary>
        public const string CpfFuncionarioDesativado = "00000007004";

        /// <summary>CPF de apoio do funcionario inativo (ativo falso, DisabledAt nulo) que segura o e-mail.</summary>
        public const string CpfFuncionarioInativo = "00000007005";

        /// <summary>CPF do cliente novo do cadastro (livre na semente: nao e de nenhum cliente nem funcionario semeado).</summary>
        public const string CpfClienteNovo = "23233211376";

        /// <summary>CPF do responsavel de uma locadora nova (livre na semente).</summary>
        public const string CpfResponsavelNovo = "89859846758";

        /// <summary>CPF do funcionario novo da equipe (livre na semente).</summary>
        public const string CpfFuncionarioNovo = "99918587091";

        /// <summary>CNPJ valido de uma locadora nova.</summary>
        public const string CnpjNovo = "11444777000161";

        /// <summary>CPF do cliente semeado com e-mail conhecido (dono do e-mail usado no responsavel e na equipe).</summary>
        public const string CpfClienteExistente = "00000009001";

        /// <summary>CPF do cliente semeado que fica desativado (teste de desativado).</summary>
        public const string CpfClienteDesativado = "00000009101";

        /// <summary>E-mail do cliente semeado: a Semente grava "c" + os seis primeiros digitos do CPF + "@exemplo.com".</summary>
        public const string EmailDoClienteExistente = "c000000@exemplo.com";

        /// <summary>E-mail gravado em maiusculas no funcionario (o banco guarda como esta; a consulta deve ignorar a caixa).</summary>
        public const string EmailEmMaiusculas = "Ana.Lima@Exemplo.com";

        /// <summary>Mesmo e-mail, em minusculas, usado pelo cliente novo.</summary>
        public const string EmailEmMinusculas = "ana.lima@exemplo.com";

        /// <summary>Senha valida do cadastro publico (letra maiuscula e numero).</summary>
        public const string SenhaValida = "SenhaForte1";

        /// <summary>CNH do cliente novo (nao segue o padrao "1234567890" + digito da semente).</summary>
        public const string CnhClienteNovo = "55566677788";

        /// <summary>Id do funcionario pelo CPF.</summary>
        public const string SqlIdFuncionarioPorCpf = "SELECT id_funcionario FROM funcionario WHERE cpf = @c";

        /// <summary>Atualiza o e-mail de um funcionario pelo CPF (SQL puro, para preparar o cenario).</summary>
        public const string SqlEmailDoFuncionario = "UPDATE funcionario SET email = @e WHERE cpf = @c";

        /// <summary>Marca um funcionario como desativado (DisabledAt) pelo CPF.</summary>
        public const string SqlDesativarFuncionario = "UPDATE funcionario SET disabled_at = @d WHERE cpf = @c";

        /// <summary>Conta as locadoras gravadas com o CNPJ informado (para provar que o 409 nao gravou nada).</summary>
        public const string SqlContarEmpresaPorCnpj = "SELECT COUNT(*) FROM empresa WHERE cnpj = @c";

        /// <summary>Conta os funcionarios gravados com o CPF informado (para provar que o 409 nao gravou o responsavel ou o funcionario).</summary>
        public const string SqlContarFuncionarioPorCpf = "SELECT COUNT(*) FROM funcionario WHERE cpf = @c";

        /// <summary>Confere a comparacao sem caixa no banco: funcionario com e-mail em maiusculas e cliente novo com o mesmo e-mail em minusculas.</summary>
        [FatoPostgres]
        public async Task EmailDeFuncionarioEmMaiusculas_DaConflitoAoCadastrarClienteEmMinusculas()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfVendedor, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync(SqlEmailDoFuncionario, new NpgsqlParameter("e", EmailEmMaiusculas), new NpgsqlParameter("c", CpfVendedor));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfClienteNovo, EmailEmMinusculas));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroClienteEmailDuplicado, corpo.GetProperty("detail").GetString());
        }

        /// <summary>Funcionario sem e-mail (NULL) nao casa com nenhum cadastro novo: o cliente com o e-mail e gravado (201).</summary>
        [FatoPostgres]
        public async Task FuncionarioComEmailNulo_NaoCasaEClienteEGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfVendedor, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync("UPDATE funcionario SET email = NULL WHERE cpf = @c", new NpgsqlParameter("c", CpfVendedor));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfClienteNovo, EmailEmMinusculas));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        }

        /// <summary>Funcionario desativado (DisabledAt preenchido) com o e-mail nao segura o e-mail: o cliente novo e gravado (201).</summary>
        [FatoPostgres]
        public async Task FuncionarioDesativadoComEmail_NaoSegura_ClienteEGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfFuncionarioDesativado, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync(SqlEmailDoFuncionario, new NpgsqlParameter("e", EmailEmMinusculas), new NpgsqlParameter("c", CpfFuncionarioDesativado));
            await cenario.ExecutarSqlAsync(SqlDesativarFuncionario, new NpgsqlParameter("d", MomentoDoCenario), new NpgsqlParameter("c", CpfFuncionarioDesativado));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfClienteNovo, EmailEmMinusculas));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        }

        /// <summary>
        /// Decisao U3 (Kaio): funcionario INATIVO (ativo = false) com DisabledAt nulo continua segurando o e-mail: o cadastro de cliente
        /// com esse e-mail responde 409 com a mensagem de e-mail.
        /// </summary>
        [FatoPostgres]
        public async Task FuncionarioInativoComDisabledAtNulo_Segura_OEmail_ClienteDa409()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfFuncionarioInativo, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync("UPDATE funcionario SET ativo = @a, email = @e WHERE cpf = @c", new NpgsqlParameter("a", false), new NpgsqlParameter("e", EmailEmMinusculas), new NpgsqlParameter("c", CpfFuncionarioInativo));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfClienteNovo, EmailEmMinusculas));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroClienteEmailDuplicado, corpo.GetProperty("detail").GetString());
        }

        /// <summary>Cliente desativado (DisabledAt preenchido) com o e-mail nao segura o e-mail: o cliente novo e gravado (201).</summary>
        [FatoPostgres]
        public async Task ClienteDesativadoComEmail_NaoSegura_ClienteNovoEGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await Semente.ClienteAprovadoAsync(db, mundo.IdLocadoraA, CpfClienteDesativado, "Cliente Desativado", Semente.HashSenha(hasher), cenario.Relogio.Agora);
            }

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                Cliente clienteDesativado = await db.Clientes.FirstAsync(x => x.Cpf == CpfClienteDesativado);
                clienteDesativado.Disable();
                await db.SaveChangesAsync();
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaClientes, null, CorpoCliente(CpfClienteNovo, EmailDoClienteExistente));

            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        }

        /// <summary>Locadora com o e-mail do responsavel igual ao de um cliente: 409 com a mensagem do responsavel, e nem empresa nem responsavel gravados.</summary>
        [FatoPostgres]
        public async Task EmpresaComEmailDeCliente_Responde409ENadaGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario, cadastroLocadoraHabilitado: true);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await Semente.ClienteAprovadoAsync(db, mundo.IdLocadoraA, CpfClienteExistente, "Cliente Existente", Semente.HashSenha(hasher), cenario.Relogio.Agora);
            }

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaEmpresas, null, CorpoLocadora(EmailDoClienteExistente));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroLocadoraResponsavelEmailDuplicado, corpo.GetProperty("detail").GetString());

            Assert.Equal(0L, await cenario.ConsultarEscalarAsync<long>(SqlContarEmpresaPorCnpj, new NpgsqlParameter("c", CnpjNovo)));
            Assert.Equal(0L, await cenario.ConsultarEscalarAsync<long>(SqlContarFuncionarioPorCpf, new NpgsqlParameter("c", CpfResponsavelNovo)));
        }

        /// <summary>Locadora com o e-mail do responsavel igual ao de um funcionario ativo de outra locadora: 409, nada gravado.</summary>
        [FatoPostgres]
        public async Task EmpresaComEmailDeFuncionario_Responde409ENadaGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario, cadastroLocadoraHabilitado: true);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfVendedor, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync(SqlEmailDoFuncionario, new NpgsqlParameter("e", EmailEmMinusculas), new NpgsqlParameter("c", CpfVendedor));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaEmpresas, null, CorpoLocadora(EmailEmMaiusculas));

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroLocadoraResponsavelEmailDuplicado, corpo.GetProperty("detail").GetString());

            Assert.Equal(0L, await cenario.ConsultarEscalarAsync<long>(SqlContarEmpresaPorCnpj, new NpgsqlParameter("c", CnpjNovo)));
            Assert.Equal(0L, await cenario.ConsultarEscalarAsync<long>(SqlContarFuncionarioPorCpf, new NpgsqlParameter("c", CpfResponsavelNovo)));
        }

        /// <summary>Criar funcionario na equipe com o e-mail de um cliente: 409 com a mensagem da equipe, e o funcionario nao e gravado.</summary>
        [FatoPostgres]
        public async Task EquipeCriarComEmailDeCliente_Responde409ENadaGravado()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                await Semente.ClienteAprovadoAsync(db, mundo.IdLocadoraA, CpfClienteExistente, "Cliente Existente", Semente.HashSenha(hasher), cenario.Relogio.Agora);
            }

            string tokenAdministrador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrador, CargoFuncionario.ADMINISTRADOR);

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaEquipe, tokenAdministrador, new
            {
                nome = "Funcionario Novo",
                cpf = CpfFuncionarioNovo,
                matricula = "MAT-POST-0001",
                email = EmailDoClienteExistente,
                dataAdmissao = "2025-01-01",
                cargo = CargoFuncionario.ATENDENTE.ToString(),
                senhaInicial = SenhaValida
            });

            Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
            JsonElement corpo = await ClienteHttp.LerJsonAsync(resposta);
            Assert.Equal(ConstantsMessage.ErroEquipeEmailDuplicado, corpo.GetProperty("detail").GetString());

            Assert.Equal(0L, await cenario.ConsultarEscalarAsync<long>(SqlContarFuncionarioPorCpf, new NpgsqlParameter("c", CpfFuncionarioNovo)));
        }

        /// <summary>Editar o funcionario sem mudar o e-mail passa, mesmo quando outro funcionario de outra locadora ja tem o mesmo e-mail (conta antiga).</summary>
        [FatoPostgres]
        public async Task EdicaoDeFuncionarioSemMudarOEmail_PassaComEmailRepetidoAntigo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();

            string tokenAdministrador = await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAdministrador, CargoFuncionario.ADMINISTRADOR);
            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraA, CpfAtendente, CargoFuncionario.ATENDENTE);
            await FinanceiroPgTests.CriarEFazerLoginAsync(cenario, http, mundo.IdLocadoraB, CpfVendedor, CargoFuncionario.VENDEDOR);
            await cenario.ExecutarSqlAsync("UPDATE funcionario SET email = @e WHERE cpf IN (@a, @b)", new NpgsqlParameter("e", EmailEmMinusculas), new NpgsqlParameter("a", CpfAtendente), new NpgsqlParameter("b", CpfVendedor));

            int idAtendente = await cenario.ConsultarEscalarAsync<int>(SqlIdFuncionarioPorCpf, new NpgsqlParameter("c", CpfAtendente));

            using HttpResponseMessage resposta = await ClienteHttp.EnviarAsync(http, HttpMethod.Put, RotaEquipe + "/" + idAtendente, tokenAdministrador, new
            {
                nome = "Atendente Teste",
                matricula = "MAT-PUT-0001",
                email = EmailEmMaiusculas,
                dataAdmissao = "2025-01-01",
                cargo = CargoFuncionario.ATENDENTE.ToString()
            });

            Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
        }

        private static object CorpoCliente(string cpf, string email)
        {
            return new
            {
                nome = "Ana Lima",
                cpf,
                dataNascimento = new DateOnly(1990, 5, 20),
                email,
                telefone = "11987654321",
                cnhNumero = CnhClienteNovo,
                cnhCategoria = "B",
                cnhValidade = new DateOnly(2029, 12, 1),
                senha = SenhaValida
            };
        }

        private static object CorpoLocadora(string emailDoResponsavel)
        {
            return new
            {
                razaoSocial = "Nova Locadora Ltda",
                nomeFantasia = "Nova Locadora",
                cnpj = CnpjNovo,
                telefone = "(11) 3456-7890",
                email = "contato@novalocadora.exemplo.com",
                cep = "01234-567",
                logradouro = "Rua das Flores",
                numero = "100",
                bairro = "Centro",
                cidade = "Sao Paulo",
                uf = "SP",
                responsavelNome = "Ana Responsavel",
                responsavelCpf = CpfResponsavelNovo,
                responsavelEmail = emailDoResponsavel,
                senha = SenhaValida,
                aceiteTermos = true
            };
        }
    }
}
