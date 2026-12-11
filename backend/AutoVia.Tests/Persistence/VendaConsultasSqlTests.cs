using AutoVia.Communication.Enums;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Persistence
{
    /// <summary>
    /// Consultas do VendaRepository traduzidas pelo EF sem banco (ToQueryString). Prova: (1) a listagem de negociacoes passa
    /// pelo filtro "Empresa" (pelo veiculo), so entra proposta enviada ou aceita e a etapa filtra o estagio da documentacao;
    /// (2) a trava do veiculo tem FOR UPDATE, disabled_at nulo, id do veiculo e id da locadora como PARAMETROS, com o valor
    /// conferido, e o filtro "Empresa" ligado; (3) a trava da locadora tem FOR NO KEY UPDATE, disabled_at nulo e o id do
    /// contexto como parametro, sem o filtro (a tabela nao tem filtro global); (4) a consulta da capa filtra a locadora, os ids
    /// e a foto ativa. NAO prova o resultado no PostgreSQL.
    /// </summary>
    public class VendaConsultasSqlTests
    {
        private const int EmpresaDoTeste = 4242;
        private const int IdVeiculoDoTeste = 8;
        private const string ParametroEmpresa = "ef_filter__IdEmpresaContexto";
        private const string DisabledAtNulo = "disabled_at IS NULL";
        private const string PredicadoDaTravaDoVeiculoNoSql = @"id_veiculo = @(\w+) AND id_empresa = @(\w+) AND disabled_at IS NULL FOR UPDATE";
        private const string PredicadoDaTravaDaEmpresaNoSql = @"id_empresa = @(\w+) AND disabled_at IS NULL FOR NO KEY UPDATE";

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        private static VendaRepository CriarRepositorio(out AutoViaDbContext db)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(EmpresaDoTeste, 9, CargoFuncionario.ATENDENTE, false);
            db = new AutoViaDbContext(Opcoes, contexto);

            return new VendaRepository(db, new FakeLogService());
        }

        /// <summary>Contexto sem empresa definida (fail-closed: o id da locadora fica zero, e o filtro tambem).</summary>
        private static VendaRepository CriarRepositorioSemContexto(out AutoViaDbContext db)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            db = new AutoViaDbContext(Opcoes, contexto);

            return new VendaRepository(db, new FakeLogService());
        }

        /// <summary>Valor do parametro no cabecalho do ToQueryString ("-- @nome='valor'" para o filtro e "-- nome='valor'" para o SQL bruto).</summary>
        private static string ValorDoParametro(string sql, string nome)
        {
            Match valor = Regex.Match(sql, @"-- @?" + Regex.Escape(nome) + @"='([^']*)'");

            Assert.True(valor.Success, $"O parametro {nome} deveria aparecer no ToQueryString: {sql}");

            return valor.Groups[1].Value;
        }

        private static void ContemNoSql(string sql, string trecho)
        {
            Assert.True(sql.Contains(trecho), $"Trecho \"{trecho}\" nao encontrado no SQL: {sql}");
        }

        /// <summary>D3 (30/11/2026): a duplicidade da nota compara em maiusculas no banco (UPPER), para pegar a nota antiga gravada em minusculas.</summary>
        [Fact]
        public void NotaFiscalRepetida_ComparaEmMaiusculasNoBanco()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaVendasComNotaFiscal("NF-1").ToQueryString();

                ContemNoSql(sql, "upper(v.numero_nota_fiscal)");
                ContemNoSql(sql, DisabledAtNulo);
            }
        }

        [Fact]
        public void Negociacoes_TemOFiltroDaLocadoraNaPropostaENaVenda()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaNegociacoes(null).ToQueryString();

                ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                ContemNoSql(sql, "FROM proposta_compra");
                ContemNoSql(sql, "FROM venda");
                ContemNoSql(sql, "'ENVIADA'");
                ContemNoSql(sql, "'ACEITA'");
                Assert.True(sql.Split("id_empresa = @" + ParametroEmpresa).Length >= 3, "Proposta e venda deveriam ter o filtro da locadora: " + sql);
            }
        }

        [Fact]
        public void Negociacoes_EtapaEmTransferencia_FiltraOEstagioDaVenda()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaNegociacoes(EtapaNegociacaoVenda.EM_TRANSFERENCIA).ToQueryString();

                ContemNoSql(sql, "status_documentacao");
                ContemNoSql(sql, "EM_TRANSFERENCIA");
            }
        }

        /// <summary>As cinco contagens do resumo usam a mesma consulta nomeada da lista: cada etapa (e a aba Todas) leva o filtro da locadora.</summary>
        [Fact]
        public void Contagens_CadaEtapaTemOFiltroDaLocadoraComAMesmaBaseDaLista()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                List<EtapaNegociacaoVenda?> etapas = new List<EtapaNegociacaoVenda?>
                {
                    null,
                    EtapaNegociacaoVenda.PROPOSTA_ENVIADA,
                    EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE,
                    EtapaNegociacaoVenda.EM_TRANSFERENCIA,
                    EtapaNegociacaoVenda.CONCLUIDA
                };

                foreach (EtapaNegociacaoVenda? etapa in etapas)
                {
                    string sql = repositorio.ConsultaNegociacoes(etapa).ToQueryString();

                    ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                    ContemNoSql(sql, "FROM proposta_compra");
                    Assert.True(sql.Split("id_empresa = @" + ParametroEmpresa).Length >= 3, "Proposta e venda deveriam ter o filtro da locadora na contagem: " + sql);
                }
            }
        }

        [Fact]
        public void Negociacoes_AProjecaoComVeiculoClienteEVendedorTraduzParaSql()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.Projetar(repositorio.ConsultaNegociacoes(null)).ToQueryString();

                ContemNoSql(sql, "placa");
                ContemNoSql(sql, "cpf");
                ContemNoSql(sql, "FROM funcionario");
                ContemNoSql(sql, "status_documentacao");
            }
        }

        [Fact]
        public void TravaVeiculo_TemForUpdateDisabledAtEIdVeiculoEIdEmpresaComoParametros()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaTravaVeiculo(IdVeiculoDoTeste).ToQueryString();

                Assert.Matches(PredicadoDaTravaDoVeiculoNoSql, sql);
            }
        }

        [Fact]
        public void TravaVeiculo_ValoresDosParametrosSaoOIdDoVeiculoEODaLocadoraDoContexto()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaTravaVeiculo(IdVeiculoDoTeste).ToQueryString();
                Match casamento = Regex.Match(sql, PredicadoDaTravaDoVeiculoNoSql);

                Assert.True(casamento.Success);
                Assert.Equal(IdVeiculoDoTeste.ToString(), ValorDoParametro(sql, casamento.Groups[1].Value));
                Assert.Equal(EmpresaDoTeste.ToString(), ValorDoParametro(sql, casamento.Groups[2].Value));
            }
        }

        [Fact]
        public void TravaVeiculo_FiltroEmpresaContinuaLigado()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaTravaVeiculo(IdVeiculoDoTeste).ToQueryString();

                Assert.Contains(ParametroEmpresa, sql);
                Assert.Equal(EmpresaDoTeste.ToString(), ValorDoParametro(sql, ParametroEmpresa));
            }
        }

        [Fact]
        public void TravaVeiculo_SemContexto_OFiltroContinuaNoSqlComZero()
        {
            VendaRepository repositorio = CriarRepositorioSemContexto(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaTravaVeiculo(IdVeiculoDoTeste).ToQueryString();

                Assert.Contains(ParametroEmpresa, sql);
                Assert.Equal("0", ValorDoParametro(sql, ParametroEmpresa));
            }
        }

        [Fact]
        public void TravaEmpresa_TemForNoKeyUpdateDisabledAtEOIdDoContextoComoParametro()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaTravaEmpresa(EmpresaDoTeste).ToQueryString();
                Match casamento = Regex.Match(sql, PredicadoDaTravaDaEmpresaNoSql);

                Assert.True(casamento.Success, $"A trava da locadora deveria ter FOR NO KEY UPDATE: {sql}");
                Assert.Equal(EmpresaDoTeste.ToString(), ValorDoParametro(sql, casamento.Groups[1].Value));
                Assert.DoesNotContain(ParametroEmpresa, sql);
                Assert.Contains("FROM empresa", sql);
            }
        }

        [Fact]
        public void NotaFiscalRepetida_TemOFiltroDaLocadoraDisabledAtEANotaComoParametro()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaVendasComNotaFiscal("NF-SQL-42").ToQueryString();
                Match parametroDaNota = Regex.Match(sql, @"upper\(v\.numero_nota_fiscal\) = @(\w+)");

                Assert.True(parametroDaNota.Success, $"A nota fiscal deveria ser comparada em maiusculas com um parametro (Z6, 30/11/2026): {sql}");
                Assert.Equal("NF-SQL-42", ValorDoParametro(sql, parametroDaNota.Groups[1].Value));
                Assert.DoesNotContain("numero_nota_fiscal = 'NF-SQL-42'", sql);
                ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                ContemNoSql(sql, DisabledAtNulo);
                ContemNoSql(sql, "FROM venda");
            }
        }

        /// <summary>
        /// A consulta da capa tem duas tabelas: o veiculo (FROM veiculo, seguido de espaco) e as fotos (FROM veiculo_foto). A
        /// conferencia pede as duas pelo nome exato, sem o apelido que o EF gera, e a janela da foto por ROW_NUMBER.
        /// </summary>
        [Fact]
        public void VeiculosComCapa_TemOFiltroDaLocadoraDisabledAtOsIdsEAFotoAtiva()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaVeiculosComCapa(new List<int> { IdVeiculoDoTeste }).ToQueryString();

                ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                Assert.Matches(@"FROM veiculo\s", sql);
                ContemNoSql(sql, DisabledAtNulo);
                Assert.Matches(@"FROM veiculo_foto\s", sql);
                ContemNoSql(sql, "ROW_NUMBER() OVER(PARTITION BY");
                ContemNoSql(sql, "id_veiculo");
                Assert.Matches(@"row <= 1", sql);
            }
        }

        /// <summary>
        /// Consulta do resumo "veiculos a venda": filtro da locadora ligado, sem desativados, status DISPONIVEL e com valor de venda.
        /// </summary>
        [Fact]
        public void VeiculosAVenda_TemOFiltroDaLocadoraDisabledAtStatusDisponivelEValorVenda()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaVeiculosAVenda().ToQueryString();

                ContemNoSql(sql, $"{ParametroEmpresa}='{EmpresaDoTeste}'");
                Assert.Matches(@"FROM veiculo\s", sql);
                ContemNoSql(sql, DisabledAtNulo);
                Assert.Matches(@"status = 'DISPONIVEL'", sql);
                ContemNoSql(sql, "valor_venda IS NOT NULL");
            }
        }

        /// <summary>Os ids pedidos chegam ao SQL como lista de parametro (sem texto colado) e o valor do parametro e o id pedido.</summary>
        [Fact]
        public void VeiculosComCapa_PedeOsIdsInformadosPeloParametro()
        {
            VendaRepository repositorio = CriarRepositorio(out AutoViaDbContext db);
            using (db)
            {
                string sql = repositorio.ConsultaVeiculosComCapa(new List<int> { IdVeiculoDoTeste }).ToQueryString();
                Match casamento = Regex.Match(sql, @"id_veiculo = ANY \(@(\w+)\)");

                Assert.True(casamento.Success, $"Os ids deveriam ser um parametro de lista: {sql}");

                Match valorDaLista = Regex.Match(sql, @"-- @" + Regex.Escape(casamento.Groups[1].Value) + @"=\{ ([^}]*) \}");

                Assert.True(valorDaLista.Success, $"O valor da lista de ids deveria aparecer no ToQueryString: {sql}");
                Assert.Equal($"'{IdVeiculoDoTeste}'", valorDaLista.Groups[1].Value.Trim());
            }
        }
    }
}
