import { Campo, Select } from '@/components/ui';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import type { ConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import {
  MENSAGEM_VERIFICACAO_BUSCA_PLACEHOLDER,
  MENSAGEM_VERIFICACAO_BUSCA_ROTULO,
  MENSAGEM_VERIFICACAO_STATUS_ROTULO,
  MENSAGEM_VERIFICACAO_STATUS_TODOS,
} from '@/lib/mensagens';
import {
  OPCOES_STATUS_FILA,
  situacaoDoSeletor,
  TAMANHO_MAXIMO_BUSCA_FILA,
  type SituacaoFiltroFila,
} from './regras';

export interface FiltrosFilaVerificacaoProps {
  /** Texto digitado na busca (a tela decide quando ele vai para a consulta). */
  busca: string;
  aoMudarBusca: (busca: string) => void;
  /** Status escolhido ("" = todos). */
  status: SituacaoFiltroFila;
  aoMudarStatus: (status: SituacaoFiltroFila) => void;
  /** Consulta da equipe da plataforma: com `ativo`, aparece o filtro "Locadora" na barra. Fora dela, nada muda. */
  consulta?: ConsultaPlataforma;
}

/**
 * Barra da fila (tela 18, protótipo BoClientes.html): busca por nome, CPF ou e-mail e filtro de status, na mesma linha, com
 * 44 px de altura. Sem cartão em volta e sem filtro de data. Para a equipe da plataforma, o filtro "Locadora" entra ao lado
 * do status, combinado por E com os demais. Os rótulos ficam só para leitor de tela (o protótipo mostra só o exemplo).
 */
export function FiltrosFilaVerificacao({ busca, aoMudarBusca, status, aoMudarStatus, consulta }: FiltrosFilaVerificacaoProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <div className="min-w-[220px] flex-[2_1_280px]">
        <Campo
          altura="filtro"
          type="search"
          rotulo={MENSAGEM_VERIFICACAO_BUSCA_ROTULO}
          ocultarRotulo
          placeholder={MENSAGEM_VERIFICACAO_BUSCA_PLACEHOLDER}
          maxLength={TAMANHO_MAXIMO_BUSCA_FILA}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      <div className="min-w-[180px] flex-[1_1_200px]">
        <Select
          altura="filtro"
          rotulo={MENSAGEM_VERIFICACAO_STATUS_ROTULO}
          ocultarRotulo
          opcaoVazia={MENSAGEM_VERIFICACAO_STATUS_TODOS}
          opcoes={OPCOES_STATUS_FILA.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
          value={status}
          onChange={(evento) => aoMudarStatus(situacaoDoSeletor(evento.target.value))}
        />
      </div>
      {consulta?.ativo && (
        <div className="min-w-[180px] flex-[1_1_200px]">
          <FiltroLocadoraConsulta consulta={consulta} />
        </div>
      )}
    </div>
  );
}
