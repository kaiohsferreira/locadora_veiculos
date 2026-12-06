using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using AutoVia.Infrastructure.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Guardas da migration AdicionarTipoFuncionario (tipo AUTOVIA). A promocao so pode atingir administrador ativo e
    /// nao excluido de empresa operadora ativa: o UPDATE da migration e o do script 32 tem o mesmo texto, e o Down
    /// desfaz a constraint e a coluna. Quem vira AUTOVIA no banco real so se prova no PostgreSQL.
    /// </summary>
    public class MigracaoTipoFuncionarioTests
    {
        private const string NomeSolucao = "AutoVia.sln";
        private const string PastaDocs = "docs";
        private const string PastaSql = "sql";
        private const string ArquivoScriptTipo = "32_AdicionarTipoFuncionario.sql";
        private const string PrefixoUpdateTipo = "UPDATE funcionario SET tipo = 'AUTOVIA'";
        private const string SqlEsperadoUpdate = "UPDATE funcionario SET tipo = 'AUTOVIA' WHERE cargo = 'ADMINISTRADOR' AND ativo = TRUE AND disabled_at IS NULL AND id_empresa IN (SELECT id_empresa FROM empresa WHERE operadora = TRUE AND disabled_at IS NULL);";
        private const string TrechoDoFuncionarioAtivo = "cargo = 'ADMINISTRADOR' AND ativo = TRUE AND disabled_at IS NULL AND id_empresa IN";
        private const string TrechoDaOperadoraAtiva = "operadora = TRUE AND disabled_at IS NULL";
        private const string TabelaFuncionario = "funcionario";
        private const string NomeConstraintTipo = "ck_funcionario_tipo";
        private const string NomeColunaTipo = "tipo";

        [Fact]
        public void UpdateDaMigrationExigeAdministradorAtivoNaoExcluidoEOperadoraAtiva()
        {
            AdicionarTipoFuncionario migration = new AdicionarTipoFuncionario();
            SqlOperation atualizacao = Assert.Single(migration.UpOperations.OfType<SqlOperation>());

            Assert.Equal(SqlEsperadoUpdate, atualizacao.Sql);
            Assert.Contains(TrechoDoFuncionarioAtivo, atualizacao.Sql);
            Assert.Contains(TrechoDaOperadoraAtiva, atualizacao.Sql);
        }

        [Fact]
        public void LinhaDoUpdateNoScriptDoBancoEIgualADaMigration()
        {
            AdicionarTipoFuncionario migration = new AdicionarTipoFuncionario();
            string sqlDaMigration = Assert.Single(migration.UpOperations.OfType<SqlOperation>()).Sql;
            string caminhoDoScript = Path.Combine(RaizDoBackend(), PastaDocs, PastaSql, ArquivoScriptTipo);
            Assert.True(File.Exists(caminhoDoScript));

            List<string> atualizacoesNoScript = File.ReadAllLines(caminhoDoScript)
                .Select(linha => linha.Trim())
                .Where(linha => linha.StartsWith(PrefixoUpdateTipo, StringComparison.Ordinal))
                .ToList();

            Assert.Equal(sqlDaMigration, Assert.Single(atualizacoesNoScript));
        }

        [Fact]
        public void DownDerrubaAConstraintETaColunaDoTipo()
        {
            AdicionarTipoFuncionario migration = new AdicionarTipoFuncionario();

            DropCheckConstraintOperation constraint = Assert.Single(migration.DownOperations.OfType<DropCheckConstraintOperation>());
            Assert.Equal(NomeConstraintTipo, constraint.Name);
            Assert.Equal(TabelaFuncionario, constraint.Table);

            DropColumnOperation coluna = Assert.Single(migration.DownOperations.OfType<DropColumnOperation>());
            Assert.Equal(NomeColunaTipo, coluna.Name);
            Assert.Equal(TabelaFuncionario, coluna.Table);
        }

        /// <summary>Raiz do backend: a pasta que contem AutoVia.sln, subindo a partir da pasta de execucao dos testes.</summary>
        private static string RaizDoBackend()
        {
            DirectoryInfo? pasta = new DirectoryInfo(AppContext.BaseDirectory);

            while (pasta != null && !File.Exists(Path.Combine(pasta.FullName, NomeSolucao)))
            {
                pasta = pasta.Parent;
            }

            if (pasta == null)
            {
                throw new InvalidOperationException("Raiz do backend (" + NomeSolucao + ") nao encontrada a partir de " + AppContext.BaseDirectory);
            }

            return pasta.FullName;
        }
    }
}
