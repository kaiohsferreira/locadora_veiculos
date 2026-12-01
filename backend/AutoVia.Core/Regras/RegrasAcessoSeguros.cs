using AutoVia.Communication.Enums;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras puras do acesso por cargo a sinistros e a leitura das apolices (Z7, decidido pelo Kaio em 30/11/2026). Sem banco,
    /// sem log e sem relogio. Ler e operar sinistros (listar, detalhe, historico, abrir, mudar status e sincronizar) e ler as
    /// apolices: ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR de uma locadora do contexto. Criar e alterar apolice nao passa
    /// por aqui: usa a politica GestorFrota (GESTOR_FROTA ou ADMINISTRADOR). O cargo vem do banco pelo IContextoEmpresa.
    /// </summary>
    public static class RegrasAcessoSeguros
    {
        /// <summary>
        /// Acesso a sinistros e a leitura das apolices: ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR de uma locadora do
        /// contexto. Qualquer outro cargo, ou falta de locadora ou de cargo, nega.
        /// </summary>
        public static bool CargoPodeAcessar(int idEmpresa, CargoFuncionario? cargo)
        {
            bool cargoPermitido = cargo == CargoFuncionario.ADMINISTRATIVO
                || cargo == CargoFuncionario.GESTOR_FROTA
                || cargo == CargoFuncionario.ADMINISTRADOR;
            bool permitido = idEmpresa > 0 && cargoPermitido;

            return permitido;
        }
    }
}
