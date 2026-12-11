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
    /// por veículo, proposta aceita e as outras recusadas, veículo VENDIDO, 404 de outra locadora e de veículo desativado.
    /// Documentação (P6-BE-04): o estágio avança um passo e a mudança aparece na listagem de negociações, com a foto de capa.
    /// Regras puras, validadores e controller. Relógio fixo em 30/11/2026. O conflito de gravação aqui é o do fake: o teste
    /// prova só que o serviço devolve a mesma recusa do repositório; a corrida real é provada no PostgreSQL.
    /// </summary>
    public class VendaServiceTests
    {
        private static readonly DateTime AgoraFixa = new DateTime(2026, 11, 30, 10, 0, 0);
        private const int IdFuncionarioDoContexto = 1;
        private const int IdEmpresaDoContexto = 1;
        private const int IdEmpresaDeOutraLocadora = 2;
        private const string PlacaOutroVeiculo = "XYZ9K88";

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
        public async Task Efetivar_NotaFiscalRepetidaESemProposta_Devolve409E404()
        {
            Cenario cenario = new Cenario();
            cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = 99, NumeroNotaFiscal = "NF-001" });
            PropostaCompra proposta = cenario.SemearProposta();

            BusinessException nota = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(new VendaVO { IdPropostaCompra = proposta.IdPropostaCompra, FormaPagamento = FormaPagamentoVenda.A_VISTA, NumeroNotaFiscal = "NF-001" }));
            NotFoundException inexistente = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.EfetivarAsync(new VendaVO { IdPropostaCompra = 404, FormaPagamento = FormaPagamentoVenda.A_VISTA }));

            Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada, nota.Message);
            Assert.Equal(ConstantsMessage.ErroPropostaNaoEncontrada, inexistente.Message);
        }

        /// <summary>
        /// O repositorio recusa por conflito de gravacao (no banco: 40001 ou 40P01) e o servico devolve a mesma recusa, sem trocar a
        /// mensagem nem gravar nada. Nome honesto: prova a propagacao, nao a corrida; a corrida so o PostgreSQL prova.
        /// </summary>
        [Fact]
        public async Task Efetivar_ConflitoVindoDoRepositorio_ServicoPropagaOMesmo409()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Repositorio.SimularVendaAoMesmoTempo = true;

            BusinessException concorrente = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(ConstantsMessage.ErroVendaAlteradaAoMesmoTempo, concorrente.Message);
            Assert.Empty(cenario.Repositorio.Vendas);
            Assert.Equal(StatusPropostaCompra.ENVIADA, proposta.Status);
        }

        [Fact]
        public async Task Efetivar_PropostaDeOutraLocadora_Devolve404ENaoGrava()
        {
            Cenario cenario = new Cenario();
            cenario.Repositorio.IdEmpresaDoContexto = IdEmpresaDoContexto;
            Veiculo outro = cenario.SemearVeiculo(PlacaOutroVeiculo, IdEmpresaDeOutraLocadora);
            PropostaCompra proposta = cenario.SemearProposta(idVeiculo: outro.IdVeiculo);

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(ConstantsMessage.ErroPropostaNaoEncontrada, erro.Message);
            Assert.Empty(cenario.Repositorio.Vendas);
            Assert.Equal(StatusPropostaCompra.ENVIADA, proposta.Status);
        }

        [Fact]
        public async Task Efetivar_VeiculoDesativado_Devolve404ComErroVeiculoNaoEncontrado()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Veiculo.DisabledAt = AgoraFixa;

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(ConstantsMessage.ErroVeiculoNaoEncontrado, erro.Message);
            Assert.Empty(cenario.Repositorio.Vendas);
            Assert.Equal(StatusPropostaCompra.ENVIADA, proposta.Status);
        }

        /// <summary>Veiculo com status RESERVADO no cenario (sem reserva semeada): o 409 vem do status, e o veiculo fica como esta.</summary>
        [Fact]
        public async Task Efetivar_VeiculoReservado_Devolve409PeloStatusESemMexerNoVeiculo()
        {
            Cenario cenario = new Cenario();
            PropostaCompra proposta = cenario.SemearProposta();
            cenario.Veiculo.Status = StatusVeiculo.RESERVADO;

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.EfetivarAsync(cenario.VO(proposta)));

            Assert.Equal(string.Format(ConstantsMessage.ErroVendaVeiculoIndisponivel, StatusVeiculo.RESERVADO), erro.Message);
            Assert.Equal(StatusVeiculo.RESERVADO, cenario.Veiculo.Status);
            Assert.Empty(cenario.Repositorio.Vendas);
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
        public async Task Documentacao_VendaDeOutraLocadora_Devolve404ENaoMuda()
        {
            Cenario cenario = new Cenario();
            cenario.Repositorio.IdEmpresaDoContexto = IdEmpresaDoContexto;
            Veiculo outro = cenario.SemearVeiculo(PlacaOutroVeiculo, IdEmpresaDeOutraLocadora);
            Venda venda = cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = outro.IdVeiculo, IdCliente = 7, IdFuncionario = IdFuncionarioDoContexto, StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE });

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA }));

            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, erro.Message);
            Assert.Equal(StatusDocumentacaoVenda.PENDENTE, venda.StatusDocumentacao);
        }

        [Fact]
        public async Task GetById_VendaDeOutraLocadora_Devolve404()
        {
            Cenario cenario = new Cenario();
            cenario.Repositorio.IdEmpresaDoContexto = IdEmpresaDoContexto;
            Veiculo outro = cenario.SemearVeiculo(PlacaOutroVeiculo, IdEmpresaDeOutraLocadora);
            Venda venda = cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = outro.IdVeiculo, IdCliente = 7, IdFuncionario = IdFuncionarioDoContexto, StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE });

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetByIdAsync(venda.IdVenda));

            Assert.Equal(ConstantsMessage.ErroVendaNaoEncontrada, erro.Message);
        }

        [Fact]
        public async Task Negociacoes_FiltraPorEtapaMascaraOCpfEFormataOsValores()
        {
            Cenario cenario = new Cenario();
            PropostaCompra vendida = cenario.SemearProposta();
            await cenario.Servico.EfetivarAsync(cenario.VO(vendida));
            Veiculo outroCarro = cenario.SemearVeiculo(PlacaOutroVeiculo);
            cenario.SemearProposta(idVeiculo: outroCarro.IdVeiculo);

            PaginaVO<ReturnNegociacaoVO> enviadas = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Etapa = EtapaNegociacaoVenda.PROPOSTA_ENVIADA });
            PaginaVO<ReturnNegociacaoVO> pendentes = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Etapa = EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE });

            ReturnNegociacaoVO aberta = Assert.Single(enviadas.Itens);
            Assert.Equal("PROPOSTA_ENVIADA", aberta.Etapa);
            Assert.Null(aberta.IdVenda);
            Assert.Equal(PlacaOutroVeiculo, aberta.PlacaVeiculo);
            Assert.Equal(StaticMethods.MascararCpf("12345678909"), aberta.CpfClienteMascarado);
            Assert.DoesNotContain("45678", aberta.CpfClienteMascarado);
            Assert.Equal(StaticMethods.FormateToMonetary(31350m), aberta.ValorEntradaStr);
            Assert.Equal("DOCUMENTACAO_PENDENTE", Assert.Single(pendentes.Itens).Etapa);
        }

        [Fact]
        public async Task Negociacoes_ComFoto_TrazFotoCapaSemErro()
        {
            Cenario cenario = new Cenario();
            cenario.DarFoto(cenario.Veiculo);
            cenario.SemearProposta();

            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            ReturnNegociacaoVO linha = Assert.Single(lista.Itens);
            Assert.NotNull(linha.FotoCapa);
            Assert.StartsWith("https://storage.example/foto/", linha.FotoCapa!.Url);
            Assert.Null(linha.ErroFotoCapa);
        }

        [Fact]
        public async Task Negociacoes_SemFoto_FotoCapaEErroNulos()
        {
            Cenario cenario = new Cenario();
            cenario.SemearProposta();

            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            ReturnNegociacaoVO linha = Assert.Single(lista.Itens);
            Assert.Null(linha.FotoCapa);
            Assert.Null(linha.ErroFotoCapa);
        }

        [Fact]
        public async Task Negociacoes_FalhaDoArmazenamento_Devolve200ComErroFotoCapaSoNoItemComFoto()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway { FalharAssinatura = true };
            Cenario cenario = new Cenario(armazenamento);
            cenario.DarFoto(cenario.Veiculo);
            cenario.SemearProposta();
            Veiculo semFoto = cenario.SemearVeiculo(PlacaOutroVeiculo);
            cenario.SemearProposta(idVeiculo: semFoto.IdVeiculo);

            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            Assert.Equal(2, lista.Itens.Count);
            ReturnNegociacaoVO comFoto = lista.Itens.Single(item => item.IdVeiculo == cenario.Veiculo.IdVeiculo);
            ReturnNegociacaoVO itemSemFoto = lista.Itens.Single(item => item.IdVeiculo == semFoto.IdVeiculo);
            Assert.Null(comFoto.FotoCapa);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, comFoto.ErroFotoCapa);
            Assert.Null(itemSemFoto.FotoCapa);
            Assert.Null(itemSemFoto.ErroFotoCapa);
        }

        [Fact]
        public async Task Negociacoes_VeiculoDesativado_FotoCapaEErroNulos()
        {
            Cenario cenario = new Cenario();
            cenario.DarFoto(cenario.Veiculo);
            cenario.SemearProposta();
            cenario.Veiculo.DisabledAt = AgoraFixa;

            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            ReturnNegociacaoVO linha = Assert.Single(lista.Itens);
            Assert.Null(linha.FotoCapa);
            Assert.Null(linha.ErroFotoCapa);
        }

        [Fact]
        public async Task Negociacoes_MesmoVeiculoEmDuasPropostas_AsDuasLinhasTemACapaEOIdPedidoUmaVez()
        {
            Cenario cenario = new Cenario();
            cenario.DarFoto(cenario.Veiculo);
            cenario.SemearProposta();
            cenario.SemearProposta(idCliente: 8);

            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO());

            Assert.Equal(2, lista.Itens.Count);
            Assert.All(lista.Itens, linha => Assert.NotNull(linha.FotoCapa));
            Assert.Equal(new List<int> { cenario.Veiculo.IdVeiculo }, cenario.Repositorio.IdsDeCapaPedidos);
        }

        [Fact]
        public async Task Negociacoes_PedeAoRepositorioSoOsIdsDaPagina()
        {
            Cenario cenario = new Cenario();
            Veiculo segundo = cenario.SemearVeiculo("XYZ9K88");
            Veiculo terceiro = cenario.SemearVeiculo("LMN3P45");
            cenario.SemearProposta();
            cenario.SemearProposta(idVeiculo: segundo.IdVeiculo);
            cenario.SemearProposta(idVeiculo: terceiro.IdVeiculo);

            PaginaVO<ReturnNegociacaoVO> pagina = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Pagina = 1, TamanhoPagina = 2 });

            Assert.Equal(2, pagina.Itens.Count);
            Assert.Equal(new List<int> { cenario.Veiculo.IdVeiculo, segundo.IdVeiculo }, cenario.Repositorio.IdsDeCapaPedidos);
            Assert.DoesNotContain(terceiro.IdVeiculo, cenario.Repositorio.IdsDeCapaPedidos);
        }

        [Fact]
        public async Task Resumo_ContaAbertasComValorEmTransferenciaEVendasDoMes()
        {
            Cenario cenario = new Cenario();
            PropostaCompra vendida = cenario.SemearProposta();
            ReturnVendaVO venda = await cenario.Servico.EfetivarAsync(cenario.VO(vendida));
            await cenario.Servico.AlterarDocumentacaoAsync(venda.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA });
            cenario.Repositorio.AdicionarVenda(new Venda { IdVeiculo = 77, DataVenda = new DateOnly(2026, 10, 31) });
            Veiculo outro = cenario.SemearVeiculo(PlacaOutroVeiculo);
            cenario.SemearProposta(idVeiculo: outro.IdVeiculo);

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(1, resumo.PropostasEmAberto);
            Assert.Equal(StaticMethods.FormateToMonetary(104500m), resumo.ValorPropostasEmAbertoStr);
            Assert.Equal(1, resumo.EmTransferencia);
            Assert.Equal(1, resumo.VendasNoMes);
        }

        [Fact]
        public async Task Resumo_ContagemPorEtapaBateComAListaFiltradaPorEtapa()
        {
            Cenario cenario = new Cenario();
            cenario.SemearProposta();
            Veiculo pendenteVeiculo = cenario.SemearVeiculo(PlacaOutroVeiculo);
            PropostaCompra pendenteProposta = cenario.SemearProposta(idVeiculo: pendenteVeiculo.IdVeiculo);
            await cenario.Servico.EfetivarAsync(cenario.VO(pendenteProposta));
            Veiculo transferenciaVeiculo = cenario.SemearVeiculo("TRF3A33");
            PropostaCompra transferenciaProposta = cenario.SemearProposta(idVeiculo: transferenciaVeiculo.IdVeiculo);
            ReturnVendaVO transferencia = await cenario.Servico.EfetivarAsync(cenario.VO(transferenciaProposta));
            await cenario.Servico.AlterarDocumentacaoAsync(transferencia.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA });
            Veiculo concluidaVeiculo = cenario.SemearVeiculo("CON4B44");
            PropostaCompra concluidaProposta = cenario.SemearProposta(idVeiculo: concluidaVeiculo.IdVeiculo);
            ReturnVendaVO concluida = await cenario.Servico.EfetivarAsync(cenario.VO(concluidaProposta));
            await cenario.Servico.AlterarDocumentacaoAsync(concluida.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.EM_TRANSFERENCIA });
            await cenario.Servico.AlterarDocumentacaoAsync(concluida.IdVenda, new DocumentacaoVendaVO { StatusDocumentacao = StatusDocumentacaoVenda.CONCLUIDA });

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(1, resumo.QuantidadePropostaEnviada);
            Assert.Equal(1, resumo.QuantidadeDocumentacaoPendente);
            Assert.Equal(1, resumo.QuantidadeEmTransferencia);
            Assert.Equal(1, resumo.QuantidadeConcluida);
            Assert.Equal(4, resumo.QuantidadeTodas);
            Assert.Equal(await TotalDaListaAsync(cenario, null), resumo.QuantidadeTodas);
            Assert.Equal(await TotalDaListaAsync(cenario, EtapaNegociacaoVenda.PROPOSTA_ENVIADA), resumo.QuantidadePropostaEnviada);
            Assert.Equal(await TotalDaListaAsync(cenario, EtapaNegociacaoVenda.DOCUMENTACAO_PENDENTE), resumo.QuantidadeDocumentacaoPendente);
            Assert.Equal(await TotalDaListaAsync(cenario, EtapaNegociacaoVenda.EM_TRANSFERENCIA), resumo.QuantidadeEmTransferencia);
            Assert.Equal(await TotalDaListaAsync(cenario, EtapaNegociacaoVenda.CONCLUIDA), resumo.QuantidadeConcluida);
        }

        [Fact]
        public async Task Resumo_SemNegociacoesAsCincoContagensSaoZero()
        {
            Cenario cenario = new Cenario();

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(0, resumo.QuantidadeTodas);
            Assert.Equal(0, resumo.QuantidadePropostaEnviada);
            Assert.Equal(0, resumo.QuantidadeDocumentacaoPendente);
            Assert.Equal(0, resumo.QuantidadeEmTransferencia);
            Assert.Equal(0, resumo.QuantidadeConcluida);
        }

        [Fact]
        public async Task Resumo_NegociacaoDeOutraLocadoraNaoEntraNasContagens()
        {
            Cenario cenario = new Cenario();
            Veiculo deOutraLocadora = cenario.SemearVeiculo(PlacaOutroVeiculo, IdEmpresaDeOutraLocadora);
            cenario.SemearProposta(idVeiculo: deOutraLocadora.IdVeiculo);

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(0, resumo.QuantidadeTodas);
            Assert.Equal(0, resumo.QuantidadePropostaEnviada);
        }

        /// <summary>Total que a lista de negociações devolve para a etapa (o mesmo número que a aba mostra ao ser aberta).</summary>
        private static async Task<int> TotalDaListaAsync(Cenario cenario, EtapaNegociacaoVenda? etapa)
        {
            PaginaVO<ReturnNegociacaoVO> lista = await cenario.Servico.GetNegociacoesAsync(new FiltroNegociacaoVO { Etapa = etapa });

            return lista.Total;
        }

        // --- Veiculos a venda (resumo, v2) ---

        [Fact]
        public async Task Resumo_ContaVeiculosDisponiveisComValorDaPropriaLocadora()
        {
            Cenario cenario = new Cenario();
            cenario.Veiculo.ValorVenda = 52000m;
            Veiculo segundo = cenario.SemearVeiculo(PlacaOutroVeiculo);
            segundo.ValorVenda = 38000m;

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(2, resumo.VeiculosAVenda);
        }

        /// <summary>Veiculo DISPONIVEL sem valor de venda, de outra locadora e desativado nao entram na contagem.</summary>
        [Fact]
        public async Task Resumo_NaoContaDisponivelSemValorDeOutraLocadoraOuDesativado()
        {
            Cenario cenario = new Cenario();
            Veiculo outraLocadora = cenario.SemearVeiculo(PlacaOutroVeiculo, IdEmpresaDeOutraLocadora);
            outraLocadora.ValorVenda = 40000m;
            Veiculo desativado = cenario.SemearVeiculo("DES3C33");
            desativado.ValorVenda = 40000m;
            desativado.DisabledAt = AgoraFixa;

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(0, resumo.VeiculosAVenda);
        }

        /// <summary>DISPONIVEL sem valor de venda nao conta: o valor fica nulo escrito no corpo do teste.</summary>
        [Fact]
        public async Task Resumo_DisponivelSemValorDeVendaNaoConta()
        {
            Cenario cenario = new Cenario();
            cenario.Veiculo.ValorVenda = null;
            Veiculo semValor = cenario.SemearVeiculo("SEM4D44");
            semValor.ValorVenda = null;

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(0, resumo.VeiculosAVenda);
        }

        [Theory]
        [InlineData(StatusVeiculo.RESERVADO)]
        [InlineData(StatusVeiculo.LOCADO)]
        [InlineData(StatusVeiculo.MANUTENCAO)]
        [InlineData(StatusVeiculo.VENDIDO)]
        [InlineData(StatusVeiculo.BAIXADO)]
        public async Task Resumo_VeiculoComValorMasComOutroStatusNaoConta(StatusVeiculo status)
        {
            Cenario cenario = new Cenario();
            cenario.Veiculo.ValorVenda = 52000m;
            cenario.Veiculo.Status = status;

            ReturnResumoNegociacoesVO resumo = await cenario.Servico.GetResumoAsync();

            Assert.Equal(0, resumo.VeiculosAVenda);
        }

        [Fact]
        public async Task Resumo_DepoisDeEfetivarAVendaAContagemCai()
        {
            Cenario cenario = new Cenario();
            cenario.Veiculo.ValorVenda = 52000m;
            PropostaCompra proposta = cenario.SemearProposta();

            ReturnResumoNegociacoesVO antes = await cenario.Servico.GetResumoAsync();
            await cenario.Servico.EfetivarAsync(cenario.VO(proposta));
            ReturnResumoNegociacoesVO depois = await cenario.Servico.GetResumoAsync();

            Assert.Equal(1, antes.VeiculosAVenda);
            Assert.Equal(0, depois.VeiculosAVenda);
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
            private const string ChaveDaFoto = "veiculos/1/capa.jpg";
            private int _proximaProposta = 1;

            public Cenario(FakeArmazenamentoGateway? armazenamento = null)
            {
                Repositorio = new FakeVendaRepository { IdEmpresaDoContexto = IdEmpresaDoContexto };
                Armazenamento = armazenamento ?? new FakeArmazenamentoGateway();
                Repositorio.Clientes.Add(new Cliente { IdCliente = 7, Nome = "Maria Cliente", Cpf = "12345678909" });
                Repositorio.Clientes.Add(new Cliente { IdCliente = 8, Nome = "João Cliente", Cpf = "98765432100" });
                Repositorio.Funcionarios.Add(new Funcionario { IdFuncionario = IdFuncionarioDoContexto, Nome = "Ana Souza" });
                Veiculo = SemearVeiculo("ABC1D23");

                IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<VendaProfile>(), NullLoggerFactory.Instance).CreateMapper();
                FotoCapaVeiculoService fotoCapa = new FotoCapaVeiculoService(Armazenamento, new FakeLogService());
                Servico = new VendaService(Repositorio, ContextoEmpresaDeTeste.Criar(), new FakeRelogio(AgoraFixa), mapper, new FakeLogService(), fotoCapa);
            }

            public FakeVendaRepository Repositorio { get; }

            public FakeArmazenamentoGateway Armazenamento { get; }

            public Veiculo Veiculo { get; }

            public VendaService Servico { get; }

            public Veiculo SemearVeiculo(string placa, int idEmpresa = IdEmpresaDoContexto)
            {
                Veiculo veiculo = new Veiculo
                {
                    IdVeiculo = Repositorio.Veiculos.Count + 1,
                    IdEmpresa = idEmpresa,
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

            /// <summary>Foto ativa do veiculo, para a capa da listagem (o fake de armazenamento assina qualquer chave).</summary>
            public void DarFoto(Veiculo veiculo)
            {
                veiculo.Fotos.Add(new VeiculoFoto
                {
                    IdVeiculoFoto = veiculo.IdVeiculo * 10 + 1,
                    IdVeiculo = veiculo.IdVeiculo,
                    Ordem = 1,
                    ChaveObjeto = ChaveDaFoto
                });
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
