using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Contratos;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Xunit;

namespace AutoVia.Tests.Contratos
{
    /// <summary>
    /// Contrato da locacao na visao da plataforma (tela 08): a tabela de cobrancas do documento e a configuracao da locadora do
    /// veiculo, nunca a da operadora do contexto. Fora da visao, o documento continua com a configuracao da locadora do contexto.
    /// O repositorio de locacao e um fake: ele simula so a locadora do veiculo que a consulta devolve.
    /// </summary>
    public sealed class ContratoLocacaoVisaoTests
    {
        private const int IdOperadora = 9;
        private const int IdLocadoraDoVeiculo = 1;
        private const int IdOutraLocadora = 2;
        private const int IdLocacao = 10;
        private const int IdFuncionario = 20;
        private const int IdCategoria = 1;
        private const int FranquiaDaLocadoraDoVeiculo = 200;
        private const int FranquiaDeOutraLocadora = 999;
        private const string NomeDoCliente = "Maria Souza";
        private const string CpfDoCliente = "12345678909";
        private static readonly DateTime Agora = new DateTime(2026, 11, 26, 15, 0, 0);
        private static readonly DateTime Retirada = new DateTime(2026, 11, 20, 10, 0, 0);

        [Fact]
        public async Task VisaoDaPlataforma_UsaAConfiguracaoDaLocadoraDoVeiculo_NaDaOperadora()
        {
            ContextoEmpresa contexto = CriarEquipe();
            FakeCobrancasExtrasRepository cobrancas = new FakeCobrancasExtrasRepository(contexto);
            cobrancas.Configuracoes.Add(CriarConfiguracao(1, IdLocadoraDoVeiculo, FranquiaDaLocadoraDoVeiculo));
            cobrancas.Configuracoes.Add(CriarConfiguracao(2, IdOutraLocadora, FranquiaDeOutraLocadora));
            ContratoLocacaoService servico = MontarServico(contexto, IdLocadoraDoVeiculo, cobrancas);

            ReturnContratoLocacaoVO retorno = await servico.ObterAsync(IdLocacao);

            Assert.NotNull(retorno.Documento!.TabelaCobrancas);
            Assert.Equal(FranquiaDaLocadoraDoVeiculo, retorno.Documento!.TabelaCobrancas!.FranquiaKm);
        }

        [Fact]
        public async Task VisaoDaPlataforma_SemConfiguracaoDaLocadoraDoVeiculo_NaoUsaADeOutraLocadora()
        {
            ContextoEmpresa contexto = CriarEquipe();
            FakeCobrancasExtrasRepository cobrancas = new FakeCobrancasExtrasRepository(contexto);
            cobrancas.Configuracoes.Add(CriarConfiguracao(2, IdOutraLocadora, FranquiaDeOutraLocadora));
            ContratoLocacaoService servico = MontarServico(contexto, IdLocadoraDoVeiculo, cobrancas);

            ReturnContratoLocacaoVO retorno = await servico.ObterAsync(IdLocacao);

            Assert.Null(retorno.Documento!.TabelaCobrancas);
        }

        [Fact]
        public async Task ForaDaVisao_LocadoraDoContexto_UsaAConfiguracaoDeHoje()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdLocadoraDoVeiculo, IdFuncionario, CargoFuncionario.ATENDENTE, false, TipoFuncionario.LOCADORA);
            FakeCobrancasExtrasRepository cobrancas = new FakeCobrancasExtrasRepository(contexto);
            cobrancas.Configuracoes.Add(CriarConfiguracao(1, IdLocadoraDoVeiculo, FranquiaDaLocadoraDoVeiculo));
            ContratoLocacaoService servico = MontarServico(contexto, IdLocadoraDoVeiculo, cobrancas);

            ReturnContratoLocacaoVO retorno = await servico.ObterAsync(IdLocacao);

            Assert.Equal(FranquiaDaLocadoraDoVeiculo, retorno.Documento!.TabelaCobrancas!.FranquiaKm);
        }

        /// <summary>Contexto da equipe AutoVia na operadora, com a visao da plataforma ligada e sem locadora escolhida.</summary>
        private static ContextoEmpresa CriarEquipe()
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdOperadora, IdFuncionario, CargoFuncionario.ATENDENTE, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(null);

            return contexto;
        }

        private static ContratoLocacaoService MontarServico(ContextoEmpresa contexto, int idEmpresaVisivel, FakeCobrancasExtrasRepository cobrancas)
        {
            FakeContratoLocacaoRepository contratos = new FakeContratoLocacaoRepository(() => idEmpresaVisivel);
            contratos.Locacoes.Add(CriarLocacao(idEmpresaVisivel));
            FakeVistoriaRepository vistorias = new FakeVistoriaRepository();
            vistorias.Vistorias.Add(CriarEntrada());

            return new ContratoLocacaoService(contratos, vistorias, cobrancas, contexto, new FakeRelogio(Agora), new FakeLogService());
        }

        private static ConfiguracaoCobrancaExtra CriarConfiguracao(int idConfiguracao, int idEmpresa, int franquiaKm)
        {
            return new ConfiguracaoCobrancaExtra
            {
                IdConfiguracao = idConfiguracao, IdEmpresa = idEmpresa, IdCategoria = IdCategoria, Versao = 3,
                BaseFranquia = ConstantsMessage.CobrancasExtrasPorDiaria, FranquiaKm = franquiaKm, ValorKmExcedente = 1.5m,
                ValorTanqueCompleto = 300m, ToleranciaAtrasoMinutos = 30, UnidadeAtraso = ConstantsMessage.CobrancasExtrasHora,
                FracionamentoAtraso = ConstantsMessage.CobrancasExtrasProporcional, ValorUnidadeAtraso = 20m, BaseAvarias = "ESTIMADO"
            };
        }

        private static Locacao CriarLocacao(int idEmpresaDoVeiculo)
        {
            return new Locacao
            {
                IdLocacao = IdLocacao, Status = StatusLocacao.EM_ANDAMENTO, DataRetirada = Retirada,
                DataDevolucaoPrevista = Retirada.Date.AddDays(2), ValorDiaria = 199.90m, ValorCaucao = 500m, KmSaida = 100,
                Veiculo = new Veiculo
                {
                    IdVeiculo = 1, IdEmpresa = idEmpresaDoVeiculo, IdCategoria = IdCategoria, Marca = "Fiat", Modelo = "Toro", Placa = "ABC1D23",
                    Chassi = "9BD000000000001", Renavam = "12345678901", AnoFabricacao = 2025, AnoModelo = 2026, Cor = "Branca",
                    Empresa = new Empresa
                    {
                        IdEmpresa = idEmpresaDoVeiculo, RazaoSocial = "Locadora Teste Ltda", NomeFantasia = "Locadora Teste", Cnpj = "12345678000199",
                        Telefone = "3133334444", Email = "contato@teste.com", Cep = "30100000", Logradouro = "Rua A", Numero = "10",
                        Bairro = "Centro", Cidade = "Belo Horizonte", Uf = "MG"
                    }
                },
                Cliente = new Cliente { Nome = NomeDoCliente, Cpf = CpfDoCliente, CnhNumero = "12345678900", CnhValidade = new DateOnly(2030, 1, 1) }
            };
        }

        private static Vistoria CriarEntrada()
        {
            return new Vistoria
            {
                IdVistoria = 1, IdLocacao = IdLocacao, IdFuncionario = IdFuncionario, Tipo = TipoVistoria.ENTRADA,
                DataHora = Retirada, KmRegistrado = 100, NivelCombustivel = 0.75m
            };
        }
    }
}
