import { Icone } from '@/components/ui';
import {
  MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA,
  MENSAGEM_LEITURA_CNH_CONFERIR,
  MENSAGEM_LEITURA_CNH_FORMATO,
  MENSAGEM_LEITURA_CNH_LENDO,
  MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO,
} from '@/lib/mensagensLeituraCnh';
import type { EstadoLeituraCnh } from './regrasLeituraCnh';

type Tom = 'sucesso' | 'pendente' | 'neutro';

const CLASSES_TOM: Readonly<Record<Tom, string>> = {
  sucesso: 'bg-status-sucesso-fundo text-status-sucesso',
  pendente: 'bg-status-pendente-fundo text-status-pendente',
  neutro: 'bg-status-neutro-fundo text-status-neutro',
};

interface PilulaProps {
  tom: Tom;
  icone: string;
  texto: string;
  girando?: boolean;
}

/** Pílula da leitura: ícone e texto no tom do estado (verde, laranja ou cinza). */
function Pilula({ tom, icone, texto, girando = false }: PilulaProps) {
  return (
    <span className={`inline-flex items-start gap-2 rounded-lg px-3 py-2 text-legenda font-semibold ${CLASSES_TOM[tom]}`}>
      <Icone nome={icone} tamanho={18} className={girando ? 'mt-px shrink-0 animate-spin' : 'mt-px shrink-0'} />
      <span>{texto}</span>
    </span>
  );
}

/** Conteúdo da faixa para cada estado. Sem leitura, nenhum conteúdo. */
function conteudoDoEstado(estado: EstadoLeituraCnh) {
  if (estado.tipo === 'nada') return null;

  if (estado.tipo === 'lendo') {
    return <Pilula tom="neutro" icone="progress_activity" texto={MENSAGEM_LEITURA_CNH_LENDO} girando />;
  }

  if (estado.tipo === 'lida' && estado.requerConferencia) {
    return <Pilula tom="pendente" icone="warning" texto={MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA} />;
  }

  if (estado.tipo === 'lida') {
    return <Pilula tom="sucesso" icone="verified" texto={MENSAGEM_LEITURA_CNH_CONFERIR} />;
  }

  if (estado.tipo === 'semPreenchimento') {
    return <Pilula tom="neutro" icone="info" texto={MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO} />;
  }

  if (estado.tipo === 'falhou') {
    return <Pilula tom="neutro" icone="info" texto={estado.mensagem} />;
  }

  return <Pilula tom="neutro" icone="info" texto={MENSAGEM_LEITURA_CNH_FORMATO} />;
}

/**
 * Faixa da leitura, sob o cartão da CNH. O `<output>` fica sempre montado (vazio sem leitura) e só troca o conteúdo: assim
 * o leitor de tela anuncia a mudança, e a pílula, que já traz a frase de conferência, fica dentro da região.
 */
export function AvisoLeituraCnh({ estado }: { estado: EstadoLeituraCnh }) {
  return <output className="flex flex-col gap-2 empty:-mt-4">{conteudoDoEstado(estado)}</output>;
}
