using AutoVia.Communication.Enums;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras da autorizacao da venda por cargo (M1, decidida pelo Kaio em 30/11/2026). Sem banco, sem log e sem
    /// relogio. Operar (efetivar a venda e mudar o estagio da documentacao): so VENDEDOR e ADMINISTRADOR. Consultar (lista,
    /// resumo e detalhe): VENDEDOR, ADMINISTRADOR e FINANCEIRO. Em ambos, e preciso uma locadora no contexto (idEmpresa maior
    /// que 0) e um cargo; o cargo vem do banco pelo IContextoEmpresa, nunca da claim do token.
    /// </summary>
    public static class RegrasAcessoVenda
    {
        /// <summary>
        /// Operacao da venda (POST /api/vendas e PATCH /api/vendas/{id}/documentacao): VENDEDOR ou ADMINISTRADOR de uma
        /// locadora do contexto. Qualquer outro cargo, ou falta de locadora ou de cargo, nega.
        /// </summary>
        public static bool CargoPodeOperar(int idEmpresa, CargoFuncionario? cargo)
        {
            bool cargoPermitido = cargo == CargoFuncionario.VENDEDOR || cargo == CargoFuncionario.ADMINISTRADOR;
            bool permitido = idEmpresa > 0 && cargoPermitido;

            return permitido;
        }

        /// <summary>
        /// Consulta da venda (lista, resumo e detalhe): VENDEDOR, ADMINISTRADOR ou FINANCEIRO de uma locadora do contexto.
        /// Qualquer outro cargo, ou falta de locadora ou de cargo, nega.
        /// </summary>
        public static bool CargoPodeConsultar(int idEmpresa, CargoFuncionario? cargo)
        {
            bool cargoPermitido = cargo == CargoFuncionario.VENDEDOR
                || cargo == CargoFuncionario.ADMINISTRADOR
                || cargo == CargoFuncionario.FINANCEIRO;
            bool permitido = idEmpresa > 0 && cargoPermitido;

            return permitido;
        }
    }
}
