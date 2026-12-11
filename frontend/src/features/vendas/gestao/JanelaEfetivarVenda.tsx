import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo, Icone, Modal, Select } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import { formatarPlaca } from '@/lib/formatters';
import {
  GESTAO_VENDAS_BOTAO_CANCELAR,
  GESTAO_VENDAS_BOTAO_CONFIRMAR,
  GESTAO_VENDAS_JANELA_DESCRICAO,
  GESTAO_VENDAS_JANELA_ROTULO_CLIENTE,
  GESTAO_VENDAS_JANELA_ROTULO_PROPOSTA,
  GESTAO_VENDAS_JANELA_ROTULO_VALOR,
  GESTAO_VENDAS_JANELA_ROTULO_VEICULO,
  GESTAO_VENDAS_JANELA_TITULO,
  GESTAO_VENDAS_ROTULO_FORMA,
  GESTAO_VENDAS_ROTULO_NOTA,
  ROTULO_FORMA_PAGAMENTO,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import type { EfetivacaoVendaRequisicao, Negociacao } from '@/types/gestaoVendas';
import { criarEsquemaEfetivacao, ehFormaPagamento, type ValoresEfetivacao } from './esquemaEfetivarVenda';
import { FORMAS_PAGAMENTO_VENDA, formaSugerida, normalizarNotaFiscal } from './regrasGestaoVendas';

/** Esquema criado uma vez (F4: o Zod valida antes de qualquer chamada à API). */
const ESQUEMA_EFETIVACAO = criarEsquemaEfetivacao();

const OPCOES_FORMA = FORMAS_PAGAMENTO_VENDA.map((valor) => ({ valor, rotulo: ROTULO_FORMA_PAGAMENTO[valor] }));

export interface JanelaEfetivarVendaProps {
  /** Proposta escolhida; nula com a janela fechada. */
  negociacao: Negociacao | null;
  enviando: boolean;
  /** Erro do servidor (409 RP-11, já vendido, nota repetida...), já em português. */
  erro: unknown;
  aoConfirmar: (requisicao: EfetivacaoVendaRequisicao) => void;
  aoFechar: () => void;
}

/** Conteúdo da janela, montado de novo a cada proposta (os campos começam com a sugestão dela). */
function Conteudo({ negociacao, enviando, erro, aoConfirmar, aoFechar }: JanelaEfetivarVendaProps & { negociacao: Negociacao }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresEfetivacao>({
    resolver: zodResolver(ESQUEMA_EFETIVACAO),
    defaultValues: { formaPagamento: formaSugerida(negociacao.numeroParcelas), numeroNotaFiscal: '' },
  });

  const confirmar = handleSubmit((valores) => {
    if (!ehFormaPagamento(valores.formaPagamento)) return;
    aoConfirmar({
      idPropostaCompra: negociacao.idPropostaCompra,
      formaPagamento: valores.formaPagamento,
      numeroNotaFiscal: normalizarNotaFiscal(valores.numeroNotaFiscal).valor,
    });
  });

  return (
    <form className="flex flex-col gap-4" onSubmit={confirmar} noValidate>
      <dl className="grid grid-cols-1 gap-2 rounded-painel bg-cinza-medio p-4 text-corpo-denso sm:grid-cols-2">
        <div>
          <dt className="text-corpo-denso text-texto-secundario">{GESTAO_VENDAS_JANELA_ROTULO_VEICULO}</dt>
          <dd className="font-semibold text-preto">
            {negociacao.marca} {negociacao.modelo}, {formatarPlaca(negociacao.placaVeiculo)}
          </dd>
        </div>
        <div>
          <dt className="text-corpo-denso text-texto-secundario">{GESTAO_VENDAS_JANELA_ROTULO_CLIENTE}</dt>
          <dd className="font-semibold text-preto">{negociacao.nomeCliente}</dd>
        </div>
        <div>
          <dt className="text-corpo-denso text-texto-secundario">{GESTAO_VENDAS_JANELA_ROTULO_VALOR}</dt>
          <dd className="font-semibold tabular-nums text-preto">{negociacao.valorVendaStr}</dd>
        </div>
        <div>
          <dt className="text-corpo-denso text-texto-secundario">{GESTAO_VENDAS_JANELA_ROTULO_PROPOSTA}</dt>
          <dd className="font-semibold tabular-nums text-preto">{textoParcelas(negociacao.numeroParcelas, negociacao.valorParcelaStr)}</dd>
        </div>
      </dl>

      {erro !== null && erro !== undefined && (
        <div role="alert" className="flex items-start gap-2 rounded-controle bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
          <Icone nome="error" tamanho={18} className="mt-0.5" />
          <span>{obterMensagemErro(erro)}</span>
        </div>
      )}

      <Select
        rotulo={GESTAO_VENDAS_ROTULO_FORMA}
        obrigatorio
        opcoes={OPCOES_FORMA}
        opcaoVazia={false}
        defaultValue={formaSugerida(negociacao.numeroParcelas)}
        erro={errors.formaPagamento?.message}
        disabled={enviando}
        {...register('formaPagamento')}
      />
      <Campo
        rotulo={GESTAO_VENDAS_ROTULO_NOTA}
        autoComplete="off"
        erro={errors.numeroNotaFiscal?.message}
        disabled={enviando}
        {...register('numeroNotaFiscal')}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao type="button" variante="contorno" onClick={aoFechar} disabled={enviando}>
          {GESTAO_VENDAS_BOTAO_CANCELAR}
        </Botao>
        <Botao type="submit" icone="sell" carregando={enviando}>
          {GESTAO_VENDAS_BOTAO_CONFIRMAR}
        </Botao>
      </div>
    </form>
  );
}

/**
 * Janela "Efetivar venda": resumo da proposta, forma de pagamento (sugerida pelas parcelas) e nota fiscal opcional. Enquanto
 * envia, não fecha pelo X, pelo Esc nem pelo clique no fundo; o erro (inclusive 409) aparece dentro dela.
 */
export function JanelaEfetivarVenda(props: JanelaEfetivarVendaProps) {
  const { negociacao, aoFechar, enviando } = props;
  return (
    <Modal
      aberto={negociacao !== null}
      aoFechar={aoFechar}
      titulo={GESTAO_VENDAS_JANELA_TITULO}
      descricao={GESTAO_VENDAS_JANELA_DESCRICAO}
      fechamentoBloqueado={enviando}
    >
      {negociacao !== null && <Conteudo key={negociacao.idPropostaCompra} {...props} negociacao={negociacao} />}
    </Modal>
  );
}
