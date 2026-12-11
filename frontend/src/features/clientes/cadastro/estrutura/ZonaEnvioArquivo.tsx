import type { ReactNode } from 'react';

/** Estado visual da zona de envio: vazia (tracejada), enviada (verde, borda sólida) ou com erro (vermelha). */
export type SituacaoZonaEnvio = 'vazia' | 'enviada' | 'erro';

const CLASSES_SITUACAO: Readonly<Record<SituacaoZonaEnvio, string>> = {
  vazia: 'border-dashed border-borda-campo',
  enviada: 'border-solid border-situacao-disponivel-bolinha bg-sucesso-suave',
  erro: 'border-solid border-erro bg-erro-fundo',
};

export interface ZonaEnvioArquivoProps {
  children: ReactNode;
  /** Estado do arquivo. Padrão: `vazia`. Só muda a borda e o fundo; o conteúdo é de quem usa. */
  situacao?: SituacaoZonaEnvio;
  className?: string;
}

/**
 * Zona de envio de arquivo (`.up2` do protótipo): caixa com borda tracejada, que vira sólida e verde quando o arquivo
 * já foi enviado. Para que serve: agrupar o título do documento, a situação e o botão de escolher ou trocar o arquivo.
 * O conteúdo fica a cargo de quem usa (texto, selo, botão). Exemplo:
 * `<ZonaEnvioArquivo situacao="enviada"><div>…título e nome do arquivo…</div><button type="button">Trocar arquivo</button></ZonaEnvioArquivo>`
 */
export function ZonaEnvioArquivo({ children, situacao = 'vazia', className = '' }: ZonaEnvioArquivoProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 rounded-zona border-[1.5px] p-4 ${CLASSES_SITUACAO[situacao]} ${className}`}
    >
      {children}
    </div>
  );
}
