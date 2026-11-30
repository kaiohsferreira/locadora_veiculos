import { useState, type FormEvent } from 'react';
import { Botao, Icone, Modal, Select } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import {
  SINISTRO_ERRO_OBSERVACAO,
  SINISTRO_JANELA_CANCELAR,
  SINISTRO_JANELA_CONFIRMAR,
  SINISTRO_JANELA_OBSERVACAO,
  SINISTRO_JANELA_OBSERVACAO_EXEMPLO,
  SINISTRO_JANELA_STATUS,
  SINISTRO_JANELA_TITULO,
} from '@/lib/mensagensSinistro';
import { ROTULO_STATUS_SINISTRO, type StatusSinistro } from '@/types/enums';
import type { AlteracaoStatusSinistroRequisicao } from '@/types/sinistros';

/** Tamanho máximo da observação (coluna sinistro_historico.observacao). */
export const TAMANHO_MAXIMO_OBSERVACAO = 500;

export interface JanelaAtualizarEtapaProps {
  aberta: boolean;
  /** Próximos status permitidos (o primeiro vem marcado). */
  opcoes: readonly StatusSinistro[];
  enviando: boolean;
  erro: unknown;
  aoConfirmar: (requisicao: AlteracaoStatusSinistroRequisicao) => void;
  aoFechar: () => void;
}

function Conteudo({ opcoes, enviando, erro, aoConfirmar, aoFechar }: Omit<JanelaAtualizarEtapaProps, 'aberta'>) {
  const [status, setStatus] = useState<StatusSinistro>(opcoes[0]);
  const [observacao, setObservacao] = useState('');
  const aparada = observacao.trim();
  const observacaoValida = aparada.length <= TAMANHO_MAXIMO_OBSERVACAO;

  function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!observacaoValida) return;
    aoConfirmar({ status, observacao: aparada.length > 0 ? aparada : null });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={confirmar} noValidate>
      {erro !== null && erro !== undefined && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-status-perigo-fundo p-3 text-corpo-denso text-status-perigo">
          <Icone nome="error" tamanho={18} className="mt-0.5" />
          <span>{obterMensagemErro(erro)}</span>
        </div>
      )}
      <Select
        rotulo={SINISTRO_JANELA_STATUS}
        opcoes={opcoes.map((valor) => ({ valor, rotulo: ROTULO_STATUS_SINISTRO[valor] }))}
        opcaoVazia={false}
        value={status}
        onChange={(evento) => setStatus(evento.target.value as StatusSinistro)}
        disabled={enviando}
      />
      <label className="flex flex-col gap-1 text-corpo-denso font-medium text-navy" htmlFor="sinistro-observacao">
        {SINISTRO_JANELA_OBSERVACAO}
        <textarea
          id="sinistro-observacao"
          rows={4}
          value={observacao}
          placeholder={SINISTRO_JANELA_OBSERVACAO_EXEMPLO}
          onChange={(evento) => setObservacao(evento.target.value)}
          disabled={enviando}
          aria-invalid={observacaoValida ? undefined : true}
          className="rounded-lg border border-borda bg-branco p-3 text-corpo-denso font-normal text-texto focus:outline-none focus:ring-2 focus:ring-orange"
        />
      </label>
      {!observacaoValida && <p className="text-legenda text-status-perigo">{SINISTRO_ERRO_OBSERVACAO}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao type="button" variante="contorno" onClick={aoFechar} disabled={enviando}>
          {SINISTRO_JANELA_CANCELAR}
        </Botao>
        <Botao type="submit" icone="sync" carregando={enviando} disabled={!observacaoValida}>
          {SINISTRO_JANELA_CONFIRMAR}
        </Botao>
      </div>
    </form>
  );
}

/** Janela "Atualizar etapa do sinistro": o próximo status (só os caminhos permitidos) e uma observação opcional. */
export function JanelaAtualizarEtapa(props: JanelaAtualizarEtapaProps) {
  const { aberta, opcoes, aoFechar } = props;
  return (
    <Modal aberto={aberta && opcoes.length > 0} aoFechar={aoFechar} titulo={SINISTRO_JANELA_TITULO}>
      {aberta && opcoes.length > 0 && <Conteudo key={opcoes.join('|')} {...props} />}
    </Modal>
  );
}
