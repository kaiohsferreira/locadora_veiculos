using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using System;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.Contratos
{
    /// <summary>
    /// Leitura direta da tabela assinada (RegrasTabelaCobrancasContrato.Ler), sem o servico na frente: o hash do texto guardado
    /// tem de ser conferido pela propria leitura. Regra pura, sem banco.
    /// </summary>
    public sealed class TabelaCobrancasContratoLeituraTests
    {
        private const int IdLocacaoDoTeste = 10;
        private const int IdConfiguracaoDoTeste = 1;
        private static readonly DateTime Retirada = new DateTime(2026, 11, 20, 10, 0, 0);
        private static readonly DateTime DevolucaoPrevista = new DateTime(2026, 11, 22, 0, 0, 0);
        private static readonly DateTime Agora = new DateTime(2026, 11, 26, 15, 0, 0);

        private static Locacao CriarLocacao()
        {
            return new Locacao
            {
                IdLocacao = IdLocacaoDoTeste, Status = StatusLocacao.EM_ANDAMENTO, DataRetirada = Retirada,
                DataDevolucaoPrevista = DevolucaoPrevista, ValorDiaria = 199.90m, ValorCaucao = 0m, KmSaida = 100,
                Veiculo = new Veiculo
                {
                    IdVeiculo = 1, IdEmpresa = 1, IdCategoria = 1, Marca = "Fiat", Modelo = "Toro", Placa = "ABC1D23",
                    Chassi = "9BD000000000001", Renavam = "12345678901", AnoFabricacao = 2025, AnoModelo = 2026, Cor = "Branca",
                    Empresa = new Empresa
                    {
                        IdEmpresa = 1, RazaoSocial = "Locadora Teste Ltda", NomeFantasia = "Locadora Teste", Cnpj = "12345678000199",
                        Telefone = "3133334444", Email = "contato@teste.com", Cep = "30100000", Logradouro = "Rua A", Numero = "10",
                        Bairro = "Centro", Cidade = "Belo Horizonte", Uf = "MG"
                    }
                },
                Cliente = new Cliente { Nome = "Maria Souza", Cpf = "12345678909", CnhNumero = "12345678900", CnhValidade = new DateOnly(2030, 1, 1) }
            };
        }

        private static Vistoria CriarEntrada()
        {
            return new Vistoria
            {
                IdVistoria = 1, IdLocacao = IdLocacaoDoTeste, IdFuncionario = 20, Tipo = TipoVistoria.ENTRADA,
                DataHora = Retirada, KmRegistrado = 100, NivelCombustivel = 0.75m
            };
        }

        private static ConfiguracaoCobrancaExtra CriarConfiguracao()
        {
            return new ConfiguracaoCobrancaExtra
            {
                IdConfiguracao = IdConfiguracaoDoTeste, IdEmpresa = 1, IdCategoria = 1, Versao = 3, BaseFranquia = ConstantsMessage.CobrancasExtrasPorDiaria,
                FranquiaKm = 200, ValorKmExcedente = 1.5m, ValorTanqueCompleto = 300m, ToleranciaAtrasoMinutos = 30,
                UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora, FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional,
                ValorUnidadeAtraso = 20m, BaseAvarias = ConstantsMessage.CobrancasExtrasEstimativaVistoria
            };
        }

        /// <summary>Contrato assinado com tabela (versao 2) e o hash calculado sobre o texto exato gravado.</summary>
        private static ContratoLocacao CriarContratoAssinadoComTabela()
        {
            Locacao locacao = CriarLocacao();
            ContratoDocumentoVO documento = RegrasContratoLocacao.MontarDocumento(locacao.Veiculo.Empresa, locacao, locacao.Cliente,
                locacao.Veiculo, CriarEntrada(), CriarConfiguracao());
            string json = JsonSerializer.Serialize(documento, ConstantsValues.ContratoOpcoesJson);
            ContratoLocacao contrato = new ContratoLocacao
            {
                IdLocacao = IdLocacaoDoTeste, DocumentoJson = json, HashSha256 = RegrasContratoLocacao.CalcularHashSha256(json),
                NomeAssinante = "Maria Souza", AssinadoEm = Agora
            };

            return contrato;
        }

        [Fact]
        public void LeituraComOHashCertoDevolveATabelaAssinada()
        {
            ContratoLocacao contrato = CriarContratoAssinadoComTabela();

            ConfiguracaoCobrancaExtra lida = RegrasTabelaCobrancasContrato.Ler(contrato, CriarLocacao());

            Assert.Equal(IdConfiguracaoDoTeste, lida.IdConfiguracao);
            Assert.Equal(200, lida.FranquiaKm);
            Assert.Equal(1.5m, lida.ValorKmExcedente);
        }

        [Fact]
        public void TarifaDoKmTrocadaSemRecalcularOHashRecusaComoDocumentoAdulterado()
        {
            ContratoLocacao contrato = CriarContratoAssinadoComTabela();
            string tarifaOriginal = StaticMethods.FormateToMonetary(1.5m);
            string tarifaAdulterada = StaticMethods.FormateToMonetary(9.90m);
            string adulterado = contrato.DocumentoJson.Replace(tarifaOriginal, tarifaAdulterada, StringComparison.Ordinal);
            Assert.NotEqual(contrato.DocumentoJson, adulterado);
            contrato.DocumentoJson = adulterado;

            BusinessException erro = Assert.Throws<BusinessException>(() => RegrasTabelaCobrancasContrato.Ler(contrato, CriarLocacao()));

            Assert.Equal(ConstantsMessage.ErroTabelaCobrancasContrato, erro.Message);
        }
    }
}
