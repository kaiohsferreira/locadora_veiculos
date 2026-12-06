using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Equipe;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;
using System.Net;
using Xunit;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Prova 12: o tipo do funcionario no banco pela rota real da Equipe. O administrador AUTOVIA cadastra e nasce AUTOVIA; o
    /// administrador de locadora cadastra e nasce LOCADORA; o PUT da Equipe num funcionario AUTOVIA nao muda o tipo.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class ConsultaPlataformaEquipeTipoPgTests
    {
        /// <summary>Rota de cadastro da Equipe.</summary>
        public const string RotaEquipe = "/api/equipe";

        /// <summary>Consulta do tipo e da empresa de um funcionario pelo CPF (so digitos, sem aspas no valor).</summary>
        public const string SqlTipoPorCpf = "SELECT tipo FROM funcionario WHERE cpf = '{0}'";

        /// <summary>Consulta da empresa de um funcionario pelo CPF.</summary>
        public const string SqlEmpresaPorCpf = "SELECT id_empresa FROM funcionario WHERE cpf = '{0}'";

        /// <summary>Consulta do nome de um funcionario pelo CPF.</summary>
        public const string SqlNomePorCpf = "SELECT nome FROM funcionario WHERE cpf = '{0}'";

        /// <summary>Mensagem quando o cadastro pela Equipe nao responde 201.</summary>
        public const string MensagemCadastroNaoCriou = "Cadastro pela Equipe nao respondeu 201: ";

        /// <summary>Mensagem quando o tipo gravado nao e o esperado.</summary>
        public const string MensagemTipoErrado = "Tipo gravado diferente do esperado: ";

        /// <summary>Administrador AUTOVIA cadastra um funcionario pela Equipe: ele nasce AUTOVIA na operadora.</summary>
        [FatoPostgres]
        public async Task AdministradorAutovia_CadastraPelaEquipe_NasceAutovia()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string cpfNovo = CenarioConsultaPlataformaSemente.CpfValido(30);

            using HttpResponseMessage criado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaEquipe, token, CorpoNovo(cenario, cpfNovo, "Novo Equipe Autovia", "prova12.autovia"));
            Assert.True(criado.StatusCode == HttpStatusCode.Created, MensagemCadastroNaoCriou + (int)criado.StatusCode + " " + await criado.Content.ReadAsStringAsync());

            string? tipo = await cenario.ConsultarEscalarAsync<string>(string.Format(CultureInfo.InvariantCulture, SqlTipoPorCpf, cpfNovo));
            Assert.True(tipo == nameof(TipoFuncionario.AUTOVIA), MensagemTipoErrado + "esperado " + nameof(TipoFuncionario.AUTOVIA) + ", gravado " + tipo);

            long? empresa = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlEmpresaPorCpf, cpfNovo));
            Assert.True(empresa == dados.Operadora.IdEmpresa, "Funcionario AUTOVIA criado fora da operadora: " + empresa);
        }

        /// <summary>Administrador de locadora (A) cadastra um funcionario: ele nasce LOCADORA na propria locadora.</summary>
        [FatoPostgres]
        public async Task AdministradorDeLocadora_CadastraPelaEquipe_NasceLocadora()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfAdminA, Semente.SenhaDeTeste);
            string cpfNovo = CenarioConsultaPlataformaSemente.CpfValido(31);

            using HttpResponseMessage criado = await ClienteHttp.EnviarAsync(http, HttpMethod.Post, RotaEquipe, token, CorpoNovo(cenario, cpfNovo, "Novo Atendente A", "prova12.locadora"));
            Assert.True(criado.StatusCode == HttpStatusCode.Created, MensagemCadastroNaoCriou + (int)criado.StatusCode + " " + await criado.Content.ReadAsStringAsync());

            string? tipo = await cenario.ConsultarEscalarAsync<string>(string.Format(CultureInfo.InvariantCulture, SqlTipoPorCpf, cpfNovo));
            Assert.True(tipo == nameof(TipoFuncionario.LOCADORA), MensagemTipoErrado + "esperado " + nameof(TipoFuncionario.LOCADORA) + ", gravado " + tipo);

            long? empresa = await cenario.ConsultarEscalarAsync<long>(string.Format(CultureInfo.InvariantCulture, SqlEmpresaPorCpf, cpfNovo));
            Assert.True(empresa == dados.A.IdEmpresa, "Funcionario de locadora criado fora da locadora A: " + empresa);
        }

        /// <summary>PUT da Equipe num funcionario AUTOVIA: o nome muda, o tipo continua AUTOVIA.</summary>
        [FatoPostgres]
        public async Task PutDaEquipe_NoFuncionarioAutovia_NaoMudaOTipo()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(ConsultaPlataformaListasPgTests.MomentoDoCenario);
            CenarioConsultaPlataforma dados = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, dados.CpfEquipeAdmin, Semente.SenhaDeTeste);
            string nomeNovo = "Equipe Outro Cargo Renomeado";

            FuncionarioVO corpo = new FuncionarioVO
            {
                Nome = nomeNovo,
                Cpf = dados.CpfEquipeOutroCargo,
                Matricula = "PROVA12-PUT",
                Email = "prova12.put@autovia.test",
                DataAdmissao = DateOnly.FromDateTime(ConsultaPlataformaListasPgTests.MomentoDoCenario),
                Cargo = CenarioConsultaPlataformaSemente.CargoEquipeOutroCargo
            };
            using HttpResponseMessage atualizado = await ClienteHttp.EnviarAsync(http, HttpMethod.Put, RotaEquipe + "/" + dados.IdEquipeOutroCargo.ToString(CultureInfo.InvariantCulture), token, corpo);
            Assert.True(atualizado.StatusCode == HttpStatusCode.NoContent, "PUT da Equipe nao respondeu 204: " + (int)atualizado.StatusCode + " " + await atualizado.Content.ReadAsStringAsync());

            string? nome = await cenario.ConsultarEscalarAsync<string>(string.Format(CultureInfo.InvariantCulture, SqlNomePorCpf, dados.CpfEquipeOutroCargo));
            Assert.True(nome == nomeNovo, "PUT nao gravou o nome: " + nome);

            string? tipo = await cenario.ConsultarEscalarAsync<string>(string.Format(CultureInfo.InvariantCulture, SqlTipoPorCpf, dados.CpfEquipeOutroCargo));
            Assert.True(tipo == nameof(TipoFuncionario.AUTOVIA), MensagemTipoErrado + "depois do PUT, esperado " + nameof(TipoFuncionario.AUTOVIA) + ", gravado " + tipo);
        }

        /// <summary>Corpo do cadastro: CPF e matricula proprios do teste, senha inicial do cenario, cargo ATENDENTE.</summary>
        private static FuncionarioVO CorpoNovo(CenarioPostgres cenario, string cpf, string nome, string prefixoEmail)
        {
            return new FuncionarioVO
            {
                Nome = nome,
                Cpf = cpf,
                Matricula = "M" + cpf,
                Email = prefixoEmail + "@autovia.test",
                DataAdmissao = DateOnly.FromDateTime(cenario.Relogio.Agora),
                Cargo = CargoFuncionario.ATENDENTE,
                SenhaInicial = Semente.SenhaDeTeste
            };
        }
    }
}
