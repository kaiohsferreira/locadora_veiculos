using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Seguradora;
using AutoVia.Tests.Fakes;
using FluentValidation;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Sinistros
{
    /// <summary>
    /// Testes do SinistroService com repositórios, seguradora e log em memória e o mapper real. Abertura (P9-BE-02): apólice
    /// do veículo e vigente na data (409 fora da vigência), locação em curso na data, data não futura, primeiro registro da
    /// linha do tempo e protocolo da seguradora. Acompanhamento (P9-BE-03): caminhos do status, autor e data de cada
    /// mudança, sincronização com a seguradora. Relógio fixo em 29/11/2026 10:00.
    /// </summary>
    public class SinistroServiceTests
    {
        private static readonly DateTime AgoraFixa = new DateTime(2026, 11, 29, 10, 0, 0);
        private static readonly DateOnly Hoje = DateOnly.FromDateTime(AgoraFixa);
        private const int IdFuncionarioDoContexto = 1;

        // --- Abertura (P9-BE-02) ---

        [Fact]
        public async Task Abrir_SemApoliceNemLocacao_GravaAbertoComARegistroDaAberturaENaoChamaASeguradora()
        {
            Cenario cenario = new Cenario();

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO());

            Sinistro gravado = Assert.Single(cenario.Sinistros.Sinistros);
            Assert.Equal(StatusSinistro.ABERTO, gravado.Status);
            Assert.Null(gravado.IdSeguro);
            Assert.Equal("ABC1D23", retorno.PlacaVeiculo);
            Assert.Equal("COLISAO", retorno.Tipo);
            Assert.Equal("ABERTO", retorno.Status);
            Assert.Null(retorno.ProtocoloSeguradora);
            Assert.Null(retorno.AvisoSeguradora);
            Assert.Empty(cenario.Seguradora.Aberturas);

            SinistroHistorico abertura = Assert.Single(cenario.Sinistros.Historico);
            Assert.Null(abertura.StatusAnterior);
            Assert.Equal(StatusSinistro.ABERTO, abertura.StatusNovo);
            Assert.Equal(OrigemHistoricoSinistro.FUNCIONARIO, abertura.Origem);
            Assert.Equal(IdFuncionarioDoContexto, abertura.IdFuncionario);
            Assert.Equal(AgoraFixa, abertura.DataAlteracao);
        }

        [Fact]
        public async Task Abrir_ComApoliceVigente_AbreNaSeguradoraEGravaOProtocolo()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            SinistroVO vo = cenario.VO(idSeguro: seguro.IdSeguro, data: Hoje.AddDays(-3));

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(vo);

            SinistroAberturaSolicitacao pedido = Assert.Single(cenario.Seguradora.Aberturas);
            Assert.Equal("SIN-" + retorno.IdSinistro, pedido.ReferenciaExterna);
            Assert.Equal("AP-100", pedido.NumeroApolice);
            Assert.Equal("ABC1D23", pedido.Placa);
            Assert.Equal(Hoje.AddDays(-3), pedido.DataOcorrencia);
            Assert.Equal("PROT-SIN-" + retorno.IdSinistro, retorno.ProtocoloSeguradora);
            Assert.Equal("PROT-SIN-" + retorno.IdSinistro, cenario.Sinistros.Sinistros[0].ProtocoloSeguradora);
            Assert.Equal("AP-100", retorno.NumeroApolice);
            Assert.Equal("Porto Seguro", retorno.Seguradora);
        }

        [Theory]
        [InlineData(-100)]
        [InlineData(-5)]
        public async Task Abrir_NoPrimeiroENoUltimoDiaDaVigencia_Aceita(int deslocamento)
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(-5));

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro, data: Hoje.AddDays(deslocamento)));

            Assert.Equal(seguro.IdSeguro, retorno.IdSeguro);
        }

        [Fact]
        public async Task Abrir_ComApoliceVencidaNaData_Devolve409ENaoGravaNada()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(new DateOnly(2025, 1, 1), new DateOnly(2025, 12, 31));
            SinistroVO vo = cenario.VO(idSeguro: seguro.IdSeguro, data: new DateOnly(2026, 1, 1));

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.InsertAsync(vo));

            Assert.Equal("Só é possível vincular a apólice vigente na data da ocorrência: a apólice AP-100 vale de 01/01/2025 a 31/12/2025 (RP-16).", erro.Message);
            Assert.Empty(cenario.Sinistros.Sinistros);
            Assert.Empty(cenario.Sinistros.Historico);
            Assert.Empty(cenario.Seguradora.Aberturas);
        }

        [Fact]
        public async Task Abrir_ComApoliceQueAindaNaoComecouNaData_Devolve409()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-10), Hoje.AddDays(300));

            await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro, data: Hoje.AddDays(-11))));

            Assert.Empty(cenario.Sinistros.Sinistros);
        }

        [Fact]
        public async Task Abrir_ComApoliceDeOutroVeiculo_Devolve409()
        {
            Cenario cenario = new Cenario();
            Veiculo outro = cenario.SemearVeiculo("XYZ9K88");
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200), outro.IdVeiculo);

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro)));

            Assert.Equal(ConstantsMessage.ErroSinistroApoliceOutroVeiculo, erro.Message);
        }

        [Fact]
        public async Task Abrir_ComApoliceInexistente_Devolve404()
        {
            Cenario cenario = new Cenario();

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.InsertAsync(cenario.VO(idSeguro: 999)));

            Assert.Equal(ConstantsMessage.ErroSinistroApoliceNaoEncontrada, erro.Message);
        }

        [Fact]
        public async Task Abrir_ComVeiculoInexistente_Devolve404()
        {
            Cenario cenario = new Cenario();
            SinistroVO vo = cenario.VO();
            vo.IdVeiculo = 999;

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.InsertAsync(vo));

            Assert.Equal(ConstantsMessage.ErroVeiculoNaoEncontrado, erro.Message);
        }

        [Fact]
        public async Task Abrir_ComDataFutura_Devolve400NoCampoData()
        {
            Cenario cenario = new Cenario();

            ValidationException erro = await Assert.ThrowsAsync<ValidationException>(() => cenario.Servico.InsertAsync(cenario.VO(data: Hoje.AddDays(1))));

            Assert.Equal(nameof(SinistroVO.DataOcorrencia), Assert.Single(erro.Errors).PropertyName);
            Assert.Empty(cenario.Sinistros.Sinistros);
        }

        [Fact]
        public async Task Abrir_ComLocacaoEmCursoNaData_VinculaALocacao()
        {
            Cenario cenario = new Cenario();
            cenario.Sinistros.AdicionarLocacao(new Locacao { IdLocacao = 7, IdVeiculo = cenario.Veiculo.IdVeiculo, Status = StatusLocacao.EM_ANDAMENTO, DataRetirada = AgoraFixa.AddDays(-5), Cliente = new Cliente { Nome = "João Pereira" } });

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO(idLocacao: 7, data: Hoje.AddDays(-2)));
            ReturnSinistroVO detalhe = await cenario.Servico.GetByIdAsync(retorno.IdSinistro);

            Assert.Equal(7, retorno.IdLocacao);
            Assert.Equal("João Pereira", detalhe.NomeClienteLocacao);
            Assert.Equal("Fiat", detalhe.MarcaVeiculo);
            Assert.Equal("Toro", detalhe.ModeloVeiculo);
        }

        [Fact]
        public async Task Abrir_ComLocacaoDevolvidaAntesDaData_Devolve409()
        {
            Cenario cenario = new Cenario();
            cenario.Sinistros.AdicionarLocacao(new Locacao
            {
                IdLocacao = 7,
                IdVeiculo = cenario.Veiculo.IdVeiculo,
                Status = StatusLocacao.FINALIZADA,
                DataRetirada = AgoraFixa.AddDays(-20),
                DataDevolucaoEfetiva = AgoraFixa.AddDays(-10)
            });

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.InsertAsync(cenario.VO(idLocacao: 7, data: Hoje.AddDays(-2))));

            Assert.Equal(ConstantsMessage.ErroSinistroLocacaoForaDoPeriodo, erro.Message);
        }

        [Fact]
        public async Task Abrir_ComLocacaoDeOutroVeiculo_Devolve409EInexistente404()
        {
            Cenario cenario = new Cenario();
            cenario.Sinistros.AdicionarLocacao(new Locacao { IdLocacao = 7, IdVeiculo = 55, Status = StatusLocacao.EM_ANDAMENTO, DataRetirada = AgoraFixa.AddDays(-5) });

            BusinessException outro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.InsertAsync(cenario.VO(idLocacao: 7)));
            NotFoundException inexistente = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.InsertAsync(cenario.VO(idLocacao: 8)));

            Assert.Equal(ConstantsMessage.ErroSinistroLocacaoOutroVeiculo, outro.Message);
            Assert.Equal(ConstantsMessage.ErroSinistroLocacaoNaoEncontrada, inexistente.Message);
        }

        [Fact]
        public async Task Abrir_ComSeguradoraForaDoAr_GravaOSinistroSemProtocoloEAvisa()
        {
            Cenario cenario = new Cenario();
            cenario.Seguradora.FalharAbertura = true;
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro));

            Assert.Single(cenario.Sinistros.Sinistros);
            Assert.Null(retorno.ProtocoloSeguradora);
            Assert.Equal(ConstantsMessage.ErroAbrirSinistroNaSeguradora, retorno.AvisoSeguradora);
            Assert.NotEmpty(cenario.Log.Entries);
        }

        [Fact]
        public async Task Abrir_ComApolice_NaoLigaVeiculoNemApoliceNaEntidadeGravada()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));

            await cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro));

            Sinistro gravado = Assert.Single(cenario.Sinistros.Sinistros);
            Assert.Null(gravado.Veiculo);
            Assert.Null(gravado.Seguro);
        }

        [Fact]
        public async Task Abrir_ComApoliceESeguradoraRespondendo_GravaOProtocoloUmaVezERetornaOsDadosLidos()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro));

            (int IdSinistro, string Protocolo) chamada = Assert.Single(cenario.Sinistros.ChamadasUpdateProtocolo);
            Assert.Equal(retorno.IdSinistro, chamada.IdSinistro);
            Assert.Equal("PROT-SIN-" + retorno.IdSinistro, chamada.Protocolo);
            Assert.Equal("PROT-SIN-" + retorno.IdSinistro, retorno.ProtocoloSeguradora);
            Assert.Equal("ABC1D23", retorno.PlacaVeiculo);
            Assert.Equal("AP-100", retorno.NumeroApolice);
            Assert.Equal("Porto Seguro", retorno.Seguradora);
            Assert.Null(retorno.AvisoSeguradora);
        }

        [Fact]
        public async Task Abrir_ComApoliceSeguradoraFalhando_NaoGravaProtocoloMasMantemSinistroEAbertura()
        {
            Cenario cenario = new Cenario();
            cenario.Seguradora.FalharAbertura = true;
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(cenario.VO(idSeguro: seguro.IdSeguro));

            Assert.Empty(cenario.Sinistros.ChamadasUpdateProtocolo);
            Assert.Null(retorno.ProtocoloSeguradora);
            Assert.Equal(ConstantsMessage.ErroAbrirSinistroNaSeguradora, retorno.AvisoSeguradora);
            Sinistro gravado = Assert.Single(cenario.Sinistros.Sinistros);
            Assert.Null(gravado.ProtocoloSeguradora);
            Assert.Equal(seguro.IdSeguro, gravado.IdSeguro);
            SinistroHistorico abertura = Assert.Single(cenario.Sinistros.Historico);
            Assert.Equal(StatusSinistro.ABERTO, abertura.StatusNovo);
        }

        [Fact]
        public async Task Abrir_TextosComEspacos_GravaAparadoEDescricaoVaziaNula()
        {
            Cenario cenario = new Cenario();
            SinistroVO vo = cenario.VO();
            vo.Descricao = "   ";
            vo.ValorPrejuizo = 1500.5m;

            ReturnSinistroVO retorno = await cenario.Servico.InsertAsync(vo);

            Assert.Null(cenario.Sinistros.Sinistros[0].Descricao);
            Assert.Equal(StaticMethods.FormateToMonetary(1500.5m), retorno.ValorPrejuizoStr);
            Assert.Equal(StaticMethods.FormateDateToPTBR(Hoje), retorno.DataOcorrenciaStr);
        }

        // --- Listagem e consulta ---

        [Fact]
        public async Task Listar_FiltraPorStatusEPaginaDoMaisRecente()
        {
            Cenario cenario = new Cenario();
            cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-10));
            Sinistro recente = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));
            cenario.SemearSinistro(StatusSinistro.ENCERRADO, Hoje.AddDays(-5));

            PaginaVO<ReturnSinistroVO> pagina = await cenario.Servico.GetAllAsync(new FiltroSinistroVO { Status = StatusSinistro.ABERTO, TamanhoPagina = 1 });

            Assert.Equal(2, pagina.Total);
            Assert.Equal(recente.IdSinistro, Assert.Single(pagina.Itens).IdSinistro);
        }

        [Fact]
        public async Task Consultar_Inexistente_Devolve404()
        {
            Cenario cenario = new Cenario();

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetByIdAsync(42));

            Assert.Equal(ConstantsMessage.ErroSinistroNaoEncontrado, erro.Message);
        }

        // --- Acompanhamento (P9-BE-03) ---

        [Fact]
        public async Task AlterarStatus_PeloCaminhoPermitido_MudaERegistraAutorDataEObservacao()
        {
            Cenario cenario = new Cenario();
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));

            ReturnSinistroVO retorno = await cenario.Servico.AlterarStatusAsync(sinistro.IdSinistro, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE, Observacao = "  Documentos enviados  " });

            Assert.Equal("EM_ANALISE", retorno.Status);
            SinistroHistorico registro = Assert.Single(cenario.Sinistros.Historico);
            Assert.Equal(StatusSinistro.ABERTO, registro.StatusAnterior);
            Assert.Equal(StatusSinistro.EM_ANALISE, registro.StatusNovo);
            Assert.Equal(OrigemHistoricoSinistro.FUNCIONARIO, registro.Origem);
            Assert.Equal(IdFuncionarioDoContexto, registro.IdFuncionario);
            Assert.Equal(AgoraFixa, registro.DataAlteracao);
            Assert.Equal("Documentos enviados", registro.Observacao);
        }

        /// <summary>O PATCH de status devolve a marca, o modelo e o nome do cliente da locacao do sinistro atualizado.</summary>
        [Fact]
        public async Task AlterarStatus_DevolveMarcaModeloENomeDoClienteDaLocacao()
        {
            Cenario cenario = new Cenario();
            cenario.Sinistros.AdicionarLocacao(new Locacao
            {
                IdLocacao = 7,
                IdVeiculo = cenario.Veiculo.IdVeiculo,
                Status = StatusLocacao.EM_ANDAMENTO,
                DataRetirada = AgoraFixa.AddDays(-5),
                Cliente = new Cliente { Nome = "João Pereira" }
            });
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));
            sinistro.IdLocacao = 7;

            ReturnSinistroVO retorno = await cenario.Servico.AlterarStatusAsync(sinistro.IdSinistro, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE });

            Assert.Equal("Fiat", retorno.MarcaVeiculo);
            Assert.Equal("Toro", retorno.ModeloVeiculo);
            Assert.Equal("João Pereira", retorno.NomeClienteLocacao);
        }

        [Theory]
        [InlineData(StatusSinistro.ABERTO, StatusSinistro.APROVADO)]
        [InlineData(StatusSinistro.ABERTO, StatusSinistro.ENCERRADO)]
        [InlineData(StatusSinistro.EM_ANALISE, StatusSinistro.ABERTO)]
        [InlineData(StatusSinistro.APROVADO, StatusSinistro.NEGADO)]
        [InlineData(StatusSinistro.ENCERRADO, StatusSinistro.ABERTO)]
        [InlineData(StatusSinistro.ABERTO, StatusSinistro.ABERTO)]
        public async Task AlterarStatus_ForaDosCaminhos_Devolve409ENaoRegistra(StatusSinistro atual, StatusSinistro novo)
        {
            Cenario cenario = new Cenario();
            Sinistro sinistro = cenario.SemearSinistro(atual, Hoje.AddDays(-1));

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.AlterarStatusAsync(sinistro.IdSinistro, new AlteracaoStatusSinistroVO { Status = novo }));

            Assert.Equal(string.Format(ConstantsMessage.ErroSinistroTransicaoInvalida, atual, novo), erro.Message);
            Assert.Equal(atual, cenario.Sinistros.Sinistros[0].Status);
            Assert.Empty(cenario.Sinistros.Historico);
        }

        [Fact]
        public async Task AlterarStatus_PercorreOCaminhoCompletoEALinhaDoTempoTemCadaMudanca()
        {
            Cenario cenario = new Cenario();
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));
            cenario.Sinistros.AdicionarFuncionario(new Funcionario { IdFuncionario = IdFuncionarioDoContexto, Nome = "Ana Souza" });

            foreach (StatusSinistro novo in new[] { StatusSinistro.EM_ANALISE, StatusSinistro.NEGADO, StatusSinistro.ENCERRADO })
            {
                cenario.Relogio.Agora = cenario.Relogio.Agora.AddHours(1);
                await cenario.Servico.AlterarStatusAsync(sinistro.IdSinistro, new AlteracaoStatusSinistroVO { Status = novo });
            }

            List<ReturnSinistroHistoricoVO> linha = await cenario.Servico.GetHistoricoAsync(sinistro.IdSinistro);

            Assert.Equal(new[] { "EM_ANALISE", "NEGADO", "ENCERRADO" }, linha.Select(x => x.StatusNovo));
            Assert.Equal(new[] { "ABERTO", "EM_ANALISE", "NEGADO" }, linha.Select(x => x.StatusAnterior));
            Assert.All(linha, x => Assert.Equal("Ana Souza", x.Autor));
            Assert.Equal(StaticMethods.FormateDateTimeToPTBR(AgoraFixa.AddHours(3)), linha[2].DataAlteracaoStr);
        }

        [Fact]
        public async Task AlterarStatus_QuandoOutraMudancaGravouNoMeio_Devolve409()
        {
            Cenario cenario = new Cenario();
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));
            cenario.Sinistros.SimularStatusMudouNoMeio = true;

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.AlterarStatusAsync(sinistro.IdSinistro, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE }));

            Assert.Equal(ConstantsMessage.ErroSinistroAlteradoAoMesmoTempo, erro.Message);
        }

        [Fact]
        public async Task Sincronizar_GravaAsMudancasNovasDaSeguradoraComAOrigemEADataDela()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1), seguro.IdSeguro, "PROT-1");
            DateTime analise = AgoraFixa.AddHours(-5);
            DateTime aprovado = AgoraFixa.AddHours(-1);
            cenario.Seguradora.EventosDaConsulta.Add(new SinistroEventoSeguradora { StatusAnterior = null, StatusNovo = StatusSinistro.ABERTO, DataAlteracao = AgoraFixa.AddDays(-1) });
            cenario.Seguradora.EventosDaConsulta.Add(new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.EM_ANALISE, StatusNovo = StatusSinistro.APROVADO, DataAlteracao = aprovado, Observacao = "Aprovado pela regulação" });
            cenario.Seguradora.EventosDaConsulta.Add(new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.ABERTO, StatusNovo = StatusSinistro.EM_ANALISE, DataAlteracao = analise });

            ReturnSinistroVO retorno = await cenario.Servico.SincronizarAsync(sinistro.IdSinistro);

            Assert.Equal("APROVADO", retorno.Status);
            Assert.Equal(2, cenario.Sinistros.Historico.Count);
            Assert.All(cenario.Sinistros.Historico, x => Assert.Equal(OrigemHistoricoSinistro.SEGURADORA, x.Origem));
            Assert.All(cenario.Sinistros.Historico, x => Assert.Null(x.IdFuncionario));
            Assert.Equal(new[] { analise, aprovado }, cenario.Sinistros.Historico.Select(x => x.DataAlteracao));
            Assert.Equal("Aprovado pela regulação", cenario.Sinistros.Historico[1].Observacao);

            List<ReturnSinistroHistoricoVO> linha = await cenario.Servico.GetHistoricoAsync(sinistro.IdSinistro);
            Assert.All(linha, x => Assert.Equal(ConstantsMessage.AutorSeguradora, x.Autor));
        }

        /// <summary>A sincronizacao devolve a marca, o modelo e o nome do cliente da locacao, lidos do sinistro atualizado.</summary>
        [Fact]
        public async Task Sincronizar_DevolveMarcaModeloENomeDoClienteDaLocacao()
        {
            Cenario cenario = new Cenario();
            cenario.Sinistros.AdicionarLocacao(new Locacao
            {
                IdLocacao = 7,
                IdVeiculo = cenario.Veiculo.IdVeiculo,
                Status = StatusLocacao.EM_ANDAMENTO,
                DataRetirada = AgoraFixa.AddDays(-5),
                Cliente = new Cliente { Nome = "João Pereira" }
            });
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1), seguro.IdSeguro, "PROT-1");
            sinistro.IdLocacao = 7;
            cenario.Seguradora.EventosDaConsulta.Add(new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.ABERTO, StatusNovo = StatusSinistro.EM_ANALISE, DataAlteracao = AgoraFixa.AddHours(-2) });

            ReturnSinistroVO retorno = await cenario.Servico.SincronizarAsync(sinistro.IdSinistro);

            Assert.Equal("EM_ANALISE", retorno.Status);
            Assert.Equal("Fiat", retorno.MarcaVeiculo);
            Assert.Equal("Toro", retorno.ModeloVeiculo);
            Assert.Equal("João Pereira", retorno.NomeClienteLocacao);
        }

        [Fact]
        public async Task Sincronizar_DuasVezes_NaoDuplicaALinhaDoTempo()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1), seguro.IdSeguro, "PROT-1");
            cenario.Seguradora.EventosDaConsulta.Add(new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.ABERTO, StatusNovo = StatusSinistro.EM_ANALISE, DataAlteracao = AgoraFixa.AddHours(-2) });

            await cenario.Servico.SincronizarAsync(sinistro.IdSinistro);
            await cenario.Servico.SincronizarAsync(sinistro.IdSinistro);

            Assert.Single(cenario.Sinistros.Historico);
        }

        [Fact]
        public async Task Sincronizar_SemProtocolo_PedeAAberturaDeNovo()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            Sinistro sinistro = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1), seguro.IdSeguro, null);

            ReturnSinistroVO retorno = await cenario.Servico.SincronizarAsync(sinistro.IdSinistro);

            Assert.Equal("PROT-SIN-" + sinistro.IdSinistro, retorno.ProtocoloSeguradora);
            Assert.Single(cenario.Seguradora.Aberturas);
        }

        [Fact]
        public async Task Sincronizar_SemApolice_Devolve409EComSeguradoraForaDoAr_Propaga()
        {
            Cenario cenario = new Cenario();
            Sinistro semApolice = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1));
            Seguro seguro = cenario.SemearApolice(Hoje.AddDays(-100), Hoje.AddDays(200));
            Sinistro comApolice = cenario.SemearSinistro(StatusSinistro.ABERTO, Hoje.AddDays(-1), seguro.IdSeguro, "PROT-1");
            cenario.Seguradora.FalharConsulta = true;

            BusinessException erro = await Assert.ThrowsAsync<BusinessException>(() => cenario.Servico.SincronizarAsync(semApolice.IdSinistro));
            await Assert.ThrowsAsync<IntegrationException>(() => cenario.Servico.SincronizarAsync(comApolice.IdSinistro));

            Assert.Equal(ConstantsMessage.ErroSinistroSemApolice, erro.Message);
        }

        [Fact]
        public async Task Historico_DeSinistroInexistente_Devolve404()
        {
            Cenario cenario = new Cenario();

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetHistoricoAsync(42));
        }

        [Fact]
        public void RegistrosNovosDaSeguradora_IgnoraEventoQueNaoSaiDoStatusAtual()
        {
            List<SinistroEventoSeguradora> eventos = new List<SinistroEventoSeguradora>
            {
                new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.ABERTO, StatusNovo = StatusSinistro.EM_ANALISE, DataAlteracao = AgoraFixa.AddHours(-3) },
                new SinistroEventoSeguradora { StatusAnterior = StatusSinistro.EM_ANALISE, StatusNovo = StatusSinistro.NEGADO, DataAlteracao = AgoraFixa.AddHours(-1) }
            };

            // O funcionário já tinha posto EM_ANALISE: só a negativa é nova.
            List<SinistroHistorico> novos = SinistroService.RegistrosNovosDaSeguradora(StatusSinistro.EM_ANALISE, eventos);

            SinistroHistorico registro = Assert.Single(novos);
            Assert.Equal(StatusSinistro.EM_ANALISE, registro.StatusAnterior);
            Assert.Equal(StatusSinistro.NEGADO, registro.StatusNovo);
        }

        [Fact]
        public void RegistrosNovosDaSeguradora_CortaAObservacaoNoTamanhoDaColuna()
        {
            List<SinistroEventoSeguradora> eventos = new List<SinistroEventoSeguradora>
            {
                new SinistroEventoSeguradora { StatusNovo = StatusSinistro.EM_ANALISE, DataAlteracao = AgoraFixa, Observacao = new string('a', 600) }
            };

            SinistroHistorico registro = Assert.Single(SinistroService.RegistrosNovosDaSeguradora(StatusSinistro.ABERTO, eventos));

            Assert.Equal(ConstantsValues.TamanhoMaximoObservacaoSinistro, registro.Observacao!.Length);
        }

        private sealed class Cenario
        {
            private int _proximoSeguro = 100;

            public Cenario()
            {
                Sinistros = new FakeSinistroRepository();
                Veiculos = new FakeVeiculoRepository();
                Seguros = new FakeSeguroRepository();
                Seguradora = new FakeSeguradoraGateway();
                Log = new FakeLogService();
                Relogio = new FakeRelogio(AgoraFixa);
                Veiculo = SemearVeiculo("ABC1D23");

                MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<SinistroProfile>(), NullLoggerFactory.Instance);
                Servico = new SinistroService(Sinistros, Veiculos, Seguros, Seguradora, ContextoEmpresaDeTeste.Criar(), Relogio, configuracao.CreateMapper(), Log);
            }

            public FakeSinistroRepository Sinistros { get; }

            public FakeVeiculoRepository Veiculos { get; }

            public FakeSeguroRepository Seguros { get; }

            public FakeSeguradoraGateway Seguradora { get; }

            public FakeLogService Log { get; }

            public FakeRelogio Relogio { get; }

            public Veiculo Veiculo { get; }

            public SinistroService Servico { get; }

            public Veiculo SemearVeiculo(string placa)
            {
                Veiculo veiculo = new Veiculo
                {
                    IdCategoria = 1,
                    Placa = placa,
                    Chassi = "9BWZZZ377VT004251",
                    Renavam = "12345678901",
                    Marca = "Fiat",
                    Modelo = "Toro",
                    AnoFabricacao = 2022,
                    AnoModelo = 2023,
                    ValorDiaria = 150m
                };
                Veiculos.Adicionar(veiculo);
                Veiculo semeado = Veiculos.Veiculos.Last();
                Sinistros.AdicionarVeiculo(semeado);

                return semeado;
            }

            public Seguro SemearApolice(DateOnly inicio, DateOnly fim, int? idVeiculo = null)
            {
                Seguro seguro = new Seguro
                {
                    IdSeguro = _proximoSeguro,
                    IdVeiculo = idVeiculo ?? Veiculo.IdVeiculo,
                    Seguradora = "Porto Seguro",
                    NumeroApolice = "AP-" + _proximoSeguro,
                    DataInicio = inicio,
                    DataFim = fim,
                    ValorPremio = 1200m
                };
                _proximoSeguro++;
                Seguros.Adicionar(seguro);
                Sinistros.AdicionarSeguro(seguro);

                return seguro;
            }

            public Sinistro SemearSinistro(StatusSinistro status, DateOnly data, int? idSeguro = null, string? protocolo = null)
            {
                return Sinistros.Adicionar(new Sinistro
                {
                    IdVeiculo = Veiculo.IdVeiculo,
                    IdSeguro = idSeguro,
                    DataOcorrencia = data,
                    Tipo = TipoSinistro.COLISAO,
                    Status = status,
                    ProtocoloSeguradora = protocolo,
                    CreatedAt = AgoraFixa.AddDays(-1)
                });
            }

            public SinistroVO VO(int? idSeguro = null, int? idLocacao = null, DateOnly? data = null)
            {
                return new SinistroVO
                {
                    IdVeiculo = Veiculo.IdVeiculo,
                    IdSeguro = idSeguro,
                    IdLocacao = idLocacao,
                    DataOcorrencia = data ?? Hoje,
                    Tipo = TipoSinistro.COLISAO,
                    Descricao = "Batida leve no estacionamento"
                };
            }
        }
    }
}
