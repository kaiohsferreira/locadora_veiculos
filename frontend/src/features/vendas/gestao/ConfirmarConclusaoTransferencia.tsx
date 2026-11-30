import { Botao, Icone, Modal } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import { formatarPlaca } from '@/lib/formatters';
import {
  GESTAO_VENDAS_BOTAO_CANCELAR,
  GESTAO_VENDAS_CONCLUSAO_DESCRICAO,
  ROTULO_AVANCAR_DOCUMENTACAO,
} from '@/lib/mensagensGestaoVendas';
import type { Negociacao } from '@/types/gestaoVendas';

export interface ConfirmarConclusaoTransferenciaProps {
  /** Venda cuja transferência será concluída; nula com a janela fechada. */
  negociacao: Negociacao | null;
  enviando: boolean;
  /** Erro do servidor, já em português (aparece dentro da janela, que fica aberta). */
  erro: unknown;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

/**
 * Pede confirmação antes de "Concluir transferência" (decisão M6: o estágio CONCLUIDA é definitivo, RF-29). Enquanto envia,
 * a janela não fecha; o erro aparece dentro dela.
 */
export function ConfirmarConclusaoTransferencia({ negociacao, enviando, erro, aoConfirmar, aoFechar }: ConfirmarConclusaoTransferenciaProps) {
  const aberta = negociacao !== null;
  return (
    <Modal
      aberto={aberta}
      aoFechar={aoFechar}
      titulo={ROTULO_AVANCAR_DOCUMENTACAO.CONCLUIDA}
      descricao={GESTAO_VENDAS_CONCLUSAO_DESCRICAO}
      tamanho="pequeno"
      fechamentoBloqueado={enviando}
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar} disabled={enviando}>
            {GESTAO_VENDAS_BOTAO_CANCELAR}
          </Botao>
          <Botao icone="task_alt" carregando={enviando} onClick={aoConfirmar}>
            {ROTULO_AVANCAR_DOCUMENTACAO.CONCLUIDA}
          </Botao>
        </>
      }
    >
      {negociacao !== null && (
        <div className="flex flex-col gap-4">
          <p className="rounded-cartao bg-steel-fundo p-4 text-corpo-denso text-texto-desenho">
            <span className="font-semibold text-navy">
              {negociacao.marca} {negociacao.modelo}
            </span>
            {' · '}
            {formatarPlaca(negociacao.placaVeiculo)}
            {' · '}
            {negociacao.nomeCliente}
          </p>
          {erro !== null && erro !== undefined && (
            <div role="alert" className="flex items-start gap-2 rounded-lg bg-status-perigo-fundo p-3 text-corpo-denso text-status-perigo">
              <Icone nome="error" tamanho={18} className="mt-0.5" />
              <span>{obterMensagemErro(erro)}</span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
