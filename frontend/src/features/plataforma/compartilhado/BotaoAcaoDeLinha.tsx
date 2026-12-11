import { Icone } from '@/components/ui';

export interface BotaoAcaoDeLinhaProps {
  /** Dica ao passar o mouse e texto de apoio (ex.: "Desativar acesso"). */
  titulo: string;
  /** Nome acessível com a pessoa ou a locadora (ex.: "Desativar acesso de Marina Souza"). */
  nomeAcessivel: string;
  /** Ícone do botão de só ícone (sem `texto`). Com `texto`, o ícone não aparece. */
  icone?: string;
  /**
   * Texto visível do botão, de 40 px de altura, como na linha do protótipo ("Desativar acesso", "Bloquear"). Acrescentado em
   * 11/12/2026: sem ele, o botão continua só com o ícone, como antes (as telas de locadoras usam assim).
   */
  texto?: string;
  /** Ação em andamento nesta linha: aria-disabled e o clique é ignorado. */
  desabilitado: boolean;
  destrutiva?: boolean;
  aoClicar: (gatilho: HTMLElement) => void;
}

/** Botão de texto da linha (`.bx` e `.bs` do protótipo, 40 px): contornado de 1,5 px; destrutivo em vermelho. */
function classesTexto(destrutiva: boolean, desabilitado: boolean): string {
  const cor = destrutiva
    ? 'border-erro text-erro hover:bg-erro hover:text-branco'
    : 'border-preto text-preto hover:bg-preto hover:text-branco';
  return `inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-controle border-1.5 bg-branco px-3 text-corpo-denso font-semibold transition-colors motion-reduce:transition-none ${cor} ${desabilitado ? 'cursor-not-allowed opacity-60' : ''}`;
}

/**
 * Botão de ação da linha das telas da plataforma (locadoras, funcionários e clientes). Com ação em andamento usa
 * aria-disabled e ignora o clique. Não usa `disabled`: no Chromium um botão com foco que fica desabilitado perde o foco
 * para o body e não o recupera. Com `texto`, sai como botão de texto (a classe do protótipo `.bx`/`.bs`); sem ele, é o
 * botão de ícone.
 */
export function BotaoAcaoDeLinha({
  titulo,
  nomeAcessivel,
  icone,
  texto,
  desabilitado,
  destrutiva,
  aoClicar,
}: BotaoAcaoDeLinhaProps) {
  const aoPressionar = (evento: { currentTarget: HTMLElement }) => {
    if (!desabilitado) aoClicar(evento.currentTarget);
  };

  if (texto !== undefined) {
    return (
      <button
        type="button"
        title={titulo}
        aria-label={nomeAcessivel}
        aria-disabled={desabilitado || undefined}
        onClick={aoPressionar}
        className={classesTexto(destrutiva === true, desabilitado)}
      >
        {texto}
      </button>
    );
  }

  const cores = destrutiva ? 'hover:bg-erro-fundo hover:text-erro-texto' : 'hover:bg-cinza-medio hover:text-preto';
  return (
    <button
      type="button"
      title={titulo}
      aria-label={nomeAcessivel}
      aria-disabled={desabilitado || undefined}
      onClick={aoPressionar}
      className={`rounded p-1.5 text-texto-secundario transition-colors ${desabilitado ? 'cursor-not-allowed opacity-50' : cores}`}
    >
      {icone !== undefined && <Icone nome={icone} tamanho={18} />}
    </button>
  );
}
