using AutoMapper;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;

namespace AutoVia.Core.Profiles
{
    /// <summary>
    /// Mapeamentos da venda (P6-BE-03 e P6-BE-04): venda, linha de negociação e resumo viram os VOs de retorno, com os
    /// valores formatados, o CPF mascarado e sem quebrar se uma navegação vier nula.
    /// </summary>
    public class VendaProfile : Profile
    {
        public VendaProfile()
        {
            CreateMap<Venda, ReturnVendaVO>()
                .ForMember(dest => dest.PlacaVeiculo, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Placa : string.Empty))
                .ForMember(dest => dest.Marca, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Marca : string.Empty))
                .ForMember(dest => dest.Modelo, opt => opt.MapFrom(src => src.Veiculo != null ? src.Veiculo.Modelo : string.Empty))
                .ForMember(dest => dest.NomeCliente, opt => opt.MapFrom(src => src.Cliente != null ? src.Cliente.Nome : string.Empty))
                .ForMember(dest => dest.NomeVendedor, opt => opt.MapFrom(src => src.Funcionario != null ? src.Funcionario.Nome : string.Empty))
                .ForMember(dest => dest.DataVendaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateToPTBR(src.DataVenda)))
                .ForMember(dest => dest.ValorVendaStr, opt => opt.MapFrom(src => StaticMethods.FormateToMonetary(src.ValorVenda)))
                .ForMember(dest => dest.FormaPagamento, opt => opt.MapFrom(src => src.FormaPagamento.ToString()))
                .ForMember(dest => dest.StatusDocumentacao, opt => opt.MapFrom(src => src.StatusDocumentacao.ToString()))
                .ForMember(dest => dest.IdLocadora, opt => opt.Ignore())
                .ForMember(dest => dest.NomeLocadora, opt => opt.Ignore());

            CreateMap<NegociacaoVendaRegistro, ReturnNegociacaoVO>()
                .ForMember(dest => dest.Etapa, opt => opt.MapFrom(src => RegrasVenda.Etapa(src.StatusDocumentacao).ToString()))
                .ForMember(dest => dest.DataPropostaStr, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.DataProposta)))
                .ForMember(dest => dest.PlacaVeiculo, opt => opt.MapFrom(src => src.Placa))
                .ForMember(dest => dest.CpfClienteMascarado, opt => opt.MapFrom(src => StaticMethods.MascararCpf(src.CpfCliente)))
                .ForMember(dest => dest.ValorVendaStr, opt => opt.MapFrom(src => StaticMethods.FormateToMonetary(src.ValorVenda)))
                .ForMember(dest => dest.ValorEntradaStr, opt => opt.MapFrom(src => StaticMethods.FormateToMonetary(src.ValorEntrada)))
                .ForMember(dest => dest.ValorParcelaStr, opt => opt.MapFrom(src => StaticMethods.FormateToMonetary(src.ValorParcela)))
                .ForMember(dest => dest.FormaPagamento, opt => opt.MapFrom(src => src.FormaPagamento.HasValue ? src.FormaPagamento.Value.ToString() : null))
                .ForMember(dest => dest.StatusDocumentacao, opt => opt.MapFrom(src => src.StatusDocumentacao.HasValue ? src.StatusDocumentacao.Value.ToString() : null))
                .ForMember(dest => dest.DataVendaStr, opt => opt.MapFrom(src => src.DataVenda.HasValue ? StaticMethods.FormateDateToPTBR(src.DataVenda.Value) : null))
                .ForMember(dest => dest.FotoCapa, opt => opt.Ignore())
                .ForMember(dest => dest.ErroFotoCapa, opt => opt.Ignore());

            CreateMap<ResumoNegociacoesRegistro, ReturnResumoNegociacoesVO>()
                .ForMember(dest => dest.ValorPropostasEmAbertoStr, opt => opt.MapFrom(src => StaticMethods.FormateToMonetary(src.ValorPropostasEmAberto)));
        }
    }
}
