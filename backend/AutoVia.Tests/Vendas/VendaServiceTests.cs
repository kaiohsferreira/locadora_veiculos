using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Vendas;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Testes da venda de seminovo. Efetivação (P6-BE-03): 409 citando a RP-11 para veículo locado, 409 pela unicidade da venda
    /// por veículo, proposta aceita e as outras recusadas, veículo VENDIDO. Documentação (P6-BE-04): o estágio avança um passo
    /// e a mudança aparece na listagem de negociações. Regras puras, validadores e controller. Relógio fixo em 30/11/2026.
    /// </summary>
    public class VendaServiceTests
    {
        private static readonly DateTime AgoraFixa = new DateTime(2026, 11, 30, 10, 0, 0);
        private const int IdFuncionarioDoContexto = 1;

        // --- Efetivação (P6-BE-03) ---

        [Fact]
        public async Task Efetivar_PropostaEnviada_CriaAVendaPendenteVeiculoVendidoEPropostaAceita()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            PropostaCompra outra = cenario.SemearProposta(idCliente: 8);

            ReturnVendaVO venda = await cenario.Servico.EfetivarAsync(new VendaVO { IdPropostaCompra = proposta.IdPropostaCompra, FormaPagamento = FormaPagamentoVenda.FINANCIAMENTO, NumeroNotaFiscal = "  NF-001 " });

            Assert.Equal("PENDENTE", venda.StatusDocumentacao);
            Assert.Equal("FINANCIAMENTO", venda.FormaPagamento);
            Assert.Equal("NF-001", venda.NumeroNotaFiscal);
            Assert.Equal("Ana Souza", venda.NomeVendedor);
            Assert.Equal("Maria Cliente", venda.NomeCliente);
            Assert.Equal(StaticMethods.FormateToMonetary(104500m), venda.ValorVendaStr);
            Assert.Equal(StaticMethods.FormateDateToPTBR(DateOnly.FromDateTime(AgoraFixa)), venda.DataVendaStr);
            Assert.Equal(StatusVeiculo.VENDIDO, cenario.Veiculo.Status);
            Assert.Equal(StatusPropostaCompra.ACEITA, proposta.Status);
            Assert.Equal(StatusPropostaCompra.RECUSADA, outra.Status);
            Assert.Equal(IdFuncionarioDoContexto, cenario.Repositorio.Vendas.Single().IdFuncionario);
        }

        [Theory]
        [InlineData(StatusLocacao.EM_ANDAMENTO)]
        [InlineData(StatusLocacao.ATRASADA)]
        public async Task Efetivar_VeiculoComLocacaoEmAndamento_Devolve409CitandoRP11(StatusLocacao status)
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Repositorio.Locacoes.Add(new Locacao { IdLocacao = 3, IdVeiculo = cenario.Veiculo.IdVeiculo, Status = status });

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(ConstantsMessage.ErroVendaVeiculoLocado, erro.Message);
            Assert.Contains("RP-11", erro.Message);
            Assert.Empty(cenario.Repositorio.Vendas);
            Assert.Equal(StatusPropostaCompra.ENVIADA, proposta.Status);
        }

        [Fact]
        public async Task Efetivar_LocacaoFinalizadaNaoImpede()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Repositorio.Locacoes.Add(new Locacao { IdLocacao = 3, IdVeiculo = cenario.Veiculo.IdVeiculo, Status = StatusLocacao.FINALIZADA });

            await cenario.Servico.EfetivarAsync(cenario.VO(proposta));

            Assert.Single(cenario.Repositorio.Vendas);
        }

        [Fact]
        public async Task Efetivar_DeNovoOMesmoVeiculo_Devolve409PelaUnicidadeDaVenda()
        {
            Cenario cenario = new Cenario();
            PropostaCompra primeira = cenario.SemearProposta();
            PropostaCompra segunda = cenario.SemearProposta(idCliente: 8);
            await cenario.Servico.EfetivarAsync(cenario.VO(primeira));
            segunda.Status = StatusPropostaCompra.ENVIADA;

            BusinessException repetindo = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(primeira)));
            BusinessException outraProposta = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(segunda)));

            Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido, repetindo.Message);
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido, outraProposta.Message);
            Assert.Single(cenario.Repositorio.Vendas);
        }

        [Fact]
        public async Task Efetivar_VeiculoEmManutencaoOuPropostaRecusada_Devolve409()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Veiculo.Status = StatusVeiculo.MANUTENCAO;

            BusinessException indisponivel = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));
            cenario.Veiculo.Status = StatusVeiculo.DISPONIVEL;
            proposta.Status = StatusPropostaCompra.RECUSADA;
            BusinessException recusada = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(string.Format(ConstantsMessage.ErroVendaVeiculoIndisponivel, StatusVeiculo.MANUTENCAO), indisponivel.Message);
            Assert.Equal(string.Format(ConstantsMessage.ErroVendaPropostaNaoEnviada, StatusPropostaCompra.RECUSADA), recusada.Message);
        }

        [Fact]
        public async Task Efetivar_NotaFiscalRepetidaPropostaInexistenteEVendaAoMesmoTempo()
        {
            Cenario cenario = new Cenario();
            cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = 99, NumeroNotaFiscal = "NF-001" });
            PropostaCompra proposta = cenario.SemearProposta();

            BusinessException nota = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(new VendaVO { IdPropostaCompra = proposta.IdPropostaCompra, FormaPagamento = FormaPagamentoVenda.A_VISTA, NumeroNotaFiscal = "NF-001" }));
            NotFoundException inexistente = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.EfetivarAsync(new VendaVO { IdPropostaCompra = 404, FormaPagamento = FormaPagamentoVenda.A_VISTA }));
            cenario.Repositorio.SimularVendaAoMesmoTempo = true;
            BusinessException concorrente = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada, nota.Message);
            Assert.Equal(ConstantsMessage.ErroPropostaNaoEncontrada, inexistente.Message);
            Assert.Equal(ConstantsMessage.ErroVendaVendidoAoMesmoTempo, concorrente.Message);
        }

        // --- Documentação e negociações (P6-BE-04) ---

        [Fact]
        public async Task Documentacao_AvancaUmPassoEApareceNaListagemDeNegociacoes()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            ReturnVendaVO venda = await cenario.Servico.EfetivarAsync(cenario.VO(proposta));

            ReturnVendaVO emTransferencia = await cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA });
            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            Assert.Equal("EM_TRANSFERENCIA", emTransferencia.StatusDocumentacao);
            ReturnNegociacaoVO linha = Assert.Single(lista.Itens);
            Assert.Equal("EM_TRANSFERENCIA", linha.Etapa);
            Assert.Equal("EM_TRANSFERENCIA", linha.StatusDocumentacao);
            Assert.Equal("Ana Souza", linha.NomeVendedor);

            ReturnVendaVO concluida = await cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA });
            Assert.Equal("CONCLUIDA", concluida.StatusDocumentacao);
        }

        [Theory]
        [InlineData(StatusDocumentacaoVenda.PENDENTE, StatusDocumentacaoVenda.CONCLUIDA)]
        [InlineData(StatusDocumentacaoVenda.PENDENTE, StatusDocumentacaoVenda.PENDENTE)]
        [InlineData(StatusDocumentacaoVenda.EM_TRANSFERENCIA, StatusDocumentacaoVenda.PENDENTE)]
        [InlineData(StatusDocumentacaoVenda.CONCLUIDA, StatusDocumentacaoVenda.EM_TRANSFERENCIA)]
        public async Task Documentacao_PularVoltarOuRepetir_Devolve409(StatusDocumentacaoVenda atual, StatusDocumentacaoVenda novo)
        {
            Cenario cenario = new Cenario();
            Venda venda = cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = cenario.Veiculo.IdVeiculo, IdCliente = 7, IdFuncionario = IdFuncionarioDoContexto, StatusDocumentacao = atual });

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = novo }));

            Assert.Equal(string.Format(ConstantsMessage.ErroVendaDocumentacaoTransicao, atual, novo), erro.Message);
            Assert.Equal(atual, venda.StatusDocumentacao);
        }

        [Fact]
        public async Task Documentacao_VendaInexistente_Devolve404()
        {
            Cenario cenario = new Cenario();

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.AlterarDocumentacaoAsync(9, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA }));

            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, erro.Message);
        }

        [Fact]
        public async Task Negociacoes_FiltraPorEtapaMascaraOCpfEFormataOsValores()
        {
            Cenario cenario = new Cenario();
            PropostaCompra vendida = cenario.SemearProposta();
            await cenario.Servico.EfetivarAsync(cenario.VO(vendida));
            Veiculo outroCarro = cenario.SemearVeiculo("XYZ9K88");
            cenario.SemearProposta(idVeiculo: outroCarro.IdVeiculo);

            PaginaVO<ReturnNegociacaoVO> enviadas = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Etapa = EtapaNegociacaoVenda.PROPOSTA_ENVIADA });
            PaginaVO<ReturnNegociacaoVO> pendentes = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Etapa = EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE });

            ReturnNegociacaoVO aberta = Assert.Single(enviadas.Itens);
            Assert.Equal("PROPOSTA_ENVIADA", aberta.Etapa);
            Assert.Null(aberta.IdVenda);
            Assert.Equal("XYZ9K88", aberta.PlacaVeiculo);
            Assert.Equal(StaticMethods.MascararCpf("12345678909"), aberta.CpfClienteMascarado);
            Assert.DoesNotContain("45678", aberta.CpfClienteMascarado);
            Assert.Equal(StaticMethods.FormateToMonetary(31350m), aberta.ValorEntradaStr);
            Assert.Equal("DOCUMENTACAO_PENDENTE", Assert.Single(pendentes.Itens).Etapa);
        }

        [Fact]
        public async Task Resumo_ContaAbertasComValorEmTransferenciaEVendasDoMes()
        {
            Cenario cenario = new Cenario();
            PropostaCompra vendida = cenario.SemearProposta();
            ReturnVendaVO venda = await cenario.Servico.EfetivarAsync(cenario.VO(vendida));
            await cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA });
            cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = 77, DataVenda = new DateOnly(2026, 10, 31) });
            Veiculo outro = cenario.SemearVeiculo("XYZ9K88");
            cenario.SemearProposta(idVeiculo: outro.IdVeiculo);

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(1, resumo.PropostasEmAberto);
            Assert.Equal(StaticMethods.FormateToMonetary(104500m), resumo.ValorPropostasEmAbertoStr);
            Assert.Equal(1, resumo.EmTransferencia);
            Assert.Equal(1, resumo.VendasNoMes);
        }

        // --- Regras puras e validadores ---

        [Fact]
        public void Regras_OrdemDosMotivos()
        {
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoJaVendido, RegrasVenda.MotivoRecusaEfetivacao(true, true, StatusPropostaCompra.RECUSADA, StatusVeiculo.LOCADO, true));
            Assert.Equal(ConstantsMessage.ErroVendaVeiculoLocado, RegrasVenda.MotivoRecusaEfetivacao(false, true, StatusPropostaCompra.ENVIADA, StatusVeiculo.LOCADO, false));
            Assert.Null(RegrasVenda.MotivoRecusaEfetivacao(false, false, StatusPropostaCompra.ENVIADA, StatusVeiculo.DISPONIVEL, false));
        }

        [Fact]
        public void Regras_EtapaEPassosDaDocumentacao()
        {
            Assert.Equal(EtapaNegociacaoVenda.PROPOSTA_ENVIADA, RegrasVenda.Etapa(null));
            Assert.Equal(EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE, RegrasVenda.Etapa(StatusDocumentacaoVenda.PENDENTE));
            Assert.Equal(EtapaNegociacaoVenda.CONCLUIDA, RegrasVenda.Etapa(StatusDocumentacaoVenda.CONCLUIDA));
            Assert.True(RegrasVenda.DocumentacaoPodeIr(StatusDocumentacaoVenda.PENDENTE, StatusDocumentacaoVenda.EM_TRANSFERENCIA));
            Assert.True(RegrasVenda.DocumentacaoPodeIr(StatusDocumentacaoVenda.EM_TRANSFERENCIA, StatusDocumentacaoVenda.CONCLUIDA));
            Assert.False(RegrasVenda.DocumentacaoPodeIr(StatusDocumentacaoVenda.CONCLUIDA, StatusDocumentacaoVenda.CONCLUIDA));
        }

        [Fact]
        public void Validadores_RecusamEntradaInvalida()
        {
            Assert.False(new VendaVOValidator().Validate(new VendaVO()).IsValid);
            Assert.False(new VendaVOValidator().Validate(new VendaVO { IdPropostaCompra = 1, FormaPagamento = FormaPagamentoVenda.A_VISTA, NumeroNotaFiscal = new string('9', 21) }).IsValid);
            Assert.True(new VendaVOValidator().Validate(new VendaVO { IdPropostaCompra = 1, FormaPagamento = FormaPagamentoVenda.CONSORCIO }).IsValid);
            Assert.False(new DocumentacaoVendaVOValidator().Validate(new DocumentacaoVendaVO()).IsValid);
            Assert.False(new FiltroNegociacaoVOValidator().Validate(new FiltroNegociacaoVO { Etapa = (EtapaNegociacaoVenda)9 }).IsValid);
        }

        // --- Controller ---

        [Fact]
        public void Controller_ExigeAPoliticaDeFuncionario()
        {
            AuthorizeAttribute? autorizacao = typeof(VendaController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);
        }

        [Fact]
        public async Task Controller_EfetivarDevolve201ComLocationEPatchDevolve200()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            VendaController controller = new VendaController(cenario.Servico, new FakeLogService());

            CreatedAtActionResult criado = Assert.IsType<CreatedAtActionResult>(await controller.Efetivar(cenario.VO(proposta)));
            ReturnVendaVO venda = Assert.IsType<ReturnVendaVO>(criado.Value);
            OkObjectResult alterado = Assert.IsType<OkObjectResult>(await controller.AlterarDocumentacao(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA }));

            Assert.Equal(nameof(VendaController.GetById), criado.ActionName);
            Assert.Equal(venda.IdVenda, criado.RouteValues!["id"]);
            Assert.Equal("EM_TRANSFERENCIA", Assert.IsType<ReturnVendaVO>(alterado.Value).StatusDocumentacao);
        }

        private sealed class Cenario
        {
            private int _proximaProposta = 1;

            public Cenario()
            {
                Repositorio = new FakeVendaRepository();
                Repositorio.Clientes.Add(new Cliente { IdCliente = 7, Nome = "Maria Cliente", Cpf = "12345678909" });
                Repositorio.Clientes.Add(new Cliente { IdCliente = 8, Nome = "João Cliente", Cpf = "98765432100" });
                Repositorio.Funcionarios.Add(new Funcionario { IdFuncionario = IdFuncionarioDoContexto, Nome = "Ana Souza" });
                Veiculo = SemearVeiculo("ABC1D23");

                IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<VendaProfile>(), NullLoggerFactory.Instance).CreateMapper();
                Servico = new VendaService(Repositorio, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(AgoraFixa), mapper, new FakeLogService());
            }

            public FakeVendaRepository Repositorio { get; }

            public Veiculo Veiculo { get; }

            public VendaService Servico { get; }

            public Veiculo SemearVeiculo(string placa)
            {
                Veiculo veiculo = new Veiculo
                {
                    IdVeiculo = Repositorio.Veiculos.Count + 1,
                    Placa = placa,
                    Marca = "Jeep",
                    Modelo = "Renegade",
                    AnoFabricacao = 2022,
                    AnoModelo = 2023,
                    Cor = "Preto",
                    Status = StatusVeiculo.DISPONIVEL
                };
                Repositorio.Veiculos.Add(veiculo);

                return veiculo;
            }

            public PropostaCompra SemearProposta(int idCliente = 7, int? idVeiculo = null)
            {
                PropostaCompra proposta = new PropostaCompra
                {
                    IdPropostaCompra = _proximaProposta++,
                    IdVeiculo = idVeiculo ?? Veiculo.IdVeiculo,
                    IdCliente = idCliente,
                    ValorVenda = 104500m,
                    ValorEntrada = 31350m,
                    NumeroParcelas = 48,
                    ValorParcela = 1523.95m,
                    ValorUltimaParcela = 1524.15m,
                    Status = StatusPropostaCompra.ENVIADA,
                    CreatedAt = AgoraFixa.AddDays(-_proximaProposta)
                };
                Repositorio.Propostas.Add(proposta);

                return proposta;
            }

            public VendaVO VO(PropostaCompra proposta)
            {
                return new VendaVO { IdPropostaCompra = proposta.IdPropostaCompra, FormaPagamento = FormaPagamentoVenda.A_VISTA };
            }
        }
    }
}
