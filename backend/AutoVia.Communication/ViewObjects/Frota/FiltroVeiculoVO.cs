using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// Filtros da listagem de veiculos (GET /api/veiculos). Herda pagina e tamanhoPagina de
    /// FiltroPaginacaoVO. Todos os filtros sao opcionais e combinam com AND (a busca vale como um grupo).
    /// Validado por FiltroVeiculoVOValidator.
    /// </summary>
    public class FiltroVeiculoVO : FiltroPaginacaoVO, IFiltroPorLocadora
    {
        /// <summary>Id da locadora escolhida na consulta da equipe da plataforma (maior que zero). Opcional; nulo = todas as locadoras. Quem nao e da equipe recebe 403 ao envia-lo.</summary>
        public int? IdLocadora { get; set; }

        /// <summary>Id da categoria (maior que zero). Opcional.</summary>
        public int? IdCategoria { get; set; }

        /// <summary>Status do veiculo (DISPONIVEL, RESERVADO, LOCADO, MANUTENCAO, VENDIDO ou BAIXADO). Opcional.</summary>
        public StatusVeiculo? Status { get; set; }

        /// <summary>Busca parcial pela placa, sem diferenciar maiusculas, ignorando hifen e espacos. Opcional.</summary>
        public string? Placa { get; set; }

        /// <summary>Termo de busca (placa, chassi, modelo ou marca), com ate ConstantsValues.TamanhoMaximoBuscaVeiculo caracteres. Opcional.</summary>
        public string? Busca { get; set; }
    }
}
