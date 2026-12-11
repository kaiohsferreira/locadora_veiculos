import type { Ref } from 'react';
import { BotaoLink, Icone } from '@/components/ui';
import { BarraCamposGaragem } from '@/features/clientes/acesso/BarraCamposGaragem';
import { CabecalhoGaragem } from '@/features/clientes/acesso/CabecalhoGaragem';
import {
  RECUPERACAO_CONFIRMACAO_BOTAO_VOLTAR,
  RECUPERACAO_CONFIRMACAO_MENSAGEM,
  RECUPERACAO_CONFIRMACAO_TITULO,
  RECUPERACAO_CONFIRMACAO_VALIDADE,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { EstadoRecuperacao } from './estadoRecuperacao';

export interface ConfirmacaoRecuperacaoProps {
  /** Título recebe o foco logo após o envio. A mensagem (não o cartão) é a região que o leitor anuncia. */
  tituloRef: Ref<HTMLHeadingElement>;
  /** Estado para "Voltar ao login": mesmo perfil marcado e mesmo caminho de retorno. */
  estadoVoltar: EstadoRecuperacao;
}

/**
 * Confirmação depois do 202, sobre a garagem: título no alto e a barra com a mensagem e o botão de voltar. O texto é o
 * mesmo em qualquer resposta: a tela nunca diz se a conta existe. Redesenhado em 11/12/2026.
 */
export function ConfirmacaoRecuperacao({ tituloRef, estadoVoltar }: ConfirmacaoRecuperacaoProps) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-12">
      <CabecalhoGaragem titulo={RECUPERACAO_CONFIRMACAO_TITULO} tituloRef={tituloRef} />

      <BarraCamposGaragem>
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 text-corpo text-branco">
            <Icone nome="mail" tamanho={20} className="mt-0.5 text-sobre-preto-rotulo" />
            <div className="flex flex-col gap-2">
              <output className="block">{RECUPERACAO_CONFIRMACAO_MENSAGEM}</output>
              <p className="text-sobre-preto-secundario">{RECUPERACAO_CONFIRMACAO_VALIDADE}</p>
            </div>
          </div>

          <BotaoLink
            to={CAMINHOS.entrar}
            state={estadoVoltar}
            variante="sobrePretoCheio"
            tamanho="garagem"
            larguraTotal
          >
            {RECUPERACAO_CONFIRMACAO_BOTAO_VOLTAR}
          </BotaoLink>
        </div>
      </BarraCamposGaragem>
    </div>
  );
}
