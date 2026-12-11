interface PropsBaseBarraProgresso {
  /** Percentual preenchido, de 0 a 100 (valores fora da faixa são ajustados). */
  valor: number;
  /** Nome da barra para leitores de tela (ex.: "Ciclo de revisão do veículo"). */
  rotulo: string;
  className?: string;
}

/**
 * Tom normal: barra preta, sem texto obrigatório. Os tons de atenção (`alerta` e `critico`) exigem `textoValor`, porque a cor
 * sozinha não avisa o leitor de tela nem quem não distingue cores.
 */
export type BarraProgressoProps = PropsBaseBarraProgresso &
  (
    | {
        /** `normal` (preta). Padrão: normal. */
        tom?: 'normal';
        /** Texto do valor ao lado (ex.: "8.200 de 10.000 km"). Opcional no tom normal. */
        textoValor?: string;
      }
    | {
        /** `alerta` (laranja, atenção) ou `critico` (vermelha, atrasado). */
        tom: 'alerta' | 'critico';
        /** Texto do valor ao lado, obrigatório nos tons de atenção (ex.: "Atrasada em 300 km"). */
        textoValor: string;
      }
  );

/** Trilho e preenchimento de cada tom. As classes dos navegadores (webkit e moz) ficam escritas aqui, literais. */
const CLASSES_TOM = {
  normal: '[&::-webkit-progress-value]:bg-preto [&::-moz-progress-bar]:bg-preto',
  alerta:
    '[&::-webkit-progress-value]:bg-situacao-pendente-bolinha [&::-moz-progress-bar]:bg-situacao-pendente-bolinha',
  critico: '[&::-webkit-progress-value]:bg-erro [&::-moz-progress-bar]:bg-erro',
} as const;

/**
 * Barra de progresso (`.cy` do protótipo): trilho cinza de 8 px e preenchimento na cor do tom. Para que serve: mostrar quanto
 * de um ciclo ou de um limite já foi usado (ex.: revisão da frota). É o elemento `progress`, com o valor e o rótulo para
 * leitores de tela. Exemplo: `<BarraProgresso rotulo="Revisão" valor={82} tom="alerta" textoValor="82%" />`.
 */
export function BarraProgresso({ valor, rotulo, textoValor, tom = 'normal', className = '' }: BarraProgressoProps) {
  const percentual = Math.min(100, Math.max(0, valor));

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <progress
        value={percentual}
        max={100}
        aria-label={rotulo}
        className={`h-2 w-full appearance-none overflow-hidden rounded-pilula bg-linha-clara [&::-moz-progress-bar]:rounded-pilula [&::-webkit-progress-bar]:rounded-pilula [&::-webkit-progress-bar]:bg-linha-clara [&::-webkit-progress-value]:rounded-pilula ${CLASSES_TOM[tom]}`}
      />
      {textoValor && <p className="text-corpo-denso text-texto-apoio-escuro">{textoValor}</p>}
    </div>
  );
}
