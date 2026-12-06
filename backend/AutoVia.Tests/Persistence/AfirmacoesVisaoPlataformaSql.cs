using System.Globalization;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Afirmacao comum do SQL (ToQueryString) da visao da plataforma com a locadora escolhida. O id tem de aparecer no cabecalho
    /// como valor de um parametro (-- @nome='id') e esse MESMO parametro tem de ser comparado com id_empresa no corpo. Alem disso,
    /// o filtro "Empresa" do contexto sai, a operadora fica negada e a locadora desativada fica fora. Um outro parametro com o
    /// mesmo valor nao passa.
    /// </summary>
    public static class AfirmacoesVisaoPlataformaSql
    {
        private const string FiltroDeLocadora = "ef_filter__IdEmpresaContexto";
        private const string PrefixoDoCabecalhoDeParametro = "--";
        private const string ColunaIdEmpresa = "id_empresa";
        private const string MensagemDoCabecalho = "O id da locadora precisa estar no cabecalho do SQL como valor de um parametro.";
        private const string MensagemDaComparacao = "O mesmo parametro precisa ser comparado com id_empresa no corpo do SQL.";
        private const string MensagemDaOperadora = "A operadora precisa estar negada no SQL.";
        private const string MensagemDaDesativacao = "A desativacao da empresa precisa estar no SQL.";

        private static readonly Regex OperadoraNegada = new Regex(@"NOT \(e\d*\.operadora\)");
        private static readonly Regex EmpresaDesativada = new Regex(@"\be\d*\.disabled_at IS NULL");

        /// <summary>
        /// Visao ligada sem locadora: sem o filtro do contexto, operadora negada e locadora desativada fora. Os regex pedem o alias
        /// da empresa (e\d*.operadora e e\d*.disabled_at IS NULL), porque o trecho disabled_at IS NULL sem alias tambem aparece
        /// por causa do soft delete da propria entidade e nao prova a clausula.
        /// </summary>
        public static void AfirmarVisaoSemLocadora(string sql)
        {
            Assert.DoesNotContain(FiltroDeLocadora, sql);
            Assert.True(OperadoraNegada.IsMatch(sql), MensagemDaOperadora);
            Assert.True(EmpresaDesativada.IsMatch(sql), MensagemDaDesativacao);
        }

        /// <summary>Visao ligada com a locadora escolhida: sem o filtro do contexto, id amarrado a id_empresa, operadora negada e desativacao.</summary>
        public static void AfirmarVisaoComLocadora(string sql, int idLocadora)
        {
            string valorDoId = idLocadora.ToString(CultureInfo.InvariantCulture);

            Assert.DoesNotContain(FiltroDeLocadora, sql);

            Match cabecalho = Regex.Match(sql, PrefixoDoCabecalhoDeParametro + @"\s*(@\w+)='" + valorDoId + "'");
            Assert.True(cabecalho.Success, MensagemDoCabecalho);

            string parametro = Regex.Escape(cabecalho.Groups[1].Value);
            bool comparadoComIdEmpresa = Regex.IsMatch(sql, @"\b" + ColunaIdEmpresa + @"\s*=\s*" + parametro + @"\b")
                || Regex.IsMatch(sql, parametro + @"\s*=\s*\w+\." + ColunaIdEmpresa + @"\b");
            Assert.True(comparadoComIdEmpresa, MensagemDaComparacao);

            Assert.True(OperadoraNegada.IsMatch(sql), MensagemDaOperadora);
            Assert.True(EmpresaDesativada.IsMatch(sql), MensagemDaDesativacao);
        }
    }
}
