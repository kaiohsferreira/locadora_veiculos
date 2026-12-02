using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Plataforma;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using Microsoft.Extensions.Logging.Abstractions;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Validadores de entrada e perfil do AutoMapper da area da plataforma de locadoras: busca acima de 60, situacao fora do enum,
    /// pagina invalida, ativo ausente, configuracao do mapa valida e formatacao de CNPJ e de data no VO de saida.
    /// </summary>
    public class PlataformaLocadoraContratoTests
    {
        [Fact]
        public void Filtro_Padrao_EValido()
        {
            FiltroPlataformaLocadoraVOValidator validador = new FiltroPlataformaLocadoraVOValidator();

            Assert.True(validador.Validate(new FiltroPlataformaLocadoraVO()).IsValid);
        }

        [Fact]
        public void Filtro_BuscaCom60Caracteres_EValida()
        {
            FiltroPlataformaLocadoraVOValidator validador = new FiltroPlataformaLocadoraVOValidator();
            string busca = new string('a', ConstantsValues.TamanhoMaximoBuscaPlataformaLocadora);

            Assert.True(validador.Validate(new FiltroPlataformaLocadoraVO { Busca = busca }).IsValid);
        }

        [Fact]
        public void Filtro_BuscaAcima60_EInvalida()
        {
            FiltroPlataformaLocadoraVOValidator validador = new FiltroPlataformaLocadoraVOValidator();
            string busca = new string('a', ConstantsValues.TamanhoMaximoBuscaPlataformaLocadora + 1);

            Assert.False(validador.Validate(new FiltroPlataformaLocadoraVO { Busca = busca }).IsValid);
        }

        [Fact]
        public void Filtro_SituacaoForaDoEnum_EInvalida()
        {
            FiltroPlataformaLocadoraVOValidator validador = new FiltroPlataformaLocadoraVOValidator();

            Assert.False(validador.Validate(new FiltroPlataformaLocadoraVO { Situacao = (SituacaoLocadoraFiltro)99 }).IsValid);
        }

        [Fact]
        public void Filtro_PaginaZeroOuTamanhoAcima100_SaoInvalidos()
        {
            FiltroPlataformaLocadoraVOValidator validador = new FiltroPlataformaLocadoraVOValidator();

            Assert.False(validador.Validate(new FiltroPlataformaLocadoraVO { Pagina = 0 }).IsValid);
            Assert.False(validador.Validate(new FiltroPlataformaLocadoraVO { TamanhoPagina = 101 }).IsValid);
        }

        [Fact]
        public void Situacao_AtivoAusente_EInvalida_E_AtivoPreenchidoEValido()
        {
            SituacaoLocadoraVOValidator validador = new SituacaoLocadoraVOValidator();

            Assert.False(validador.Validate(new SituacaoLocadoraVO()).IsValid);
            Assert.True(validador.Validate(new SituacaoLocadoraVO { Ativo = false }).IsValid);
            Assert.True(validador.Validate(new SituacaoLocadoraVO { Ativo = true }).IsValid);
        }

        [Fact]
        public void Perfil_ConfiguracaoDoMapaEValida()
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaLocadoraProfile>(), NullLoggerFactory.Instance);

            configuracao.AssertConfigurationIsValid();
        }

        [Fact]
        public void Perfil_FormataCnpjEDataNoVoDeSaida()
        {
            IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaLocadoraProfile>(), NullLoggerFactory.Instance).CreateMapper();
            Empresa empresa = new Empresa
            {
                IdEmpresa = 7,
                NomeFantasia = "Locadora Teste",
                Cnpj = "12345678000199",
                Cidade = "Campinas",
                Uf = "SP",
                Ativo = false,
                CreatedAt = new DateTime(2026, 11, 1, 10, 30, 0)
            };

            ReturnPlataformaLocadoraDetalheVO detalhe = mapper.Map<ReturnPlataformaLocadoraDetalheVO>(empresa);

            Assert.Equal(StaticMethods.FormateCnpj("12345678000199"), detalhe.Cnpj);
            Assert.Equal(StaticMethods.FormateDateTimeToPTBR(new DateTime(2026, 11, 1, 10, 30, 0)), detalhe.DataCadastro);
            Assert.False(detalhe.Ativo);
            Assert.Equal(7, detalhe.IdEmpresa);
        }

        /// <summary>O mapa da lista devolve exatamente o tipo da lista (ReturnPlataformaLocadoraVO), e nao o tipo do detalhe.</summary>
        [Fact]
        public void Perfil_MapaDaListaDevolveOTipoDaLista()
        {
            IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<PlataformaLocadoraProfile>(), NullLoggerFactory.Instance).CreateMapper();
            Empresa empresa = new Empresa
            {
                IdEmpresa = 7,
                NomeFantasia = "Locadora Teste",
                Cnpj = "12345678000199",
                Ativo = true,
                CreatedAt = new DateTime(2026, 11, 1, 10, 30, 0)
            };

            ReturnPlataformaLocadoraVO lista = mapper.Map<ReturnPlataformaLocadoraVO>(empresa);

            Assert.Equal(typeof(ReturnPlataformaLocadoraVO), lista.GetType());
            Assert.Equal(StaticMethods.FormateCnpj("12345678000199"), lista.Cnpj);
        }
    }
}
