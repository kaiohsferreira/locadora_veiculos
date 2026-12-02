import { Icone } from '@/components/ui';

export interface BotaoAcaoDeLinhaProps {
  /** Dica ao passar o mouse e texto de apoio (ex.: "Desativar acesso"). */
  titulo: string;
  /** Nome acessível com a pessoa ou a locadora (ex.: "Desativar acesso de Marina Souza"). */
  nomeAcessivel: string;
  icone: string;
  /** Ação em andamento nesta linha: aria-disabled e o clique é ignorado. */
  desabilitado: boolean;
  destrutiva?: boolean;
  aoClicar: (gatilho: HTMLElement) => void;
}

/**
 * Botão de ação da linha das telas da plataforma (locadoras, funcionários e clientes). Com ação em andamento usa
 * aria-disabled e ignora o clique. Não usa `disabled`: no Chromium um botão com foco que fica desabilitado perde o foco
 * para o body e não o recupera.
 */
export function BotaoAcaoDeLinha({ titulo, nomeAcessivel, icone, desabilitado, destrutiva, aoClicar }: BotaoAcaoDeLinhaProps) {
  const cores = destrutiva ? 'hover:bg-status-perigo-fundo hover:text-status-perigo' : 'hover:bg-steel-alto hover:text-navy';
  return (
    <button
      type="button"
      title={titulo}
      aria-label={nomeAcessivel}
      aria-disabled={desabilitado || undefined}
      onClick={(evento) => {
        if (!desabilitado) aoClicar(evento.currentTarget);
      }}
      className={`rounded p-1.5 text-texto-suave transition-colors ${desabilitado ? 'cursor-not-allowed opacity-50' : cores}`}
    >
      <Icone nome={icone} tamanho={18} />
    </button>
  );
}
