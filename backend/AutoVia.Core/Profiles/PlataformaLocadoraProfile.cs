using AutoMapper;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;

namespace AutoVia.Core.Profiles
{
    /// <summary>
    /// Mapeia a locadora para os VOs da plataforma: CNPJ formatado e data de cadastro em PT-BR. As contagens nao vem da
    /// entidade: o servico as preenche depois (Ignore aqui).
    /// </summary>
    public class PlataformaLocadoraProfile : Profile
    {
        public PlataformaLocadoraProfile()
        {
            // O mapa base nao declara Include: o derivado (detalhe) declara IncludeBase, e a lista continua no tipo da lista.
            CreateMap<Empresa, ReturnPlataformaLocadoraVO>()
                .ForMember(dest => dest.Cnpj, opt => opt.MapFrom(src => StaticMethods.FormateCnpj(src.Cnpj)))
                .ForMember(dest => dest.DataCadastro, opt => opt.MapFrom(src => StaticMethods.FormateDateTimeToPTBR(src.CreatedAt)))
                .ForMember(dest => dest.TotalVeiculos, opt => opt.Ignore())
                .ForMember(dest => dest.TotalFuncionariosAtivos, opt => opt.Ignore());

            CreateMap<Empresa, ReturnPlataformaLocadoraDetalheVO>()
                .IncludeBase<Empresa, ReturnPlataformaLocadoraVO>()
                .ForMember(dest => dest.TotalFuncionariosInativos, opt => opt.Ignore())
                .ForMember(dest => dest.TotalClientesAprovados, opt => opt.Ignore())
                .ForMember(dest => dest.TotalReservasAbertas, opt => opt.Ignore())
                .ForMember(dest => dest.TotalLocacoesAbertas, opt => opt.Ignore());

            // Opcao do filtro: a desativada e a locadora com Ativo falso (a linha ja vem so com as cinco colunas).
            CreateMap<PlataformaLocadoraOpcaoLinha, ReturnPlataformaLocadoraOpcaoVO>()
                .ForMember(dest => dest.Desativada, opt => opt.MapFrom(src => !src.Ativo));
        }
    }
}
