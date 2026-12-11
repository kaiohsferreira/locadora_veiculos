import type { Ref } from 'react';
import { BotaoLink } from '@/components/ui';
import { BarraCamposGaragem } from '@/features/clientes/acesso/BarraCamposGaragem';
import { CabecalhoGaragem } from '@/features/clientes/acesso/CabecalhoGaragem';
import {
  REDEFINICAO_BOTAO_NOVO_LINK,
  REDEFINICAO_LINK_INVALIDO_MENSAGEM,
  REDEFINICAO_LINK_INVALIDO_TITULO,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

export interface EstadoLinkInvalidoProps {
  /** Título recebe o foco quando o link deixa de valer no envio. */
  tituloRef: Ref<HTMLHeadingElement>;
}

/**
 * Estado sem formulário, sobre a garagem: o link não tem token válido (ausente, expirado, usado ou recusado pela API).
 * O mesmo texto para todos os casos, para não revelar o motivo. Redesenhado em 11/12/2026.
 */
export function EstadoLinkInvalido({ tituloRef }: EstadoLinkInvalidoProps) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-12">
      <CabecalhoGaragem
        titulo={REDEFINICAO_LINK_INVALIDO_TITULO}
        subtitulo={REDEFINICAO_LINK_INVALIDO_MENSAGEM}
        tituloRef={tituloRef}
      />

      <BarraCamposGaragem>
        <BotaoLink
          to={CAMINHOS.recuperarSenha}
          variante="sobrePretoCheio"
          tamanho="garagem"
          larguraTotal
          icone="refresh"
        >
          {REDEFINICAO_BOTAO_NOVO_LINK}
        </BotaoLink>
      </BarraCamposGaragem>
    </div>
  );
}
