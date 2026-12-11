import type { ReactNode } from 'react';

export interface EventoLinhaDoTempo {
  /** Identificador do evento (chave do React). */
  chave: string;
  /** Título do evento, em negrito (ex.: "Retirada registrada"). */
  titulo: string;
  /** Quando aconteceu, já formatado (ex.: "20/11/2026 14:32"). Aparece acima do título. Opcional. */
  quando?: string;
  /** Detalhe abaixo do título. Opcional. */
  detalhe?: ReactNode;
}

export interface LinhaDoTempoProps {
  eventos: readonly EventoLinhaDoTempo[];
  /** Nome da lista para leitores de tela (ex.: "Histórico da locação"). */
  rotuloLista: string;
  className?: string;
}

/**
 * Linha do tempo (`.rt` do protótipo): marcadores em círculo ligados por uma linha fina; o último evento tem o marcador
 * preto. Para que serve: histórico de uma reserva, locação ou ordem de manutenção. Exemplo:
 * `<LinhaDoTempo rotuloLista="Histórico" eventos={[{ chave: 'r', titulo: 'Reserva criada', quando: '11/12/2026 09:10' }]} />`.
 */
export function LinhaDoTempo({ eventos, rotuloLista, className = '' }: LinhaDoTempoProps) {
  return (
    <ol aria-label={rotuloLista} className={`flex flex-col text-apoio-leitura ${className}`}>
      {eventos.map((evento, indice) => {
        const ultimo = indice === eventos.length - 1;
        return (
          <li key={evento.chave} aria-current={ultimo ? 'step' : undefined} className="relative pb-5 pl-8 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute left-[5px] top-[7px] h-3 w-3 rounded-full border-[3px] border-preto ${ultimo ? 'bg-preto' : 'bg-branco'}`}
            />
            {!ultimo && <span aria-hidden="true" className="absolute left-[10px] top-[21px] -bottom-[5px] w-0.5 bg-linha-cinza" />}
            {evento.quando && <span className="block text-corpo-denso text-texto-secundario">{evento.quando}</span>}
            <p className="font-bold text-titulo-evento text-preto">
              {ultimo && <span className="sr-only">Último evento: </span>}
              {evento.titulo}
            </p>
            {evento.detalhe && <div className="text-texto-apoio-escuro">{evento.detalhe}</div>}
          </li>
        );
      })}
    </ol>
  );
}
