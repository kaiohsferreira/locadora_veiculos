using AutoVia.Communication.Enums;
using Npgsql;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Promocao a AUTOVIA feita so por SQL, como em producao (decisao do Kaio: nenhum campo na tela Equipe). Usada pelos testes
    /// que criam o ADMINISTRADOR de uma empresa operadora: a PoliticaOperadora exige o tipo AUTOVIA. Nao promove administrador de locadora.
    /// </summary>
    public static class PromocaoAutovia
    {
        /// <summary>Comando da promocao: a mesma troca de tipo para AUTOVIA, feita por id de um funcionario.</summary>
        public const string SqlPromoverAutovia = "UPDATE funcionario SET tipo = 'AUTOVIA' WHERE id_funcionario = @id";

        /// <summary>Consulta: a empresa informada e a operadora da plataforma.</summary>
        public const string SqlEmpresaEOperadora = "SELECT operadora FROM empresa WHERE id_empresa = @id";

        /// <summary>Nome do parametro de id nos comandos desta classe.</summary>
        public const string NomeParametroId = "id";

        /// <summary>Promove o funcionario a AUTOVIA por SQL.</summary>
        public static async Task PromoverAsync(CenarioPostgres cenario, int idFuncionario)
        {
            await cenario.ExecutarSqlAsync(SqlPromoverAutovia, new NpgsqlParameter(NomeParametroId, idFuncionario));
        }

        /// <summary>Verdadeiro quando o cargo e ADMINISTRADOR e a empresa e a operadora: so esse caso vira AUTOVIA.</summary>
        public static async Task<bool> DeveVirarAutoviaAsync(CenarioPostgres cenario, int idEmpresa, CargoFuncionario cargo)
        {
            if (cargo != CargoFuncionario.ADMINISTRADOR)
            {
                return false;
            }

            bool? operadora = await cenario.ConsultarEscalarAsync<bool>(SqlEmpresaEOperadora, new NpgsqlParameter(NomeParametroId, idEmpresa));

            return operadora == true;
        }
    }
}
