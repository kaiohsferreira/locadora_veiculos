using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;
using System;

namespace AutoVia.Communication.ViewObjects.Seguros
{
    /// <summary>Filtros da listagem de sinistros (GET /api/sinistros): paginação, veículo e status, todos opcionais.</summary>
    public class FiltroSinistroVO : FiltroPaginacaoVO, IFiltroPorLocadora
    {
        public int? IdVeiculo { get; set; }

        public StatusSinistro? Status { get; set; }

        /// <summary>Locadora pedida pela equipe da plataforma (consulta); ignorado fora dela.</summary>
        public int? IdLocadora { get; set; }
    }

    /// <summary>Mudança de status pelo funcionário (PATCH /api/sinistros/{id}/status, P9-BE-03).</summary>
    public class AlteracaoStatusSinistroVO
    {
        /// <summary>Novo status; nulo quando não informado (400).</summary>
        public StatusSinistro? Status { get; set; }

        /// <summary>Observação da mudança; opcional, até 500 caracteres.</summary>
        public string? Observacao { get; set; }
    }

    /// <summary>Um registro da linha do tempo do sinistro (GET /api/sinistros/{id}/historico, P9-BE-03, RF-43).</summary>
    public class ReturnSinistroHistoricoVO
    {
        public int IdSinistroHistorico { get; set; }

        /// <summary>Status antes da mudança; nulo no registro da abertura.</summary>
        public string? StatusAnterior { get; set; }

        public string StatusNovo { get; set; } = string.Empty;

        /// <summary>FUNCIONARIO ou SEGURADORA.</summary>
        public string Origem { get; set; } = string.Empty;

        /// <summary>Quem mudou: o nome do funcionário ou "Seguradora".</summary>
        public string Autor { get; set; } = string.Empty;

        public string? Observacao { get; set; }

        /// <summary>Quando o status mudou.</summary>
        public DateTime DataAlteracao { get; set; }

        /// <summary>"dd/MM/yyyy HH:mm".</summary>
        public string DataAlteracaoStr { get; set; } = string.Empty;
    }
}
