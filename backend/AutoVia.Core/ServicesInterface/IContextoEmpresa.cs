using AutoVia.Communication.Enums;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Empresa (locadora) e cargo do funcionario autenticado na requisicao. Preenchido pela validacao
    /// do token com os valores do BANCO (nunca da claim), e lido pelo filtro global "Empresa" do
    /// AutoViaDbContext e pelas politicas de autorizacao. IdEmpresa = 0 significa sem empresa: o
    /// filtro devolve nada (fail-closed).
    /// </summary>
    public interface IContextoEmpresa
    {
        /// <summary>Id da empresa do funcionario autenticado; 0 quando nao ha contexto.</summary>
        int IdEmpresa { get; }

        /// <summary>Id do funcionario autenticado; 0 quando nao ha contexto.</summary>
        int IdFuncionario { get; }

        /// <summary>Id do cliente autenticado (perfil CLIENTE); 0 quando o token nao e de cliente.</summary>
        int IdCliente { get; }

        /// <summary>Cargo do funcionario autenticado; nulo quando nao ha contexto.</summary>
        CargoFuncionario? Cargo { get; }

        /// <summary>Verdadeiro quando a empresa do funcionario e a operadora da plataforma (empresa inicial).</summary>
        bool EmpresaOperadora { get; }

        /// <summary>Verdadeiro para ADMINISTRADOR ou FINANCEIRO: unico ponto do corte de valores financeiros.</summary>
        bool PodeVerValores { get; }

        /// <summary>Verdadeiro quando a pessoa e a equipe de suporte da plataforma: IdEmpresa maior que 0, empresa operadora e tipo AUTOVIA. Calculado no contexto, sem setter.</summary>
        bool EquipeSuporteAutovia { get; }

        /// <summary>Verdadeiro quando a consulta da plataforma esta em modo visao (DefinirVisaoPlataforma foi chamado).</summary>
        bool VisaoPlataforma { get; }

        /// <summary>Locadora escolhida na consulta da plataforma; nulo quando a visao e de todas as locadoras.</summary>
        int? IdLocadoraConsulta { get; }

        /// <summary>Define o contexto da requisicao com os valores lidos do banco. Chamado uma vez, na validacao do token. O tipo padrao e LOCADORA.</summary>
        void Definir(int idEmpresa, int idFuncionario, CargoFuncionario cargo, bool empresaOperadora, TipoFuncionario tipo = TipoFuncionario.LOCADORA);

        /// <summary>Define o cliente da requisicao com o id conferido no banco. Chamado na validacao do token, no ramo CLIENTE.</summary>
        void DefinirCliente(int idCliente);

        /// <summary>Liga o modo visao da plataforma. Lanca InvalidOperationException quando a pessoa nao e EquipeSuporteAutovia.</summary>
        void DefinirVisaoPlataforma(int? idLocadora);

        /// <summary>Verdadeiro quando a empresa do registro pode ser lida: fora do modo visao, so a propria empresa; no modo visao, qualquer uma.</summary>
        bool PodeLerEmpresa(int idEmpresaDoRegistro);
    }
}
