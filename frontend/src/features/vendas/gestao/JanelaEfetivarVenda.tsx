import { useState, type FormEvent } from 'react';
import { Botao, Campo, Icone, Modal, Select } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import {
  GESTAO_VENDAS_BOTAO_CANCELAR,
  GESTAO_VENDAS_BOTAO_CONFIRMAR,
  GESTAO_VENDAS_ERRO_NOTA,
  GESTAO_VENDAS_JANELA_DESCRICAO,
  GESTAO_VENDAS_JANELA_TITULO,
  GESTAO_VENDAS_ROTULO_FORMA,
  GESTAO_VENDAS_ROTULO_NOTA,
  ROTULO_FORMA_PAGAMENTO,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import type { EfetivacaoVendaRequisicao, FormaPagamentoVenda, Negociacao } from '@/types/gestaoVendas';
import { formaSugerida, normalizarNotaFiscal } from './regrasGestaoVendas';

export interface JanelaEfetivarVendaProps {
  /** Proposta escolhida; nula com a janela fechada. */
  negociacao: Negociacao | null;
  enviando: boolean;
  /** Erro do servidor (409 RP-11, já vendido, nota repetida...), já em português. */
  erro: unknown;
  aoConfirmar: (requisicao: EfetivacaoVendaRequisicao) => void;
  aoFechar: () => void;
}

const OPCOES_FORMA = (Object.keys(ROTULO_FORMA_PAGAMENTO) as FormaPagamentoVenda[]).map((valor) => ({
  valor,
  rotulo: ROTULO_FORMA_PAGAMENTO[valor],
}));

/** Conteúdo da janela, montado de novo a cada proposta (os campos começam com a sugestão dela). */
function Conteudo({ negociacao, enviando, erro, aoConfirmar, aoFechar }: JanelaEfetivarVendaProps & { negociacao: Negociacao }) {
  const [forma, setForma] = useState<FormaPagamentoVenda>(() => formaSugerida(negociacao.numeroParcelas));
  const [nota, setNota] = useState('');
  const notaNormalizada = normalizarNotaFiscal(nota);

  function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!notaNormalizada.valida) return;
    aoConfirmar({ idPropostaCompra: negociacao.idPropostaCompra, formaPagamento: forma, numeroNotaFiscal: notaNormalizada.valor });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={confirmar} noValidate>
      <dl className="grid grid-cols-1 gap-2 rounded-cartao bg-steel-fundo p-4 text-corpo-denso sm:grid-cols-2">
        <div>
          <dt className="text-legenda text-texto-suave">Veículo</dt>
          <dd className="font-semibold text-navy">
            {negociacao.marca} {negociacao.modelo} · {negociacao.placaVeiculo}
          </dd>
        </div>
        <div>
          <dt className="text-legenda text-texto-suave">Cliente</dt>
          <dd className="font-semibold text-navy">{negociacao.nomeCliente}</dd>
        </div>
        <div>
          <dt className="text-legenda text-texto-suave">Valor</dt>
          <dd className="font-semibold text-navy tabular-nums">{negociacao.valorVendaStr}</dd>
        </div>
        <div>
          <dt className="text-legenda text-texto-suave">Proposta</dt>
          <dd className="font-semibold text-navy tabular-nums">{textoParcelas(negociacao.numeroParcelas, negociacao.valorParcelaStr)}</dd>
        </div>
      </dl>

      {erro !== null && erro !== undefined && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-status-perigo-fundo p-3 text-corpo-denso text-status-perigo">
          <Icone nome="error" tamanho={18} className="mt-0.5" />
          <span>{obterMensagemErro(erro)}</span>
        </div>
      )}

      <Select
        rotulo={GESTAO_VENDAS_ROTULO_FORMA}
        opcoes={OPCOES_FORMA}
        opcaoVazia={false}
        value={forma}
        onChange={(evento) => setForma(evento.target.value as FormaPagamentoVenda)}
        disabled={enviando}
      />
      <Campo
        rotulo={GESTAO_VENDAS_ROTULO_NOTA}
        autoComplete="off"
        maxLength={40}
        value={nota}
        onChange={(evento) => setNota(evento.target.value)}
        erro={notaNormalizada.valida ? undefined : GESTAO_VENDAS_ERRO_NOTA}
        disabled={enviando}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao type="button" variante="contorno" onClick={aoFechar} disabled={enviando}>
          {GESTAO_VENDAS_BOTAO_CANCELAR}
        </Botao>
        <Botao type="submit" icone="sell" carregando={enviando} disabled={!notaNormalizada.valida}>
          {GESTAO_VENDAS_BOTAO_CONFIRMAR}
        </Botao>
      </div>
    </form>
  );
}

/** Janela "Efetivar venda": resumo da proposta, forma de pagamento (sugerida pelas parcelas) e nota fiscal opcional. */
export function JanelaEfetivarVenda(props: JanelaEfetivarVendaProps) {
  const { negociacao, aoFechar } = props;
  return (
    <Modal aberto={negociacao !== null} aoFechar={aoFechar} titulo={GESTAO_VENDAS_JANELA_TITULO} descricao={GESTAO_VENDAS_JANELA_DESCRICAO}>
      {negociacao !== null && <Conteudo key={negociacao.idPropostaCompra} {...props} negociacao={negociacao} />}
    </Modal>
  );
}
