using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;

namespace AutoVia.Core.Profiles
{
    /// <summary>
    /// Mapeamentos do sinistro (P9-BE-02 e P9-BE-03): sinistro e linha do tempo viram os VOs de retorno, com os textos
    /// formatados e sem quebrar se uma navegação vier nula.
    /// </summary>
    public class SinistroProfile : Profile
    {
        public SinistroProfile()
        {
            CreateMap<Sinistro, ReturnSinistroVO>()
                .ForMember(dest => dest.PlacaVeiculo, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Placa : string.Empty))
                .ForMember(dest => dest.MarcaVeiculo, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Marca : string.Empty))
                .ForMember(dest => dest.ModeloVeiculo, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Modelo : string.Empty))
                .ForMember(dest => dest.NomeClienteLocacao, opt => opt.MapFrom(src => src.Locacao != null && src.Locacao.Cliente != null ? src.Locacao.Cliente.Nome : null))
                .ForMember(dest => dest.NumeroApolice, opt => opt.MapFrom(src => src.Seguro != null ? src.Seguro.NumeroApolice : null))
                .ForMember(dest => dest.Seguradora, opt => opt.MapFrom(src => src.Seguro != null ? src.Seguro.Seguradora : null))
                .ForMember(dest => dest.DataOcorrenciaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateToPTBR(src.DataOcorrencia)))
                .ForMember(dest => dest.Tipo, opt => opt.MapFrom(src => src.Tipo.ToString()))
                .ForMember(dest => dest.ValorPrejuizoStr, opt => opt.MapFrom(src => src.ValorPrejuizo.HasValue ? StaticMethods.FormateToMonetary(src.ValorPrejuizo.Value) : string.Empty))
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()))
                .ForMember(dest => dest.DataAbertura, opt => opt.MapFrom(src => src.CreatedAt))
                .ForMember(dest => dest.DataAberturaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.CreatedAt)))
                .ForMember(dest => dest.AvisoSeguradora, opt => opt.Ignore());

            CreateMap<SinistroHistorico, ReturnSinistroHistoricoVO>()
                .ForMember(dest => dest.StatusAnterior, opt => opt.MapFrom(src => src.StatusAnterior.HasValue ? src.StatusAnterior.Value.ToString() : null))
                .ForMember(dest => dest.StatusNovo, opt => opt.MapFrom(src => src.StatusNovo.ToString()))
                .ForMember(dest => dest.Origem, opt => opt.MapFrom(src => src.Origem.ToString()))
                .ForMember(dest => dest.Autor, opt => opt.MapFrom(src => src.Origem == OrigemHistoricoSinistro.SEGURADORA
                    ? ConstantsMessage.AutorSeguradora
                    : (src.Funcionario != null ? src.Funcionario.Nome : string.Empty)))
                .ForMember(dest => dest.DataAlteracaoStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataAlteracao)));
        }
    }
}
