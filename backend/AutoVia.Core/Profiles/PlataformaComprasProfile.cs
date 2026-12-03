using AutoMapper;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;

namespace AutoVia.Core.Profiles
{
    /// <summary>
    /// Mapeamento das linhas de alugueis da plataforma (tipos fechados do repositorio) para os VOs de retorno. Formata as datas
    /// com StaticMethods, calcula o codigo da reserva e as diarias pelas regras prontas. A situacao ATRASADA da locacao e
    /// calculada pelo servico, com o mesmo agora da consulta.
    /// </summary>
    public class PlataformaComprasProfile : Profile
    {
        public PlataformaComprasProfile()
        {
            CreateMap<PlataformaReservaLinha, ReturnPlataformaReservaLinhaVO>()
                .ForMember(dest => dest.Codigo, opt => opt.MapFrom(src => RegrasReserva.FormateCodigoReserva(src.IdReserva)))
                .ForMember(dest => dest.DataReservaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataReserva)))
                .ForMember(dest => dest.DataRetiradaPrevistaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataRetiradaPrevista)))
                .ForMember(dest => dest.DataDevolucaoPrevistaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataDevolucaoPrevista)))
                .ForMember(dest => dest.Diarias, opt => opt.MapFrom(src => RegrasPlataformaAluguel.Diarias(src.DataRetiradaPrevista, src.DataDevolucaoPrevista)));

            CreateMap<PlataformaReservaDetalheLinha, ReturnPlataformaReservaDetalheVO>()
                .IncludeBase<PlataformaReservaLinha, ReturnPlataformaReservaLinhaVO>()
                .ForMember(dest => dest.AnoModelo, opt => opt.MapFrom(src => src.AnoModelo))
                .ForMember(dest => dest.Cor, opt => opt.MapFrom(src => src.Cor))
                .ForMember(dest => dest.Placa, opt => opt.MapFrom(src => src.Placa))
                .ForMember(dest => dest.IdLocacaoOriginada, opt => opt.Ignore())
                .ForMember(dest => dest.SituacaoLocacaoOriginada, opt => opt.Ignore());

            CreateMap<PlataformaLocacaoLinha, ReturnPlataformaLocacaoLinhaVO>()
                .ForMember(dest => dest.CodigoReserva, opt => opt.MapFrom(src => src.IdReserva.HasValue ? RegrasReserva.FormateCodigoReserva(src.IdReserva.Value) : null))
                .ForMember(dest => dest.DataRetiradaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataRetirada)))
                .ForMember(dest => dest.DataDevolucaoPrevistaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataDevolucaoPrevista)))
                .ForMember(dest => dest.DataDevolucaoEfetivaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataDevolucaoEfetiva)));

            CreateMap<PlataformaLocacaoDetalheLinha, ReturnPlataformaLocacaoDetalheVO>()
                .IncludeBase<PlataformaLocacaoLinha, ReturnPlataformaLocacaoLinhaVO>()
                .ForMember(dest => dest.AnoModelo, opt => opt.MapFrom(src => src.AnoModelo))
                .ForMember(dest => dest.Cor, opt => opt.MapFrom(src => src.Cor))
                .ForMember(dest => dest.Placa, opt => opt.MapFrom(src => src.Placa))
                .ForMember(dest => dest.KmSaida, opt => opt.MapFrom(src => src.KmSaida))
                .ForMember(dest => dest.KmChegada, opt => opt.MapFrom(src => src.KmChegada));

            CreateMap<PlataformaVendaLinha, ReturnPlataformaVendaLinhaVO>()
                .ForMember(dest => dest.DataVendaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateToPTBR(src.DataVenda)));

            CreateMap<PlataformaVendaDetalheLinha, ReturnPlataformaVendaDetalheVO>()
                .IncludeBase<PlataformaVendaLinha, ReturnPlataformaVendaLinhaVO>()
                .ForMember(dest => dest.Placa, opt => opt.MapFrom(src => src.Placa))
                .ForMember(dest => dest.Cor, opt => opt.MapFrom(src => src.Cor))
                .ForMember(dest => dest.StatusVeiculo, opt => opt.MapFrom(src => src.StatusVeiculo));

            CreateMap<PlataformaPropostaLinha, ReturnPlataformaPropostaLinhaVO>()
                .ForMember(dest => dest.DataPropostaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataProposta)));

            CreateMap<PlataformaPropostaDetalheLinha, ReturnPlataformaPropostaDetalheVO>()
                .IncludeBase<PlataformaPropostaLinha, ReturnPlataformaPropostaLinhaVO>()
                .ForMember(dest => dest.Placa, opt => opt.MapFrom(src => src.Placa))
                .ForMember(dest => dest.Cor, opt => opt.MapFrom(src => src.Cor))
                .ForMember(dest => dest.ValorUltimaParcela, opt => opt.MapFrom(src => src.ValorUltimaParcela))
                .ForMember(dest => dest.StatusVeiculo, opt => opt.MapFrom(src => src.StatusVeiculo));
        }
    }
}
