import { Botao, Campo } from '@/components/ui';
import {
  MENSAGEM_RESERVAS_BUSCA_BOTAO,
  MENSAGEM_RESERVAS_BUSCA_PLACEHOLDER,
  MENSAGEM_RESERVAS_BUSCA_ROTULO,
  MENSAGEM_RESERVAS_HISTORICO_BUSCA_FORM,
} from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_RESERVAS } from '@/features/area-cliente/reservas/parametrosReservas';

export interface FiltroHistoricoReservasProps {
  /** Texto que está digitado agora. */
  valor: string;
  aoMudar: (texto: string) => void;
  /** Filtrar na hora, sem esperar a pausa da digitação. */
  aoEnviar: () => void;
}

/**
 * Busca do histórico por código ou modelo. O rótulo do campo fica visível (Campo), e o botão "Filtrar" envia na hora. A
 * consulta roda no servidor (o parâmetro busca), não na página.
 */
export function FiltroHistoricoReservas({ valor, aoMudar, aoEnviar }: FiltroHistoricoReservasProps) {
  return (
    <form
      aria-label={MENSAGEM_RESERVAS_HISTORICO_BUSCA_FORM}
      onSubmit={(evento) => {
        evento.preventDefault();
        aoEnviar();
      }}
      className="flex w-full flex-wrap items-end gap-3 sm:w-auto"
    >
      <div className="w-full sm:w-72">
        <Campo
          rotulo={MENSAGEM_RESERVAS_BUSCA_ROTULO}
          type="text"
          value={valor}
          maxLength={TAMANHO_MAXIMO_BUSCA_RESERVAS}
          placeholder={MENSAGEM_RESERVAS_BUSCA_PLACEHOLDER}
          iconeInicial="search"
          onChange={(evento) => aoMudar(evento.target.value)}
        />
      </div>
      <Botao type="submit" variante="secundario" icone="filter_list">
        {MENSAGEM_RESERVAS_BUSCA_BOTAO}
      </Botao>
    </form>
  );
}
