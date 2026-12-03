using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Infrastructure.Repositories;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Linq.Expressions;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Lista branca dos tipos Linha (propriedades EXATAS) e varredura do SELECT gerado por cada projecao: so as
    /// colunas da lista, nenhuma coluna ou tabela de cliente, funcionario, pagamento, contrato, vistoria, avaria, sinistro, multa
    /// e cobranca extra, placa so no detalhe, colunas ambiguas conferidas pela tabela de origem, conjunto EXATO de tabela.coluna
    /// de cada SELECT e nenhum SUM (nas duas bases de repositorio).
    /// </summary>
    public class PlataformaLinhasSemColunaDemaisTests
    {
        private const string NomeBaseReservas = "ConsultaReservasParaPlataforma";
        private const string NomeBaseLocacoes = "ConsultaLocacoesParaPlataforma";
        private const string NomeBaseVendas = "ConsultaVendasParaPlataforma";
        private const string NomeBasePropostas = "ConsultaPropostasParaPlataforma";

        /// <summary>Lista branca: propriedades publicas EXATAS de cada tipo Linha. Propriedade nova reprova ate esta lista ser atualizada.</summary>
        private static readonly Dictionary<Type, string[]> ListaBranca = new Dictionary<Type, string[]>
        {
            {
                typeof(PlataformaReservaLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdReserva", "DataReserva", "DataRetiradaPrevista", "DataDevolucaoPrevista",
                    "NomeCategoria", "Situacao", "ValorEstimado"
                }
            },
            {
                typeof(PlataformaReservaDetalheLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdReserva", "DataReserva", "DataRetiradaPrevista", "DataDevolucaoPrevista",
                    "NomeCategoria", "Situacao", "ValorEstimado", "AnoModelo", "Cor", "Placa"
                }
            },
            {
                typeof(PlataformaLocacaoLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdLocacao", "IdReserva", "DataRetirada", "DataDevolucaoPrevista",
                    "DataDevolucaoEfetiva", "Situacao", "ValorDiaria", "ValorTotal"
                }
            },
            {
                typeof(PlataformaLocacaoDetalheLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdLocacao", "IdReserva", "DataRetirada", "DataDevolucaoPrevista",
                    "DataDevolucaoEfetiva", "Situacao", "ValorDiaria", "ValorTotal", "AnoModelo", "Cor", "Placa",
                    "KmSaida", "KmChegada"
                }
            },
            {
                typeof(PlataformaLocacaoOriginadaLinha),
                new[] { "IdLocacao", "Situacao", "DataRetirada", "DataDevolucaoPrevista" }
            },
            {
                typeof(PlataformaVendaLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdVenda", "AnoModelo", "DataVenda", "FormaPagamento", "StatusDocumentacao", "ValorVenda"
                }
            },
            {
                typeof(PlataformaVendaDetalheLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdVenda", "AnoModelo", "DataVenda", "FormaPagamento", "StatusDocumentacao", "ValorVenda",
                    "Placa", "Cor", "StatusVeiculo"
                }
            },
            {
                typeof(PlataformaPropostaLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdPropostaCompra", "AnoModelo", "DataProposta", "Situacao", "ValorVenda", "ValorEntrada",
                    "NumeroParcelas", "ValorParcela"
                }
            },
            {
                typeof(PlataformaPropostaDetalheLinha),
                new[]
                {
                    "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo",
                    "ModeloVeiculo", "IdPropostaCompra", "AnoModelo", "DataProposta", "Situacao", "ValorVenda", "ValorEntrada",
                    "NumeroParcelas", "ValorParcela", "Placa", "Cor", "ValorUltimaParcela", "StatusVeiculo"
                }
            },
            {
                typeof(PlataformaLocadoraOpcaoLinha),
                new[] { "IdLocadora", "NomeFantasia", "Cidade", "Uf", "Ativo" }
            }
        };

        /// <summary>Tabelas que nunca entram numa projecao (FROM ou JOIN, nome exato).</summary>
        private static readonly string[] TabelasProibidas =
        {
            "cliente", "cliente_documento", "cliente_locadora", "funcionario", "pagamento", "contrato_locacao", "vistoria",
            "avaria", "sinistro", "sinistro_historico", "cobranca_extra", "apuracao_cobranca_extra",
            "configuracao_cobranca_extra", "redefinicao_senha"
        };

        /// <summary>Colunas de nome ambiguo: no SELECT tem de vir qualificadas pelo alias da tabela de origem.</summary>
        private static readonly string[] ColunasAmbiguas = { "ativo", "nome", "status" };

        /// <summary>Placa e quilometragem so nos tipos de detalhe.</summary>
        private static readonly string[] ColunasSoNoDetalhe = { "placa", "km_saida", "km_chegada" };

        /// <summary>Projecoes de detalhe (as unicas que podem levar placa e quilometragem).</summary>
        private static readonly Type[] TiposDeDetalhe =
        {
            typeof(PlataformaReservaDetalheLinha),
            typeof(PlataformaLocacaoDetalheLinha),
            typeof(PlataformaVendaDetalheLinha),
            typeof(PlataformaPropostaDetalheLinha)
        };

        private static readonly DbContextOptions<AutoViaDbContext> Opcoes = new DbContextOptionsBuilder<AutoViaDbContext>()
            .UseNpgsql("Host=localhost;Database=autovia_modelo_teste")
            .Options;

        public static IEnumerable<object[]> TiposDeProjecao()
        {
            yield return new object[] { typeof(PlataformaReservaLinha) };
            yield return new object[] { typeof(PlataformaReservaDetalheLinha) };
            yield return new object[] { typeof(PlataformaLocacaoLinha) };
            yield return new object[] { typeof(PlataformaLocacaoDetalheLinha) };
            yield return new object[] { typeof(PlataformaLocacaoOriginadaLinha) };
            yield return new object[] { typeof(PlataformaVendaLinha) };
            yield return new object[] { typeof(PlataformaVendaDetalheLinha) };
            yield return new object[] { typeof(PlataformaPropostaLinha) };
            yield return new object[] { typeof(PlataformaPropostaDetalheLinha) };
            yield return new object[] { typeof(PlataformaLocadoraOpcaoLinha) };
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void ListaBranca_EExataPorTipo(Type tipo)
        {
            string[] esperado = ListaBranca[tipo];
            string[] real = PropriedadesPublicasIncludosHerancas(tipo).Select(propriedade => propriedade.Name).ToArray();

            Assert.Equal(esperado.OrderBy(nome => nome, StringComparer.Ordinal).ToArray(), real.OrderBy(nome => nome, StringComparer.Ordinal).ToArray());
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void Select_TemSoAsColunasDaListaBranca(Type tipo)
        {
            string select = SelectDaProjecao(tipo);
            int colunas = ContarColunasDoSelect(select);

            Assert.Equal(ListaBranca[tipo].Length, colunas);
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void Select_NaoTemColunaNemTabelaProibida(Type tipo)
        {
            string sql = SqlDaProjecao(tipo);
            List<string> achados = new List<string>();

            foreach (string coluna in ColunasProibidasPlataforma.Encontradas(sql))
            {
                achados.Add("coluna " + coluna);
            }

            foreach (string tabela in TabelasProibidas)
            {
                if (Regex.IsMatch(sql, "(FROM|JOIN)\\s+\"?" + Regex.Escape(tabela) + "\"?(\\s|$)", RegexOptions.IgnoreCase | RegexOptions.Multiline))
                {
                    achados.Add("tabela " + tabela);
                }
            }

            Assert.Empty(achados);
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void Placa_eKm_SoNosDetalhes(Type tipo)
        {
            string sql = SqlDaProjecao(tipo);
            bool ehDetalhe = TiposDeDetalhe.Contains(tipo);
            List<string> achados = new List<string>();

            foreach (string coluna in ColunasSoNoDetalhe)
            {
                if (!ehDetalhe && Regex.IsMatch(sql, "(?<![a-z0-9_])" + coluna + "(?![a-z0-9_])", RegexOptions.IgnoreCase))
                {
                    achados.Add(coluna);
                }
            }

            Assert.Empty(achados);
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void ColunasAmbiguas_SaoQualificadasPeloAlias(Type tipo)
        {
            string select = SelectDaProjecao(tipo);

            Assert.Empty(ColunasAmbiguasSemAlias(select));
        }

        /// <summary>Nomes ambiguos (ativo, nome, status) soltos no texto do SELECT. Sem alias de tabela (nem e."nome") nao conta, e o
        /// apelido depois de AS (AS nome, AS "Nome") nao conta, porque e so o nome de saida.</summary>
        public static List<string> ColunasAmbiguasSemAlias(string select)
        {
            string semApelidos = Regex.Replace(select, "\\bas\\s+\"?[a-z_0-9]+\"?", " ", RegexOptions.IgnoreCase);
            List<string> achados = new List<string>();

            foreach (string coluna in ColunasAmbiguas)
            {
                if (Regex.IsMatch(semApelidos, "(?<![a-z0-9_.\"])\"?" + coluna + "\"?(?![a-z0-9_])", RegexOptions.IgnoreCase))
                {
                    achados.Add(coluna);
                }
            }

            return achados;
        }

        [Theory]
        [InlineData("nome", true)]
        [InlineData("\"nome\"", true)]
        [InlineData("status", true)]
        [InlineData("\"status\"", true)]
        [InlineData("ativo", true)]
        [InlineData("\"ativo\"", true)]
        [InlineData("e.nome", false)]
        [InlineData("e.\"nome\"", false)]
        [InlineData("e.\"status\"", false)]
        [InlineData("e.ativo", false)]
        [InlineData("e.nome AS \"Nome\"", false)]
        [InlineData("e.nome AS nome", false)]
        [InlineData("e.ativo AS \"Ativo\"", false)]
        [InlineData("AS nome", false)]
        [InlineData("AS \"Status\"", false)]
        public void ColunasAmbiguas_TrechoSolto_PegoSoSemAlias(string trecho, bool deveSerPego)
        {
            List<string> achados = ColunasAmbiguasSemAlias("select " + trecho);

            Assert.Equal(deveSerPego, achados.Count > 0);
        }

        [Theory]
        [InlineData("x.senha_hash")]
        [InlineData("x.cnh_numero")]
        [InlineData("x.pix_copia_e_cola")]
        [InlineData("v.nome_comprador")]
        [InlineData("x.pix_chave")]
        [InlineData("v.documento_cliente")]
        [InlineData("c.numero_rg")]
        [InlineData("p.\"celular\"")]
        [InlineData("l.nome_motorista")]
        [InlineData("u.id_usuario")]
        [InlineData("t.id_transacao_gateway")]
        [InlineData("s.versao_token")]
        [InlineData("x.rgemissor")]
        [InlineData("x.rg2")]
        public void ColunasProibidas_TrechoComNomeProibido_EPego(string trecho)
        {
            Assert.NotEmpty(ColunasProibidasPlataforma.Encontradas(trecho));
        }

        /// <summary>Nomes que so contem "rg" no meio de outra palavra (cargo, carga_horaria, margem, org) nao sao pegos.</summary>
        [Theory]
        [InlineData("x.cargo")]
        [InlineData("x.carga_horaria")]
        [InlineData("x.margem")]
        [InlineData("x.org")]
        public void ColunasProibidas_RgNoMeioDeOutraPalavra_NaoPegaOutrasPalavras(string trecho)
        {
            Assert.Empty(ColunasProibidasPlataforma.Encontradas(trecho));
        }

        /// <summary>O nome proibido e achado como trecho, nao so como token inteiro: "senha" dentro de "senha_hash" conta.</summary>
        [Fact]
        public void ColunasProibidas_ContemPeloTrecho_NaoSoPeloToken()
        {
            Assert.Contains("senha", ColunasProibidasPlataforma.Encontradas("x.senha_hash"));
        }

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void Sql_NaoTemSoma(Type tipo)
        {
            Assert.DoesNotMatch("sum\\s*\\(", SqlDaProjecao(tipo).ToLowerInvariant());
        }

        /// <summary>Guarda de soma em reais no codigo dos dois repositorios de plataforma: nenhum Sum( no arquivo (lido pelo caminho deste teste).</summary>
        [Theory]
        [InlineData("PlataformaAluguelRepository.cs")]
        [InlineData("PlataformaVendaRepository.cs")]
        [InlineData("PlataformaVisaoGeralRepository.cs")]
        [InlineData("PlataformaLocadoraRepository.cs")]
        public void Repositorio_NaoTemSum(string nomeArquivo)
        {
            string diretorio = Path.GetDirectoryName(CaminhoDesteArquivo())!;
            string arquivo = Path.GetFullPath(Path.Combine(diretorio, "..", "..", "AutoVia.Infrastructure", "Repositories", nomeArquivo));

            Assert.True(File.Exists(arquivo));
            Assert.DoesNotContain("Sum(", File.ReadAllText(arquivo));
        }

        /// <summary>Conjunto EXATO de colunas (tabela.coluna) de cada projecao, escrito a mao a partir do repositorio.</summary>
        private static readonly Dictionary<Type, string[]> ColunasEsperadas = new Dictionary<Type, string[]>
        {
            {
                typeof(PlataformaReservaLinha),
                new[]
                {
                    "categoria.nome", "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "reserva.data_devolucao_prevista",
                    "reserva.data_reserva", "reserva.data_retirada_prevista", "reserva.id_reserva", "reserva.status", "reserva.valor_estimado",
                    "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo"
                }
            },
            {
                typeof(PlataformaReservaDetalheLinha),
                new[]
                {
                    "categoria.nome", "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "reserva.data_devolucao_prevista",
                    "reserva.data_reserva", "reserva.data_retirada_prevista", "reserva.id_reserva", "reserva.status", "reserva.valor_estimado",
                    "veiculo.ano_modelo", "veiculo.cor", "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo", "veiculo.placa"
                }
            },
            {
                typeof(PlataformaLocacaoLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "locacao.data_devolucao_efetiva",
                    "locacao.data_devolucao_prevista", "locacao.data_retirada", "locacao.id_locacao", "locacao.id_reserva", "locacao.status",
                    "locacao.valor_diaria", "locacao.valor_total", "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo"
                }
            },
            {
                typeof(PlataformaLocacaoDetalheLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "locacao.data_devolucao_efetiva",
                    "locacao.data_devolucao_prevista", "locacao.data_retirada", "locacao.id_locacao", "locacao.id_reserva", "locacao.km_chegada",
                    "locacao.km_saida", "locacao.status", "locacao.valor_diaria", "locacao.valor_total", "veiculo.ano_modelo", "veiculo.cor",
                    "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo", "veiculo.placa"
                }
            },
            {
                typeof(PlataformaLocacaoOriginadaLinha),
                new[] { "locacao.data_devolucao_prevista", "locacao.data_retirada", "locacao.id_locacao", "locacao.status" }
            },
            {
                typeof(PlataformaVendaLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "veiculo.ano_modelo", "veiculo.id_empresa",
                    "veiculo.marca", "veiculo.modelo", "venda.data_venda", "venda.forma_pagamento", "venda.id_venda",
                    "venda.status_documentacao", "venda.valor_venda"
                }
            },
            {
                typeof(PlataformaVendaDetalheLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "veiculo.ano_modelo", "veiculo.cor",
                    "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo", "veiculo.placa", "veiculo.status", "venda.data_venda",
                    "venda.forma_pagamento", "venda.id_venda", "venda.status_documentacao", "venda.valor_venda"
                }
            },
            {
                typeof(PlataformaPropostaLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "proposta_compra.created_at",
                    "proposta_compra.id_proposta_compra", "proposta_compra.numero_parcelas", "proposta_compra.status",
                    "proposta_compra.valor_entrada", "proposta_compra.valor_parcela", "proposta_compra.valor_venda",
                    "veiculo.ano_modelo", "veiculo.id_empresa", "veiculo.marca", "veiculo.modelo"
                }
            },
            {
                typeof(PlataformaPropostaDetalheLinha),
                new[]
                {
                    "empresa.ativo", "empresa.cidade", "empresa.nome_fantasia", "empresa.uf", "proposta_compra.created_at",
                    "proposta_compra.id_proposta_compra", "proposta_compra.numero_parcelas", "proposta_compra.status",
                    "proposta_compra.valor_entrada", "proposta_compra.valor_parcela", "proposta_compra.valor_ultima_parcela",
                    "proposta_compra.valor_venda", "veiculo.ano_modelo", "veiculo.cor", "veiculo.id_empresa", "veiculo.marca",
                    "veiculo.modelo", "veiculo.placa", "veiculo.status"
                }
            },
            {
                typeof(PlataformaLocadoraOpcaoLinha),
                new[] { "empresa.ativo", "empresa.cidade", "empresa.id_empresa", "empresa.nome_fantasia", "empresa.uf" }
            }
        };

        [Theory]
        [MemberData(nameof(TiposDeProjecao))]
        public void Select_TemExatamenteAsColunasEsperadas_ComAliasResolvidoPelaTabela(Type tipo)
        {
            string sql = SqlDaProjecao(tipo);
            string select = SelectDaProjecao(tipo);
            Dictionary<string, string> tabelaDoAlias = new Dictionary<string, string>();

            foreach (Match origem in Regex.Matches(sql, "(?:from|join)\\s+([a-z_]+)\\s+as\\s+([a-z_0-9]+)"))
            {
                tabelaDoAlias[origem.Groups[2].Value] = origem.Groups[1].Value;
            }

            List<string> reais = new List<string>();

            foreach (Match referencia in Regex.Matches(select, "\\b([a-z_0-9]+)\\.([a-z_]+)\\b"))
            {
                string alias = referencia.Groups[1].Value;
                Assert.True(tabelaDoAlias.ContainsKey(alias), "alias sem tabela no FROM/JOIN: " + alias);
                string par = tabelaDoAlias[alias] + "." + referencia.Groups[2].Value;

                if (!reais.Contains(par))
                {
                    reais.Add(par);
                }
            }

            reais.Sort(StringComparer.Ordinal);
            List<string> esperado = ColunasEsperadas[tipo].OrderBy(coluna => coluna, StringComparer.Ordinal).ToList();

            Assert.Equal(esperado, reais);
        }

        /// <summary>Caminho deste arquivo de codigo (preenchido pelo compilador).</summary>
        private static string CaminhoDesteArquivo([CallerFilePath] string caminho = "")
        {
            return caminho;
        }

        private static string SqlDaProjecao(Type tipo)
        {
            using AutoViaDbContext db = CriarDb();
            PlataformaAluguelRepository repositorio = new PlataformaAluguelRepository(db, new FakeLogService());

            if (tipo == typeof(PlataformaReservaLinha))
            {
                return SqlDaProjecao<Reserva, PlataformaReservaLinha>(NomeBaseReservas, "ProjetarReservaLinha", repositorio);
            }

            if (tipo == typeof(PlataformaReservaDetalheLinha))
            {
                return SqlDaProjecao<Reserva, PlataformaReservaDetalheLinha>(NomeBaseReservas, "ProjetarReservaDetalhe", repositorio);
            }

            if (tipo == typeof(PlataformaLocacaoLinha))
            {
                return SqlDaProjecao<Locacao, PlataformaLocacaoLinha>(NomeBaseLocacoes, "ProjetarLocacaoLinha", repositorio);
            }

            if (tipo == typeof(PlataformaLocacaoDetalheLinha))
            {
                return SqlDaProjecao<Locacao, PlataformaLocacaoDetalheLinha>(NomeBaseLocacoes, "ProjetarLocacaoDetalhe", repositorio);
            }

            if (tipo == typeof(PlataformaVendaLinha) || tipo == typeof(PlataformaVendaDetalheLinha))
            {
                using AutoViaDbContext dbVenda = CriarDb();
                PlataformaVendaRepository repositorioVenda = new PlataformaVendaRepository(dbVenda, new FakeLogService());

                return tipo == typeof(PlataformaVendaLinha)
                    ? SqlDaProjecaoVenda<Venda, PlataformaVendaLinha>(NomeBaseVendas, "ProjetarVendaLinha", repositorioVenda)
                    : SqlDaProjecaoVenda<Venda, PlataformaVendaDetalheLinha>(NomeBaseVendas, "ProjetarVendaDetalhe", repositorioVenda);
            }

            if (tipo == typeof(PlataformaPropostaLinha) || tipo == typeof(PlataformaPropostaDetalheLinha))
            {
                using AutoViaDbContext dbProposta = CriarDb();
                PlataformaVendaRepository repositorioProposta = new PlataformaVendaRepository(dbProposta, new FakeLogService());

                return tipo == typeof(PlataformaPropostaLinha)
                    ? SqlDaProjecaoVenda<PropostaCompra, PlataformaPropostaLinha>(NomeBasePropostas, "ProjetarPropostaLinha", repositorioProposta)
                    : SqlDaProjecaoVenda<PropostaCompra, PlataformaPropostaDetalheLinha>(NomeBasePropostas, "ProjetarPropostaDetalhe", repositorioProposta);
            }

            if (tipo == typeof(PlataformaLocadoraOpcaoLinha))
            {
                using AutoViaDbContext dbLocadora = CriarDb();
                PlataformaLocadoraRepository repositorioLocadora = new PlataformaLocadoraRepository(dbLocadora, new FakeLogService());

                return SqlDaProjecaoOpcoes(repositorioLocadora);
            }

            return SqlDaProjecao<Locacao, PlataformaLocacaoOriginadaLinha>(NomeBaseLocacoes, "ProjetarLocacaoOriginada", repositorio);
        }

        /// <summary>Consulta de opcoes do repositorio de locadoras (ja projetada no banco) -> SQL, em minusculas.</summary>
        private static string SqlDaProjecaoOpcoes(PlataformaLocadoraRepository repositorio)
        {
            MethodInfo metodoOpcoes = typeof(PlataformaLocadoraRepository).GetMethod("ConsultaOpcoes", BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<PlataformaLocadoraOpcaoLinha> consulta = (IQueryable<PlataformaLocadoraOpcaoLinha>)metodoOpcoes.Invoke(repositorio, new object[] { 1 })!;

            return consulta.ToQueryString().ToLowerInvariant();
        }

        /// <summary>Base privada -> projecao privada (a mesma que o publico usa no Select) -> SQL, em minusculas (aluguel).</summary>
        private static string SqlDaProjecao<TEntidade, TResultado>(string nomeBase, string nomeProjecao, PlataformaAluguelRepository repositorio) where TEntidade : class
        {
            MethodInfo metodoBase = typeof(PlataformaAluguelRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consultaBase = (IQueryable<TEntidade>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoProjecao = typeof(PlataformaAluguelRepository).GetMethod(nomeProjecao, BindingFlags.NonPublic | BindingFlags.Static)!;
            Expression<Func<TEntidade, TResultado>> projecao = (Expression<Func<TEntidade, TResultado>>)metodoProjecao.Invoke(null, new object[0])!;
            IQueryable<TResultado> consulta = consultaBase.Select(projecao);

            return consulta.ToQueryString().ToLowerInvariant();
        }

        /// <summary>Base privada -> projecao privada do repositorio de vendas -> SQL, em minusculas (venda e proposta).</summary>
        private static string SqlDaProjecaoVenda<TEntidade, TResultado>(string nomeBase, string nomeProjecao, PlataformaVendaRepository repositorio) where TEntidade : class
        {
            MethodInfo metodoBase = typeof(PlataformaVendaRepository).GetMethod(nomeBase, BindingFlags.NonPublic | BindingFlags.Instance)!;
            IQueryable<TEntidade> consultaBase = (IQueryable<TEntidade>)metodoBase.Invoke(repositorio, new object[0])!;
            MethodInfo metodoProjecao = typeof(PlataformaVendaRepository).GetMethod(nomeProjecao, BindingFlags.NonPublic | BindingFlags.Static)!;
            Expression<Func<TEntidade, TResultado>> projecao = (Expression<Func<TEntidade, TResultado>>)metodoProjecao.Invoke(null, new object[0])!;
            IQueryable<TResultado> consulta = consultaBase.Select(projecao);

            return consulta.ToQueryString().ToLowerInvariant();
        }

        /// <summary>Trecho entre SELECT e o primeiro FROM da projecao.</summary>
        private static string SelectDaProjecao(Type tipo)
        {
            string sql = SqlDaProjecao(tipo);
            int inicio = sql.IndexOf("select ", StringComparison.Ordinal) + "select ".Length;
            int fim = sql.IndexOf("\nfrom ", StringComparison.Ordinal);

            return sql.Substring(inicio, fim - inicio);
        }

        /// <summary>Conta as colunas do SELECT: virgulas fora de parenteses mais uma.</summary>
        private static int ContarColunasDoSelect(string select)
        {
            int profundidade = 0;
            int virgulas = 0;

            foreach (char caractere in select)
            {
                if (caractere == '(')
                {
                    profundidade++;
                }
                else if (caractere == ')')
                {
                    profundidade--;
                }
                else if (caractere == ',' && profundidade == 0)
                {
                    virgulas++;
                }
            }

            return virgulas + 1;
        }

        private static AutoViaDbContext CriarDb()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());

            return new AutoViaDbContext(Opcoes, contexto);
        }

        private static List<PropertyInfo> PropriedadesPublicasIncludosHerancas(Type tipo)
        {
            List<PropertyInfo> propriedades = new List<PropertyInfo>();

            for (Type atual = tipo; atual != null && atual != typeof(object); atual = atual.BaseType!)
            {
                propriedades.AddRange(atual.GetProperties(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly));
            }

            return propriedades;
        }
    }
}
