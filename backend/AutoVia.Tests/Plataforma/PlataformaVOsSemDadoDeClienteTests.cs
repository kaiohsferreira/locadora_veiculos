using AutoVia.Api.Controllers;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.RepositoriesInterface;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Contrato de dados da plataforma (VOs de retorno, filtros e tipos Linha), orientado a dados: a tabela de
    /// tipos diz, para cada tipo, se e detalhe, quais decimais pode ter e quais campos so existem no detalhe. Um nome de
    /// propriedade que CONTEM um fragmento proibido (sem caixa) reprova; ids so os permitidos; nenhum decimal fora da lista
    /// fechada; nenhum campo de soma em reais. A unica excecao de nome e FormaPagamento nos tipos de venda (forma, nao dado de pessoa).
    /// </summary>
    public class PlataformaVOsSemDadoDeClienteTests
    {
        /// <summary>Fragmentos que nao podem aparecer no NOME de nenhuma propriedade (comparacao sem caixa). Vem da lista nunca_sai do contrato.</summary>
        private static readonly string[] FragmentosProibidos =
        {
            "Cliente", "Cpf", "Email", "Telefone", "Endereco", "Nascimento", "Cnh", "Senha", "Google", "Sessao",
            "Funcionario", "Vendedor", "Pagamento", "Pix", "Qr", "Caucao", "Contrato", "Assinatura", "Vistoria",
            "Avaria", "Sinistro", "Multa", "Cobranca", "NotaFiscal", "Chassi", "Renavam", "Fornecedor", "Operadora",
            "Soma", "Reais", "Documento", "Transacao", "Assinante", "Hash", "Versao", "Bairro", "Cep", "Comprador"
        };

        /// <summary>
        /// Excecoes NOMEADAS por tipo e propriedade (lista fechada). FormaPagamento contem "Pagamento", mas e a forma da venda
        /// (nao dado de pessoa nem de cobranca), e so existe nos tipos de linha e de detalhe da venda. Nenhuma outra excecao.
        /// </summary>
        private static readonly Dictionary<Type, string[]> ExcecoesDeNome = new Dictionary<Type, string[]>
        {
            { typeof(ReturnPlataformaVendaLinhaVO), new[] { "FormaPagamento" } },
            { typeof(ReturnPlataformaVendaDetalheVO), new[] { "FormaPagamento" } },
            { typeof(PlataformaVendaLinha), new[] { "FormaPagamento" } },
            { typeof(PlataformaVendaDetalheLinha), new[] { "FormaPagamento" } }
        };

        /// <summary>Controllers de api/plataforma que TEM de estar na varredura (rota exata): alugueis, vendas e visao geral.</summary>
        private static readonly string[] RotasObrigatoriasNaVarredura =
        {
            "api/plataforma/alugueis", "api/plataforma/vendas", "api/plataforma/visao-geral"
        };

        /// <summary>Nome da unica acao de PlataformaLocadoraController que entra na varredura (as outras mostram dados da empresa, da fatia 2).</summary>
        private const string AcaoOpcoesDaLocadora = "GetOpcoes";

        /// <summary>Prefixos dos tipos da plataforma que pertencem a fatia de compras (completude: tipo novo com prefixo fora da tabela reprova).</summary>
        private static readonly string[] PrefixosDaFatiaCompras =
        {
            "ReturnPlataformaReserva", "ReturnPlataformaLocacao", "ReturnPlataformaVenda", "ReturnPlataformaProposta",
            "ReturnPlataformaCompra", "ReturnPlataformaVisao", "ReturnPlataformaContagem", "ReturnPlataformaLocadoraOpcao",
            "FiltroPlataformaCompras", "FiltroPlataformaReserva", "FiltroPlataformaLocacao", "FiltroPlataformaVenda",
            "FiltroPlataformaProposta", "FiltroPlataformaVisao"
        };

        /// <summary>Unicos ids que a plataforma expoe: locadora (so no VO de opcao e nas linhas), reserva, locacao, venda e proposta. Nenhum id nos VOs da visao.</summary>
        private static readonly string[] IdsPermitidos =
        {
            "IdLocadora", "IdReserva", "IdLocacao", "IdLocacaoOriginada", "IdVenda", "IdPropostaCompra"
        };

        /// <summary>Campos que so existem nos tipos de detalhe (a lista nunca leva placa, quilometragem).</summary>
        private static readonly string[] CamposSoNoDetalhe = { "Placa", "KmSaida", "KmChegada" };

        /// <summary>Tipos de detalhe (os unicos que podem ter placa, km e os campos do veiculo).</summary>
        private static readonly Type[] TiposDeDetalhe =
        {
            typeof(ReturnPlataformaReservaDetalheVO),
            typeof(ReturnPlataformaLocacaoDetalheVO),
            typeof(PlataformaReservaDetalheLinha),
            typeof(PlataformaLocacaoDetalheLinha),
            typeof(ReturnPlataformaVendaDetalheVO),
            typeof(ReturnPlataformaPropostaDetalheVO),
            typeof(PlataformaVendaDetalheLinha),
            typeof(PlataformaPropostaDetalheLinha)
        };

        /// <summary>Todos os tipos de retorno, filtro e linha da plataforma, com as paginas.</summary>
        private static readonly Type[] TodosOsTipos =
        {
            typeof(ReturnPlataformaCompraLinhaVO),
            typeof(ReturnPlataformaVisaoGeralVO),
            typeof(ReturnPlataformaVisaoAgoraVO),
            typeof(ReturnPlataformaVisaoPeriodoVO),
            typeof(ReturnPlataformaVisaoLocacoesVO),
            typeof(ReturnPlataformaContagemVO<StatusVeiculo>),
            typeof(ReturnPlataformaContagemVO<StatusReserva>),
            typeof(ReturnPlataformaContagemVO<StatusDocumentacaoVenda>),
            typeof(ReturnPlataformaContagemVO<StatusPropostaCompra>),
            typeof(FiltroPlataformaVisaoGeralVO),
            typeof(ReturnPlataformaLocadoraOpcaoVO),
            typeof(ReturnPlataformaLocadoraOpcoesVO),
            typeof(PlataformaLocadoraOpcaoLinha),
            typeof(ReturnPlataformaReservaLinhaVO),
            typeof(ReturnPlataformaReservaDetalheVO),
            typeof(ReturnPlataformaLocacaoLinhaVO),
            typeof(ReturnPlataformaLocacaoDetalheVO),
            typeof(PlataformaReservaLinha),
            typeof(PlataformaReservaDetalheLinha),
            typeof(PlataformaLocacaoLinha),
            typeof(PlataformaLocacaoDetalheLinha),
            typeof(PlataformaLocacaoOriginadaLinha),
            typeof(ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>),
            typeof(ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO>),
            typeof(FiltroPlataformaComprasVO),
            typeof(FiltroPlataformaReservaVO),
            typeof(FiltroPlataformaLocacaoVO),
            typeof(ReturnPlataformaVendaLinhaVO),
            typeof(ReturnPlataformaVendaDetalheVO),
            typeof(ReturnPlataformaPropostaLinhaVO),
            typeof(ReturnPlataformaPropostaDetalheVO),
            typeof(ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO>),
            typeof(ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO>),
            typeof(FiltroPlataformaVendaVO),
            typeof(FiltroPlataformaPropostaVO),
            typeof(PlataformaVendaLinha),
            typeof(PlataformaVendaDetalheLinha),
            typeof(PlataformaPropostaLinha),
            typeof(PlataformaPropostaDetalheLinha)
        };

        /// <summary>Controladores cujos retornos 200 entram na varredura de alcance (alugueis, vendas e visao geral; de locadoras, so GetOpcoes).</summary>
        private static readonly Type[] ControllersDaPlataforma =
        {
            typeof(PlataformaAluguelController),
            typeof(PlataformaVendaController),
            typeof(PlataformaVisaoGeralController),
            typeof(PlataformaLocadoraController)
        };

        public static IEnumerable<object[]> TiposDeRetorno()
        {
            foreach (Type controller in ControllersDaPlataforma)
            {
                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (controller == typeof(PlataformaLocadoraController) && acao.Name != AcaoOpcoesDaLocadora)
                    {
                        continue;
                    }

                    foreach (ProducesResponseTypeAttribute declarado in acao.GetCustomAttributes<ProducesResponseTypeAttribute>())
                    {
                        if (declarado.StatusCode == 200 && declarado.Type != null)
                        {
                            yield return new object[] { declarado.Type };
                        }
                    }
                }
            }
        }

        /// <summary>Todo tipo alcancado a partir de um retorno 200 dos controllers da plataforma (genericos, colecoes e aninhados) tem de estar na tabela.</summary>
        [Fact]
        public void Alcance_TodoTipoAlcancadoDoRetorno200EstaNaTabela()
        {
            List<string> fora = new List<string>();

            foreach (object[] retorno in TiposDeRetorno())
            {
                foreach (Type alcancado in TiposAlcancados((Type)retorno[0]))
                {
                    if (!TodosOsTipos.Contains(alcancado))
                    {
                        fora.Add(alcancado.Name);
                    }
                }
            }

            Assert.Empty(fora.Distinct().ToList());
        }

        /// <summary>Anda pelas propriedades a partir do tipo; para em texto, numero, data, booleano, enum e decimal (que a tabela trata).</summary>
        private static HashSet<Type> TiposAlcancados(Type raiz)
        {
            HashSet<Type> visitados = new HashSet<Type>();
            Visitar(raiz, visitados);

            return visitados;
        }

        private static void Visitar(Type tipo, HashSet<Type> visitados)
        {
            Type tipoSemAnulavel = Nullable.GetUnderlyingType(tipo) ?? tipo;

            if (TipoFolha(tipoSemAnulavel))
            {
                return;
            }

            if (tipoSemAnulavel.IsGenericType)
            {
                foreach (Type argumento in tipoSemAnulavel.GetGenericArguments())
                {
                    Visitar(argumento, visitados);
                }
            }

            if (tipoSemAnulavel.Namespace != null && tipoSemAnulavel.Namespace.StartsWith("System", StringComparison.Ordinal))
            {
                return;
            }

            if (!visitados.Add(tipoSemAnulavel))
            {
                return;
            }

            foreach (PropertyInfo propriedade in tipoSemAnulavel.GetProperties(BindingFlags.Public | BindingFlags.Instance))
            {
                Visitar(propriedade.PropertyType, visitados);
            }
        }

        private static bool TipoFolha(Type tipo)
        {
            return tipo.IsPrimitive || tipo.IsEnum || tipo == typeof(string) || tipo == typeof(decimal) || tipo == typeof(DateTime)
                || tipo == typeof(DateOnly) || tipo == typeof(TimeOnly) || tipo == typeof(TimeSpan) || tipo == typeof(Guid) || tipo == typeof(object);
        }

        /// <summary>Lista FECHADA de decimais por tipo. Qualquer outro decimal (ou double/float) reprova. Tipo ausente = nenhum.</summary>
        private static readonly Dictionary<Type, string[]> DecimaisPermitidos = new Dictionary<Type, string[]>
        {
            { typeof(ReturnPlataformaReservaLinhaVO), new[] { "ValorEstimado" } },
            { typeof(ReturnPlataformaReservaDetalheVO), new[] { "ValorEstimado" } },
            { typeof(ReturnPlataformaLocacaoLinhaVO), new[] { "ValorDiaria", "ValorTotal" } },
            { typeof(ReturnPlataformaLocacaoDetalheVO), new[] { "ValorDiaria", "ValorTotal" } },
            { typeof(PlataformaReservaLinha), new[] { "ValorEstimado" } },
            { typeof(PlataformaReservaDetalheLinha), new[] { "ValorEstimado" } },
            { typeof(PlataformaLocacaoLinha), new[] { "ValorDiaria", "ValorTotal" } },
            { typeof(PlataformaLocacaoDetalheLinha), new[] { "ValorDiaria", "ValorTotal" } },
            { typeof(PlataformaLocacaoOriginadaLinha), new string[0] },
            { typeof(ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>), new string[0] },
            { typeof(ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO>), new string[0] },
            { typeof(FiltroPlataformaComprasVO), new string[0] },
            { typeof(FiltroPlataformaReservaVO), new string[0] },
            { typeof(FiltroPlataformaLocacaoVO), new string[0] },
            { typeof(ReturnPlataformaVendaLinhaVO), new[] { "ValorVenda" } },
            { typeof(ReturnPlataformaVendaDetalheVO), new[] { "ValorVenda" } },
            { typeof(ReturnPlataformaPropostaLinhaVO), new[] { "ValorVenda", "ValorEntrada", "ValorParcela" } },
            { typeof(ReturnPlataformaPropostaDetalheVO), new[] { "ValorVenda", "ValorEntrada", "ValorParcela", "ValorUltimaParcela" } },
            { typeof(ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO>), new string[0] },
            { typeof(ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO>), new string[0] },
            { typeof(FiltroPlataformaVendaVO), new string[0] },
            { typeof(FiltroPlataformaPropostaVO), new string[0] },
            { typeof(PlataformaVendaLinha), new[] { "ValorVenda" } },
            { typeof(PlataformaVendaDetalheLinha), new[] { "ValorVenda" } },
            { typeof(PlataformaPropostaLinha), new[] { "ValorVenda", "ValorEntrada", "ValorParcela" } },
            { typeof(PlataformaPropostaDetalheLinha), new[] { "ValorVenda", "ValorEntrada", "ValorParcela", "ValorUltimaParcela" } },
            { typeof(ReturnPlataformaCompraLinhaVO), new string[0] },
            { typeof(ReturnPlataformaVisaoGeralVO), new string[0] },
            { typeof(ReturnPlataformaVisaoAgoraVO), new string[0] },
            { typeof(ReturnPlataformaVisaoPeriodoVO), new string[0] },
            { typeof(ReturnPlataformaVisaoLocacoesVO), new string[0] },
            { typeof(ReturnPlataformaContagemVO<StatusVeiculo>), new string[0] },
            { typeof(ReturnPlataformaContagemVO<StatusReserva>), new string[0] },
            { typeof(ReturnPlataformaContagemVO<StatusDocumentacaoVenda>), new string[0] },
            { typeof(ReturnPlataformaContagemVO<StatusPropostaCompra>), new string[0] },
            { typeof(FiltroPlataformaVisaoGeralVO), new string[0] },
            { typeof(ReturnPlataformaLocadoraOpcaoVO), new string[0] },
            { typeof(ReturnPlataformaLocadoraOpcoesVO), new string[0] },
            { typeof(PlataformaLocadoraOpcaoLinha), new string[0] }
        };

        public static IEnumerable<object[]> Tipos()
        {
            foreach (Type tipo in TodosOsTipos)
            {
                yield return new object[] { tipo };
            }
        }

        [Theory]
        [MemberData(nameof(Tipos))]
        public void Propriedades_NaoTemFragmentoProibidoNoNome(Type tipo)
        {
            Assert.Empty(ViolacoesDeNome(tipo));
        }

        /// <summary>Nome que CONTEM fragmento proibido (sem caixa), salvo excecao nomeada do proprio tipo.</summary>
        private static List<string> ViolacoesDeNome(Type tipo)
        {
            List<string> violacoes = new List<string>();
            string[] excecoes = ExcecoesDeNome.TryGetValue(tipo, out string[]? nomesExcetuados) ? nomesExcetuados : new string[0];

            foreach (string nome in NomesPublicosIncludosHerancas(tipo))
            {
                if (excecoes.Contains(nome))
                {
                    continue;
                }

                foreach (string fragmento in FragmentosProibidos)
                {
                    if (nome.IndexOf(fragmento, StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        violacoes.Add(tipo.Name + "." + nome + " contem " + fragmento);
                    }
                }
            }

            return violacoes;
        }

        /// <summary>A excecao de FormaPagamento vale so para os quatro tipos nomeados, e cada um tem a propriedade.</summary>
        [Fact]
        public void Excecoes_SaoNomeadasEExistemNoTipo()
        {
            List<string> tipos = ExcecoesDeNome.Keys.Select(tipo => tipo.Name).OrderBy(nome => nome, StringComparer.Ordinal).ToList();

            Assert.Equal(new List<string> { "PlataformaVendaDetalheLinha", "PlataformaVendaLinha", "ReturnPlataformaVendaDetalheVO", "ReturnPlataformaVendaLinhaVO" }, tipos);

            foreach (KeyValuePair<Type, string[]> excecao in ExcecoesDeNome)
            {
                foreach (string nome in excecao.Value)
                {
                    Assert.Contains(nome, NomesPublicosIncludosHerancas(excecao.Key));
                }
            }
        }

        /// <summary>Prova de escopo: a excecao nao vale fora da lista. Tipo de teste com FormaPagamento (nao nomeado) reprova.</summary>
        [Fact]
        public void Excecao_NaoValeParaTipoFora()
        {
            List<string> violacoes = ViolacoesDeNome(typeof(TipoComFormaPagamentoForaDaExcecao));

            Assert.Contains(typeof(TipoComFormaPagamentoForaDaExcecao).Name + ".FormaPagamento contem Pagamento", violacoes);
        }

        /// <summary>Tipo de teste (nao esta em nenhuma tabela) com FormaPagamento: serve so para provar o escopo da excecao.</summary>
        private sealed class TipoComFormaPagamentoForaDaExcecao
        {
            public string FormaPagamento { get; set; } = string.Empty;
        }

        /// <summary>Todo controller de api/plataforma exigido (alugueis e vendas) esta na varredura de alcance.</summary>
        [Fact]
        public void Controllers_OsDaPlataformaExigidosEstaoNaVarredura()
        {
            List<Type> controllers = typeof(PlataformaAluguelController).Assembly.GetTypes()
                .Where(tipo => tipo.IsClass && !tipo.IsAbstract && typeof(ControllerBase).IsAssignableFrom(tipo))
                .ToList();

            foreach (string rota in RotasObrigatoriasNaVarredura)
            {
                List<Type> encontrados = controllers
                    .Where(tipo => tipo.GetCustomAttributes<RouteAttribute>().Any(atributo => atributo.Template == rota))
                    .ToList();

                Assert.Single(encontrados);
                Assert.Contains(encontrados[0], ControllersDaPlataforma);
            }
        }

        /// <summary>Completude: todo tipo publico da fatia de compras (prefixos de PrefixosDaFatiaCompras e tipos Linha) esta na tabela; tipo novo fora dela reprova.</summary>
        [Fact]
        public void Completude_TodoTipoDaFatiaDeComprasEstaNaTabela()
        {
            List<Type> tiposDosAssemblies = new List<Type>();
            tiposDosAssemblies.AddRange(typeof(ReturnPlataformaVisaoGeralVO).Assembly.GetTypes());
            tiposDosAssemblies.AddRange(typeof(PlataformaLocadoraOpcaoLinha).Assembly.GetTypes());

            List<string> fora = tiposDosAssemblies
                .Where(tipo => tipo.IsPublic && !tipo.IsInterface && !tipo.IsGenericTypeDefinition && EhDadoDaPlataforma(tipo) && PertenceAFatiaDeCompras(tipo))
                .Where(tipo => !TodosOsTipos.Contains(tipo))
                .Select(tipo => tipo.Name)
                .Distinct()
                .OrderBy(nome => nome, StringComparer.Ordinal)
                .ToList();

            Assert.Empty(fora);
        }

        /// <summary>Dado da plataforma: VO (ViewObjects) ou tipo Linha (RepositoriesInterface). Validadores e servicos ficam de fora.</summary>
        private static bool EhDadoDaPlataforma(Type tipo)
        {
            string espaco = tipo.Namespace ?? string.Empty;

            return espaco.Contains("ViewObjects", StringComparison.Ordinal) || espaco.Contains("RepositoriesInterface", StringComparison.Ordinal);
        }

        /// <summary>Tipo da fatia de compras: nome com um dos prefixos, ou tipo Linha da plataforma (nome que comeca com Plataforma e termina em Linha).</summary>
        private static bool PertenceAFatiaDeCompras(Type tipo)
        {
            bool porPrefixo = PrefixosDaFatiaCompras.Any(prefixo => tipo.Name.StartsWith(prefixo, StringComparison.Ordinal));
            bool tipoLinha = tipo.Name.StartsWith("Plataforma", StringComparison.Ordinal) && tipo.Name.EndsWith("Linha", StringComparison.Ordinal);

            return porPrefixo || tipoLinha;
        }

        [Theory]
        [MemberData(nameof(Tipos))]
        public void Ids_SoOsPermitidos(Type tipo)
        {
            List<string> ids = NomesPublicosIncludosHerancas(tipo).Where(nome => nome.StartsWith("Id", StringComparison.Ordinal)).ToList();
            List<string> proibidos = ids.Where(nome => !IdsPermitidos.Contains(nome)).ToList();

            Assert.Empty(proibidos);
        }

        [Theory]
        [MemberData(nameof(Tipos))]
        public void Placa_eQuilometragem_SoNoDetalhe(Type tipo)
        {
            List<string> nomes = NomesPublicosIncludosHerancas(tipo);
            List<string> proibidos = nomes.Where(nome => CamposSoNoDetalhe.Contains(nome)).ToList();

            if (!TiposDeDetalhe.Contains(tipo))
            {
                Assert.Empty(proibidos);
            }
        }

        [Theory]
        [MemberData(nameof(Tipos))]
        public void Decimais_SoOsDaListaFechada(Type tipo)
        {
            string[] permitidos = DecimaisPermitidos[tipo];
            List<string> decimais = PropriedadesDecimais(tipo);
            List<string> proibidos = decimais.Where(nome => !permitidos.Contains(nome)).ToList();

            Assert.Empty(proibidos);
        }

        /// <summary>Confere que cada decimal da lista existe de fato (a tabela nao pode ficar com nome velho).</summary>
        [Theory]
        [MemberData(nameof(Tipos))]
        public void Decimais_DaListaExistemNoTipo(Type tipo)
        {
            List<string> decimais = PropriedadesDecimais(tipo);

            foreach (string permitido in DecimaisPermitidos[tipo])
            {
                Assert.Contains(permitido, decimais);
            }
        }

        /// <summary>A placa so existe nos detalhes (reserva, locacao, venda e proposta).</summary>
        [Fact]
        public void Detalhes_TemAPlaca()
        {
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(ReturnPlataformaReservaDetalheVO)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(ReturnPlataformaLocacaoDetalheVO)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(PlataformaReservaDetalheLinha)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(PlataformaLocacaoDetalheLinha)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(ReturnPlataformaVendaDetalheVO)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(ReturnPlataformaPropostaDetalheVO)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(PlataformaVendaDetalheLinha)));
            Assert.Contains("Placa", NomesPublicosIncludosHerancas(typeof(PlataformaPropostaDetalheLinha)));
        }

        /// <summary>Os ids que a lista usa para navegar (locadora, reserva, locacao, venda, proposta) continuam expostos.</summary>
        [Fact]
        public void Linhas_TemOsIdsDeNavegacao()
        {
            List<string> reserva = NomesPublicosIncludosHerancas(typeof(ReturnPlataformaReservaLinhaVO));
            List<string> locacao = NomesPublicosIncludosHerancas(typeof(ReturnPlataformaLocacaoLinhaVO));
            List<string> venda = NomesPublicosIncludosHerancas(typeof(ReturnPlataformaVendaLinhaVO));
            List<string> proposta = NomesPublicosIncludosHerancas(typeof(ReturnPlataformaPropostaLinhaVO));

            Assert.Contains("IdLocadora", reserva);
            Assert.Contains("IdReserva", reserva);
            Assert.Contains("IdLocadora", locacao);
            Assert.Contains("IdLocacao", locacao);
            Assert.Contains("IdReserva", locacao);
            Assert.Contains("IdLocadora", venda);
            Assert.Contains("IdVenda", venda);
            Assert.Contains("IdLocadora", proposta);
            Assert.Contains("IdPropostaCompra", proposta);
        }

        /// <summary>Lista EXATA das propriedades dos VOs de venda e de proposta (com a base comum e a heranca do detalhe). Propriedade nova reprova aqui ate a lista ser atualizada.</summary>
        public static IEnumerable<object[]> ListasExatas()
        {
            string[] baseComum = { "IdLocadora", "NomeLocadora", "CidadeLocadora", "UfLocadora", "LocadoraDesativada", "MarcaVeiculo", "ModeloVeiculo" };

            yield return new object[] { typeof(ReturnPlataformaVendaLinhaVO), baseComum.Concat(new[] { "IdVenda", "AnoModelo", "DataVenda", "DataVendaStr", "FormaPagamento", "StatusDocumentacao", "ValorVenda" }).ToArray() };
            yield return new object[] { typeof(ReturnPlataformaVendaDetalheVO), baseComum.Concat(new[] { "IdVenda", "AnoModelo", "DataVenda", "DataVendaStr", "FormaPagamento", "StatusDocumentacao", "ValorVenda", "Placa", "Cor", "StatusVeiculo" }).ToArray() };
            yield return new object[] { typeof(ReturnPlataformaPropostaLinhaVO), baseComum.Concat(new[] { "IdPropostaCompra", "AnoModelo", "DataProposta", "DataPropostaStr", "Situacao", "ValorVenda", "ValorEntrada", "NumeroParcelas", "ValorParcela" }).ToArray() };
            yield return new object[] { typeof(ReturnPlataformaPropostaDetalheVO), baseComum.Concat(new[] { "IdPropostaCompra", "AnoModelo", "DataProposta", "DataPropostaStr", "Situacao", "ValorVenda", "ValorEntrada", "NumeroParcelas", "ValorParcela", "Placa", "Cor", "ValorUltimaParcela", "StatusVeiculo" }).ToArray() };
            yield return new object[] { typeof(ReturnPlataformaLocadoraOpcaoVO), new[] { "IdLocadora", "NomeFantasia", "Cidade", "Uf", "Desativada" } };
            yield return new object[] { typeof(ReturnPlataformaVisaoGeralVO), new[] { "De", "Ate", "DeStr", "AteStr", "Agora", "NoPeriodo" } };
            yield return new object[] { typeof(ReturnPlataformaVisaoAgoraVO), new[] { "LocadorasAtivas", "LocadorasDesativadas", "Veiculos", "ReservasEmAndamento", "ReservasAtivas", "ReservasConfirmadas", "LocacoesEmAndamento", "LocacoesAtrasadas", "PropostasAguardando" } };
            yield return new object[] { typeof(ReturnPlataformaVisaoPeriodoVO), new[] { "Reservas", "ReservasTotal", "Locacoes", "Vendas", "VendasTotal", "Propostas", "PropostasTotal" } };
            yield return new object[] { typeof(ReturnPlataformaVisaoLocacoesVO), new[] { "EmAndamento", "DasQuaisAtrasadas", "Finalizadas", "Canceladas", "Total" } };
            yield return new object[] { typeof(ReturnPlataformaContagemVO<StatusVeiculo>), new[] { "Situacao", "Quantidade" } };
            yield return new object[] { typeof(FiltroPlataformaVisaoGeralVO), new[] { "De", "Ate" } };
        }

        [Theory]
        [MemberData(nameof(ListasExatas))]
        public void ListaExata_DasPropriedadesDoVo(Type tipo, string[] esperado)
        {
            List<string> real = NomesPublicosIncludosHerancas(tipo);

            Assert.Equal(esperado.OrderBy(nome => nome, StringComparer.Ordinal).ToList(), real.OrderBy(nome => nome, StringComparer.Ordinal).ToList());
        }

        /// <summary>Filtros de venda e de proposta: so as propriedades proprias (a base de paginacao tem o seu proprio contrato).</summary>
        [Fact]
        public void ListaExata_DosFiltrosDeVendaEProposta()
        {
            List<string> venda = PropriedadesPublicasDeclaradas(typeof(FiltroPlataformaVendaVO));
            List<string> proposta = PropriedadesPublicasDeclaradas(typeof(FiltroPlataformaPropostaVO));

            Assert.Equal(new List<string> { "Estagio", "Forma" }, venda.OrderBy(nome => nome, StringComparer.Ordinal).ToList());
            Assert.Equal(new List<string> { "Situacao" }, proposta.OrderBy(nome => nome, StringComparer.Ordinal).ToList());
        }

        private static List<string> PropriedadesPublicasDeclaradas(Type tipo)
        {
            return tipo.GetProperties(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly).Select(propriedade => propriedade.Name).ToList();
        }

        /// <summary>Decimais (inclusive anulaveis) do tipo, pelo nome.</summary>
        private static List<string> PropriedadesDecimais(Type tipo)
        {
            List<string> decimais = new List<string>();

            foreach (PropertyInfo propriedade in PropriedadesPublicasIncludosHerancas(tipo))
            {
                Type tipoCampo = Nullable.GetUnderlyingType(propriedade.PropertyType) ?? propriedade.PropertyType;

                if (tipoCampo == typeof(decimal) || tipoCampo == typeof(double) || tipoCampo == typeof(float))
                {
                    decimais.Add(propriedade.Name);
                }
            }

            return decimais;
        }

        /// <summary>Nomes das propriedades publicas do tipo, mais as herdadas (a lista de campos vale para a classe inteira).</summary>
        private static List<string> NomesPublicosIncludosHerancas(Type tipo)
        {
            return PropriedadesPublicasIncludosHerancas(tipo).Select(propriedade => propriedade.Name).ToList();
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
