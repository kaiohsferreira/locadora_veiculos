import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Icone, Modal, Select } from '@/components/ui';
import { criarEsquemaAlteracaoSinistro, ehStatusPermitido, type ValoresAlteracaoSinistro } from '@/features/seguros/regras/esquemaAlteracaoSinistro';
import { janelaEtapaVisivel } from '@/features/seguros/regras/regrasSinistro';
import { obterMensagemErro } from '@/lib/erros';
import {
  SINISTRO_JANELA_CANCELAR,
  SINISTRO_JANELA_CONFIRMAR,
  SINISTRO_JANELA_OBSERVACAO,
  SINISTRO_JANELA_OBSERVACAO_EXEMPLO,
  SINISTRO_JANELA_STATUS,
  SINISTRO_JANELA_TITULO,
} from '@/lib/mensagensSinistro';
import { ROTULO_STATUS_SINISTRO, type StatusSinistro } from '@/types/enums';
import type { AlteracaoStatusSinistroRequisicao } from '@/types/sinistros';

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
  // A lista pode mudar com a janela aberta (outra pessoa mudou o status): a validação lê sempre a lista mais recente.
  const opcoesAtuais = useRef(opcoes);
  useEffect(() => {
    opcoesAtuais.current = opcoes;
  }, [opcoes]);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ValoresAlteracaoSinistro>({
    resolver: (valores, contexto, opcoesResolucao) =>
      zodResolver(criarEsquemaAlteracaoSinistro(opcoesAtuais.current))(valores, contexto, opcoesResolucao),
    defaultValues: { status: opcoes[0] ?? '', observacao: '' },
  });

  // Se o status escolhido saiu da lista, a escolha volta para o primeiro próximo status. A observação é mantida.
  const statusEscolhido = useWatch({ control, name: 'status' });
  useEffect(() => {
    if (!ehStatusPermitido(statusEscolhido, opcoes)) setValue('status', opcoes[0] ?? '');
  }, [opcoes, statusEscolhido, setValue]);

  const confirmar = handleSubmit((valores) => {
    aoConfirmar({
      status: valores.status as StatusSinistro,
      observacao: valores.observacao.length > 0 ? valores.observacao : null,
    });
  });

  return (
    <form className="flex flex-col gap-4" onSubmit={confirmar} noValidate>
      {erro !== null && erro !== undefined && (
        <div role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
          <Icone nome="error" tamanho={18} className="mt-0.5" />
          <span>{obterMensagemErro(erro)}</span>
        </div>
      )}
      <Select
        rotulo={SINISTRO_JANELA_STATUS}
        obrigatorio
        opcoes={opcoes.map((valor) => ({ valor, rotulo: ROTULO_STATUS_SINISTRO[valor] }))}
        opcaoVazia={false}
        defaultValue={opcoes[0]}
        erro={errors.status?.message}
        disabled={enviando}
        {...register('status')}
      />
      <label className="flex flex-col gap-1 text-corpo-denso font-semibold text-preto" htmlFor="sinistro-observacao">
        {SINISTRO_JANELA_OBSERVACAO}
        <textarea
          id="sinistro-observacao"
          rows={4}
          placeholder={SINISTRO_JANELA_OBSERVACAO_EXEMPLO}
          disabled={enviando}
          aria-invalid={errors.observacao ? true : undefined}
          className="rounded-controle border-[1.5px] border-borda-campo bg-branco p-3 text-corpo-denso font-normal text-preto placeholder:text-texto-secundario enabled:hover:border-preto"
          {...register('observacao')}
        />
      </label>
      {errors.observacao && <p className="text-corpo-denso text-erro-texto">{errors.observacao.message}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao type="button" variante="contorno" onClick={aoFechar} disabled={enviando}>
          {SINISTRO_JANELA_CANCELAR}
        </Botao>
        <Botao type="submit" icone="sync" carregando={enviando}>
          {SINISTRO_JANELA_CONFIRMAR}
        </Botao>
      </div>
    </form>
  );
}

/**
 * Janela "Atualizar etapa do sinistro": o próximo status (só os caminhos permitidos) e uma observação opcional. Enquanto
 * envia, não fecha pelo X, pelo Esc nem pelo clique no fundo; um erro (inclusive 409) aparece dentro da janela. Se a lista de
 * próximos status muda com a janela aberta, o formulário segue o mesmo (a observação digitada não se perde).
 */
export function JanelaAtualizarEtapa(props: JanelaAtualizarEtapaProps) {
  const { aberta, opcoes, enviando, aoFechar } = props;
  const visivel = janelaEtapaVisivel(aberta, opcoes);
  return (
    <Modal aberto={visivel} aoFechar={aoFechar} titulo={SINISTRO_JANELA_TITULO} fechamentoBloqueado={enviando}>
      {visivel && <Conteudo {...props} />}
    </Modal>
  );
}
