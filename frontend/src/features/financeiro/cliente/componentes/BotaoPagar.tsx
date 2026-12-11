import { Botao, type TamanhoBotao, type VarianteBotao } from '@/components/ui';

/** Onde o botão aparece: no bloco preto do resumo ou na linha da tabela. */
export type VarianteBotaoPagar = 'resumo' | 'linha';

export interface BotaoPagarProps {
  variante: VarianteBotaoPagar;
  /** Texto do botão (vem da camada de mensagens). */
  rotulo: string;
  /** Ícone à esquerda do texto (Material Symbols). */
  icone?: string;
  /** Ícone à direita do texto (Material Symbols). */
  iconeDireita?: string;
  /** Busca em andamento: bloqueia o clique até a cobrança chegar. */
  carregando?: boolean;
  /** Abre a gaveta ou a aba. Recebe o próprio botão, que vira o gatilho (o foco volta a ele ao fechar a gaveta). */
  aoPagar: (gatilho: HTMLElement) => void;
}

/** Aparência de cada onde: o botão cheio sobre preto do resumo (52 px) e o preto pequeno da linha (40 px). */
const APARENCIA: Readonly<Record<VarianteBotaoPagar, { variante: VarianteBotao; tamanho: TamanhoBotao }>> = {
  resumo: { variante: 'sobrePretoCheio', tamanho: 'grande' },
  linha: { variante: 'primario', tamanho: 'pequeno' },
};

/**
 * Botão de pagar da tela de pagamentos (ligado). Não chama a API: quem decide o que fazer é a tela, pelo `aoPagar`. Com
 * `carregando`, fica bloqueado (e marcado como ocupado) enquanto a cobrança é buscada.
 */
export function BotaoPagar({ variante, rotulo, icone, iconeDireita, carregando = false, aoPagar }: BotaoPagarProps) {
  const aparencia = APARENCIA[variante];
  return (
    <Botao
      variante={aparencia.variante}
      tamanho={aparencia.tamanho}
      icone={icone}
      iconeDireita={iconeDireita}
      carregando={carregando}
      onClick={(evento) => aoPagar(evento.currentTarget)}
      className="whitespace-nowrap"
    >
      {rotulo}
    </Botao>
  );
}
