using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// VO de entrada da busca de funcionarios das locadoras (POST /api/plataforma/funcionarios/busca). O termo vai no corpo, nunca na
    /// URL: nome, CPF ou e-mail completo, classificado pelo servidor. Sem termo, a lista e aberta e so os filtros valem. Pagina de 1 a 5
    /// e tamanho de 1 a 20 (BuscaPlataformaFuncionarioVOValidator). IdLocadora, cargo e ativo sao filtros opcionais.
    /// </summary>
    public class BuscaPlataformaFuncionarioVO
    {
        /// <summary>Termo da busca (opcional, ate 60 caracteres): nome com 3 letras ou mais, CPF completo ou e-mail completo.</summary>
        public string? Termo { get; set; }

        /// <summary>Locadora para filtrar (opcional; maior que zero). Nao e o contexto: a operadora nunca aparece.</summary>
        public int? IdLocadora { get; set; }

        /// <summary>Cargo para filtrar (opcional).</summary>
        public CargoFuncionario? Cargo { get; set; }

        /// <summary>Situacao para filtrar: true so ativos, false so inativos, nulo todos.</summary>
        public bool? Ativo { get; set; }

        /// <summary>Pagina pedida, de 1 a 5 (padrao 1).</summary>
        public int Pagina { get; set; } = 1;

        /// <summary>Tamanho da pagina, de 1 a 20 (padrao 20).</summary>
        public int TamanhoPagina { get; set; } = 20;
    }
}
