using AutoVia.Api.Controllers;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Reflection;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Guarda de autorizacao das rotas: todo controller da API declara [Authorize] ou
    /// [AllowAnonymous] na classe ou em cada acao (sem isso a rota cairia na FallbackPolicy
    /// sem intencao). Confere tambem as rotas de login, categoria, veiculo e health.
    /// </summary>
    public class AutorizacaoRotasTests
    {
        private static IEnumerable<Type> Controllers()
        {
            IEnumerable<Type> tipos = typeof(AuthController).Assembly.GetTypes()
                .Where(tipo => typeof(ControllerBase).IsAssignableFrom(tipo) && !tipo.IsAbstract);

            return tipos;
        }

        private static bool Declara(MemberInfo membro)
        {
            return Attribute.IsDefined(membro, typeof(AuthorizeAttribute), true)
                || Attribute.IsDefined(membro, typeof(AllowAnonymousAttribute), true);
        }

        [Fact]
        public void TodoController_TemAutorizacaoNaClasseOuEmCadaAcao()
        {
            List<string> semDeclaracao = new List<string>();

            foreach (Type controller in Controllers())
            {
                if (Declara(controller))
                {
                    continue;
                }

                foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
                {
                    if (!Declara(acao))
                    {
                        semDeclaracao.Add($"{controller.Name}.{acao.Name}");
                    }
                }
            }

            Assert.Empty(semDeclaracao);
        }

        [Fact]
        public void Login_EAnonimoELimitadoPorIp()
        {
            Assert.True(Attribute.IsDefined(typeof(AuthController), typeof(AllowAnonymousAttribute)));

            MethodInfo login = typeof(AuthController).GetMethod(nameof(AuthController.Login))!;

            Assert.True(Attribute.IsDefined(login, typeof(EnableRateLimitingAttribute)));
        }

        [Fact]
        public void Categoria_ListagemEConsultaSaoAnonimas()
        {
            MethodInfo listagem = typeof(CategoriaController).GetMethod(nameof(CategoriaController.GetAll))!;
            MethodInfo consulta = typeof(CategoriaController).GetMethod(nameof(CategoriaController.GetById))!;

            Assert.True(Attribute.IsDefined(listagem, typeof(AllowAnonymousAttribute)));
            Assert.True(Attribute.IsDefined(consulta, typeof(AllowAnonymousAttribute)));
        }

        [Fact]
        public void Categoria_PostEPutExigemOperadora()
        {
            MethodInfo insercao = typeof(CategoriaController).GetMethod(nameof(CategoriaController.Insert))!;
            MethodInfo alteracao = typeof(CategoriaController).GetMethod(nameof(CategoriaController.Update))!;

            AuthorizeAttribute? autorizacaoInsercao = insercao.GetCustomAttribute<AuthorizeAttribute>();
            AuthorizeAttribute? autorizacaoAlteracao = alteracao.GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacaoInsercao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacaoInsercao!.Policy);
            Assert.NotNull(autorizacaoAlteracao);
            Assert.Equal(ConstantsValues.PoliticaOperadora, autorizacaoAlteracao!.Policy);
        }

        [Fact]
        public void Veiculo_ExigeFuncionarioNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(VeiculoController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);
        }

        [Fact]
        public void Veiculo_TrocaDeStatusExigePoliticaGestorFrotaNaAcao()
        {
            MethodInfo acao = typeof(VeiculoController).GetMethod(nameof(VeiculoController.AlterarStatus))!;
            AuthorizeAttribute? autorizacao = acao.GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, autorizacao!.Policy);
        }

        [Fact]
        public void CobrancasExtras_SimularEApurarExigemPoliticaApuradorNaAcao()
        {
            Type controller = typeof(CobrancasExtrasController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo simular = controller.GetMethod(nameof(CobrancasExtrasController.Simular))!;
            MethodInfo apurar = controller.GetMethod(nameof(CobrancasExtrasController.RegistrarApuracao))!;
            MethodInfo consultar = controller.GetMethod(nameof(CobrancasExtrasController.BuscarApuracao))!;

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            Assert.Equal(ConstantsValues.PoliticaApuradorCobrancasExtras, simular.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaApuradorCobrancasExtras, apurar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Null(consultar.GetCustomAttribute<AuthorizeAttribute>());
        }

        /// <summary>
        /// Venda de seminovo (M1, 30/11/2026): a classe segue com PoliticaFuncionario; as leituras (lista, resumo e detalhe)
        /// exigem PoliticaLeituraVendas; efetivar e mudar o estagio exigem PoliticaOperadorVendas. Cada acao declara a sua.
        /// </summary>
        [Fact]
        public void Venda_LeiturasExigemLeituraVendasEOperacoesExigemOperadorVendasNaAcao()
        {
            Type controller = typeof(VendaController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo listar = controller.GetMethod(nameof(VendaController.GetNegociacoes))!;
            MethodInfo resumo = controller.GetMethod(nameof(VendaController.GetResumo))!;
            MethodInfo detalhe = controller.GetMethod(nameof(VendaController.GetById))!;
            MethodInfo efetivar = controller.GetMethod(nameof(VendaController.Efetivar))!;
            MethodInfo documentar = controller.GetMethod(nameof(VendaController.AlterarDocumentacao))!;

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            Assert.Equal(ConstantsValues.PoliticaLeituraVendas, listar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaLeituraVendas, resumo.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaLeituraVendas, detalhe.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaOperadorVendas, efetivar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaOperadorVendas, documentar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        [Fact]
        public void VistoriaSaida_NaoTemPoliticaApuradorNaClasseNemEmAcao()
        {
            Type controller = typeof(VistoriaSaidaController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            foreach (MethodInfo acao in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            {
                IEnumerable<AuthorizeAttribute> autorizacoes = acao.GetCustomAttributes<AuthorizeAttribute>();
                Assert.DoesNotContain(autorizacoes, x => x.Policy == ConstantsValues.PoliticaApuradorCobrancasExtras);
            }
        }

        [Fact]
        public void Avaria_ExigeFuncionarioNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(AvariaController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);
        }

        [Fact]
        public void Veiculo_CatalogoAVendaEAnonimo()
        {
            MethodInfo catalogo = typeof(VeiculoController).GetMethod(nameof(VeiculoController.GetCatalogo))!;

            Assert.True(Attribute.IsDefined(catalogo, typeof(AllowAnonymousAttribute)));
        }

        /// <summary>Ficha publica de locacao (GET /api/veiculos/locacao/{id}): anonima de proposito, como a busca e o catalogo.</summary>
        [Fact]
        public void Veiculo_FichaDeLocacaoEAnonima()
        {
            MethodInfo ficha = typeof(VeiculoController).GetMethod(nameof(VeiculoController.GetParaLocacao))!;

            Assert.True(Attribute.IsDefined(ficha, typeof(AllowAnonymousAttribute)));
        }

        [Fact]
        public void Manutencao_ExigePoliticaGestorFrotaNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(ManutencaoController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, autorizacao!.Policy);
        }

        [Fact]
        public void Manutencao_AberturaEncerramentoEAlertasNaoSaoAnonimas()
        {
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController), typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController).GetMethod(nameof(ManutencaoController.Abrir))!, typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController).GetMethod(nameof(ManutencaoController.Encerrar))!, typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController).GetMethod(nameof(ManutencaoController.Alertas))!, typeof(AllowAnonymousAttribute), true));
        }

        [Fact]
        public void Manutencao_ListarEResumoNaoSaoAnonimosENHerdamAPoliticaDaClasse()
        {
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController).GetMethod(nameof(ManutencaoController.Listar))!, typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(ManutencaoController).GetMethod(nameof(ManutencaoController.Resumo))!, typeof(AllowAnonymousAttribute), true));
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, typeof(ManutencaoController).GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        [Fact]
        public void Pagamento_ExigePoliticaFinanceiroNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(PagamentoController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFinanceiro, autorizacao!.Policy);
        }

        [Fact]
        public void PagamentoCliente_ExigePoliticaClienteNaClasseERotasDoClienteNaoSaoAnonimas()
        {
            AuthorizeAttribute? autorizacao = typeof(PagamentoClienteController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaCliente, autorizacao!.Policy);
            Assert.False(Attribute.IsDefined(typeof(PagamentoClienteController), typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(PagamentoClienteController).GetMethod(nameof(PagamentoClienteController.ListarMeus))!, typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(PagamentoClienteController).GetMethod(nameof(PagamentoClienteController.ResumoMeus))!, typeof(AllowAnonymousAttribute), true));
        }

        [Fact]
        public void PagamentoCliente_GerarPixNaoEAnonimoETemOLimiteDoIpNaPolitica()
        {
            MethodInfo acao = typeof(PagamentoClienteController).GetMethod(nameof(PagamentoClienteController.GerarOuReabrirPixMeuPagamento))!;
            EnableRateLimitingAttribute? limiteIp = acao.GetCustomAttribute<EnableRateLimitingAttribute>();

            Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true));
            Assert.NotNull(limiteIp);
            Assert.Equal(ConstantsValues.PoliticaLimiteGeracaoPix, limiteIp!.PolicyName);
            Assert.Equal(ConstantsValues.PoliticaCliente, typeof(PagamentoClienteController).GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        [Fact]
        public void PagamentoWebhook_AvisoEAnonimoComLimiteDeIpETetoDeCorpo()
        {
            MethodInfo acao = typeof(PagamentoWebhookController).GetMethod(nameof(PagamentoWebhookController.ReceberMercadoPago))!;
            EnableRateLimitingAttribute? limiteIp = acao.GetCustomAttribute<EnableRateLimitingAttribute>();
            RequestSizeLimitAttribute? tetoDeCorpo = acao.GetCustomAttribute<RequestSizeLimitAttribute>();

            Assert.True(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true));
            Assert.False(Attribute.IsDefined(typeof(PagamentoWebhookController), typeof(AuthorizeAttribute), true));
            Assert.NotNull(limiteIp);
            Assert.Equal(ConstantsValues.PoliticaLimiteWebhookPagamento, limiteIp!.PolicyName);
            Assert.NotNull(tetoDeCorpo);
            IRequestSizeLimitMetadata metadadoTamanho = tetoDeCorpo!;
            Assert.Equal<long?>(ConstantsValues.TamanhoMaximoCorpoWebhookPagamento, metadadoTamanho.MaxRequestBodySize);
        }

        [Fact]
        public void Pagamento_ProcessarAtrasosNaoEAnonimoEFicaNaPoliticaFinanceiro()
        {
            MethodInfo acao = typeof(PagamentoController).GetMethod(nameof(PagamentoController.ProcessarAtrasos))!;

            Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true));
            Assert.Equal(ConstantsValues.PoliticaFinanceiro, typeof(PagamentoController).GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        [Fact]
        public void Pagamento_GerarPixDaLocadoraNaoEAnonimoETemOLimiteDeGeracao()
        {
            MethodInfo acao = typeof(PagamentoController).GetMethod(nameof(PagamentoController.GerarOuReabrirPix))!;
            EnableRateLimitingAttribute? limiteIp = acao.GetCustomAttribute<EnableRateLimitingAttribute>();

            Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true));
            Assert.NotNull(limiteIp);
            Assert.Equal(ConstantsValues.PoliticaLimiteGeracaoPix, limiteIp!.PolicyName);
            Assert.Equal(ConstantsValues.PoliticaFinanceiro, typeof(PagamentoController).GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        [Fact]
        public void MultasLocacao_ConsultaTemOLimiteDoIpENaoEAnonima()
        {
            MethodInfo acao = typeof(MultasLocacaoController).GetMethod(nameof(MultasLocacaoController.Consultar))!;
            EnableRateLimitingAttribute? limiteIp = acao.GetCustomAttribute<EnableRateLimitingAttribute>();

            Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true));
            Assert.NotNull(limiteIp);
            Assert.Equal(ConstantsValues.PoliticaLimiteConsultaMultas, limiteIp!.PolicyName);
        }

        [Fact]
        public void MultasLocacao_ListarNaoTemLimiteDeRequisicoes()
        {
            MethodInfo acao = typeof(MultasLocacaoController).GetMethod(nameof(MultasLocacaoController.Listar))!;

            Assert.Null(acao.GetCustomAttribute<EnableRateLimitingAttribute>());
        }

        [Fact]
        public void PainelFinanceiro_ExigePoliticaFinanceiroNaClasseENenhumaAcaoEAnonima()
        {
            AuthorizeAttribute? autorizacao = typeof(PainelFinanceiroController).GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo[] acoes = typeof(PainelFinanceiroController).GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly);

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFinanceiro, autorizacao!.Policy);
            Assert.Equal(2, acoes.Length);

            foreach (MethodInfo acao in acoes)
            {
                Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute), true), acao.Name);
            }
        }

        [Fact]
        public void Seguro_ExigeFuncionarioNaClasse()
        {
            AuthorizeAttribute? autorizacao = typeof(SeguroController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);
        }

        [Fact]
        public void Health_EAnonimo()
        {
            Assert.True(Attribute.IsDefined(typeof(HealthController), typeof(AllowAnonymousAttribute)));
        }

        [Fact]
        public void Empresa_CadastroEVerificacaoSaoAnonimasELimitadas()
        {
            MethodInfo cadastro = typeof(EmpresaController).GetMethod(nameof(EmpresaController.Insert))!;
            MethodInfo verificacao = typeof(EmpresaController).GetMethod(nameof(EmpresaController.VerificarCadastro))!;

            Assert.True(Attribute.IsDefined(cadastro, typeof(AllowAnonymousAttribute)));
            Assert.True(Attribute.IsDefined(verificacao, typeof(AllowAnonymousAttribute)));
            Assert.True(Attribute.IsDefined(cadastro, typeof(EnableRateLimitingAttribute)));
            Assert.True(Attribute.IsDefined(verificacao, typeof(EnableRateLimitingAttribute)));
        }

        [Fact]
        public void Equipe_TodasAsRotasExigemPoliticaAdministrador()
        {
            AuthorizeAttribute? autorizacao = typeof(EquipeController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaAdministrador, autorizacao!.Policy);

            foreach (MethodInfo acao in typeof(EquipeController).GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            {
                Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute)), acao.Name);
            }
        }

        [Fact]
        public void Painel_TodasAsRotasExigemPoliticaFuncionario()
        {
            AuthorizeAttribute? autorizacao = typeof(PainelController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);

            foreach (MethodInfo acao in typeof(PainelController).GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            {
                Assert.False(Attribute.IsDefined(acao, typeof(AllowAnonymousAttribute)), acao.Name);
            }
        }

        /// <summary>
        /// Caucao na retirada (contrato caucao-retirada v1.1): a politica AberturaLocacao fica SO na acao do POST; a classe continua
        /// com Funcionario e as leituras (GetById e GetRetirada) nao ganham politica propria nem ficam anonimas.
        /// </summary>
        [Fact]
        public void Locacao_AberturaExigePoliticaAberturaLocacaoNaAcao_LeiturasSoComAClasse()
        {
            Type controller = typeof(LocacaoController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo abrir = controller.GetMethod(nameof(LocacaoController.StartFromReserva))!;
            MethodInfo consultar = controller.GetMethod(nameof(LocacaoController.GetById))!;
            MethodInfo retirada = controller.GetMethod(nameof(LocacaoController.GetRetirada))!;

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            Assert.Equal(ConstantsValues.PoliticaAberturaLocacao, abrir.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Null(consultar.GetCustomAttribute<AuthorizeAttribute>());
            Assert.Null(retirada.GetCustomAttribute<AuthorizeAttribute>());
            Assert.False(Attribute.IsDefined(consultar, typeof(AllowAnonymousAttribute)));
            Assert.False(Attribute.IsDefined(retirada, typeof(AllowAnonymousAttribute)));
            Assert.False(Attribute.IsDefined(abrir, typeof(EnableRateLimitingAttribute)));
        }

        /// <summary>
        /// Contrato digital da locacao (contrato-locacao v5): GET e POST da assinatura declaram PoliticaContratoLocacao na acao;
        /// nenhuma das duas e anonima nem tem limitador proprio.
        /// </summary>
        [Fact]
        public void ContratoLocacao_GetEPostExigemPoliticaContratoLocacaoNaAcao()
        {
            Type controller = typeof(ContratoLocacaoController);
            MethodInfo consultar = controller.GetMethod(nameof(ContratoLocacaoController.ObterContrato))!;
            MethodInfo assinar = controller.GetMethod(nameof(ContratoLocacaoController.AssinarContrato))!;

            Assert.Equal(ConstantsValues.PoliticaContratoLocacao, consultar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaContratoLocacao, assinar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.False(Attribute.IsDefined(consultar, typeof(AllowAnonymousAttribute)));
            Assert.False(Attribute.IsDefined(assinar, typeof(AllowAnonymousAttribute)));
            Assert.False(Attribute.IsDefined(assinar, typeof(EnableRateLimitingAttribute)));
        }

        /// <summary>
        /// Z7 (30/11/2026): todas as seis acoes de sinistro exigem a politica AcessoSeguros; a classe segue com Funcionario.
        /// </summary>
        [Fact]
        public void Sinistro_TodasAsAcoesExigemPoliticaAcessoSeguros()
        {
            Type controller = typeof(SinistroController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo[] acoes = controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly);

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            Assert.Equal(6, acoes.Length);

            foreach (MethodInfo acao in acoes)
            {
                AuthorizeAttribute? autorizacao = acao.GetCustomAttribute<AuthorizeAttribute>();

                Assert.NotNull(autorizacao);
                Assert.Equal(ConstantsValues.PoliticaAcessoSeguros, autorizacao!.Policy);
            }
        }

        /// <summary>
        /// Z7 (30/11/2026): as leituras da apolice (lista e detalhe) exigem AcessoSeguros; criar e alterar exigem GestorFrota
        /// (a mesma politica da troca de status do veiculo). A classe segue com Funcionario.
        /// </summary>
        [Fact]
        public void Seguro_LeiturasExigemAcessoSegurosECriarEAlterarExigemGestorFrota()
        {
            Type controller = typeof(SeguroController);
            AuthorizeAttribute? classe = controller.GetCustomAttribute<AuthorizeAttribute>();
            MethodInfo listar = controller.GetMethod(nameof(SeguroController.GetAll))!;
            MethodInfo consultar = controller.GetMethod(nameof(SeguroController.GetById))!;
            MethodInfo criar = controller.GetMethod(nameof(SeguroController.Insert))!;
            MethodInfo alterar = controller.GetMethod(nameof(SeguroController.Update))!;

            Assert.NotNull(classe);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, classe!.Policy);
            Assert.Equal(ConstantsValues.PoliticaAcessoSeguros, listar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaAcessoSeguros, consultar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, criar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, alterar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }

        /// <summary>
        /// Z8 (30/11/2026): criar e alterar veiculo exigem GestorFrota; as leituras (lista e detalhe) nao ganham politica propria.
        /// </summary>
        [Fact]
        public void Veiculo_CadastroExigeGestorFrotaELeiturasSoComAClasse()
        {
            Type controller = typeof(VeiculoController);
            MethodInfo criar = controller.GetMethod(nameof(VeiculoController.Insert))!;
            MethodInfo alterar = controller.GetMethod(nameof(VeiculoController.Update))!;
            MethodInfo consultar = controller.GetMethod(nameof(VeiculoController.GetById))!;

            Assert.Equal(ConstantsValues.PoliticaGestorFrota, criar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, alterar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Null(consultar.GetCustomAttribute<AuthorizeAttribute>());
        }

        /// <summary>
        /// Z8 (30/11/2026): enviar e remover foto exigem GestorFrota na acao; a listagem fica so com a politica Funcionario da classe.
        /// </summary>
        [Fact]
        public void VeiculoFoto_EnviarERemoverExigemGestorFrotaELeituraSoComAClasse()
        {
            Type controller = typeof(VeiculoFotoController);
            MethodInfo enviar = controller.GetMethod(nameof(VeiculoFotoController.Enviar))!;
            MethodInfo remover = controller.GetMethod(nameof(VeiculoFotoController.Remover))!;
            MethodInfo listar = controller.GetMethod(nameof(VeiculoFotoController.GetAll))!;

            Assert.Equal(ConstantsValues.PoliticaGestorFrota, enviar.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Equal(ConstantsValues.PoliticaGestorFrota, remover.GetCustomAttribute<AuthorizeAttribute>()!.Policy);
            Assert.Null(listar.GetCustomAttribute<AuthorizeAttribute>());
            Assert.Equal(ConstantsValues.PoliticaFuncionario, typeof(VeiculoFotoController).GetCustomAttribute<AuthorizeAttribute>()!.Policy);
        }
    }
}
