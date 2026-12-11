import { useId } from 'react';
import { Botao } from '@/components/ui';
import {
  MENSAGEM_VERIFICACAO_BOTAO_APROVAR,
  MENSAGEM_VERIFICACAO_BOTAO_RECUSAR,
  MENSAGEM_VERIFICACAO_JA_APROVADO,
  MENSAGEM_VERIFICACAO_JUSTIFICATIVA_APOIO,
  MENSAGEM_VERIFICACAO_JUSTIFICATIVA_PLACEHOLDER,
  MENSAGEM_VERIFICACAO_JUSTIFICATIVA_ROTULO,
  MENSAGEM_VERIFICACAO_SECAO_DECISAO,
} from '@/lib/mensagens';
import type { StatusCadastroCliente } from '@/types/enums';
import type { DecisaoVerificacaoCliente } from '@/types/verificacaoCadastros';
import { mostrarDecisao, recusaHabilitada, TAMANHO_MAXIMO_JUSTIFICATIVA } from './regras';

export interface DecisaoVerificacaoProps {
  status: StatusCadastroCliente;
  justificativa: string;
  aoMudarJustificativa: (texto: string) => void;
  /** Há um envio de decisão em andamento: os botões ficam bloqueados. */
  enviando: boolean;
  /** Qual decisão está sendo enviada (só o botão dela mostra o carregamento). */
  decisaoEnviada: DecisaoVerificacaoCliente | null;
  aoAprovar: () => void;
  aoRecusar: () => void;
  /**
   * Visão da equipe da plataforma (só consulta): a seção de decisão não aparece. Sem botões, sem justificativa e sem o
   * texto de apoio, que só existe para a recusa. O servidor recusaria a gravação de qualquer forma.
   */
  somenteConsulta?: boolean;
}

/**
 * Decisão do cadastro (tela 18, protótipo). Aprovado não recebe decisão: aparece só o aviso. Para pendente e recusado, a
 * justificativa tem texto de apoio que diz que ela só vale para a recusa (decisão 7). Recusar só fica habilitado com
 * justificativa. "Aprovar cadastro" é o primário; "Recusar" é o destrutivo.
 */
export function DecisaoVerificacao({
  status,
  justificativa,
  aoMudarJustificativa,
  enviando,
  decisaoEnviada,
  aoAprovar,
  aoRecusar,
  somenteConsulta = false,
}: DecisaoVerificacaoProps) {
  const idJustificativa = useId();
  const idApoio = `${idJustificativa}-apoio`;

  if (somenteConsulta) return null;

  if (!mostrarDecisao(status)) {
    return <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_VERIFICACAO_JA_APROVADO}</p>;
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-subtitulo text-preto">{MENSAGEM_VERIFICACAO_SECAO_DECISAO}</h3>
      <div className="flex flex-col gap-2">
        <label htmlFor={idJustificativa} className="text-corpo-denso font-semibold text-preto">
          {MENSAGEM_VERIFICACAO_JUSTIFICATIVA_ROTULO}
        </label>
        <textarea
          id={idJustificativa}
          rows={3}
          maxLength={TAMANHO_MAXIMO_JUSTIFICATIVA}
          value={justificativa}
          disabled={enviando}
          placeholder={MENSAGEM_VERIFICACAO_JUSTIFICATIVA_PLACEHOLDER}
          aria-describedby={idApoio}
          onChange={(evento) => aoMudarJustificativa(evento.target.value)}
          className="w-full resize-y rounded-controle border-[1.5px] border-borda-campo bg-branco p-3 text-corpo text-preto transition-colors placeholder:text-texto-secundario hover:border-preto focus:border-preto disabled:opacity-60"
        />
        <p id={idApoio} className="text-corpo-denso text-texto-secundario">
          {MENSAGEM_VERIFICACAO_JUSTIFICATIVA_APOIO}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Botao
          variante="primario"
          tamanho="grande"
          icone="check_circle"
          larguraTotal
          className="sm:col-span-2"
          disabled={enviando}
          carregando={enviando && decisaoEnviada === 'APROVADO'}
          onClick={aoAprovar}
        >
          {MENSAGEM_VERIFICACAO_BOTAO_APROVAR}
        </Botao>
        <Botao
          variante="perigo"
          tamanho="grande"
          larguraTotal
          disabled={!recusaHabilitada(justificativa, enviando)}
          carregando={enviando && decisaoEnviada === 'RECUSADO'}
          onClick={aoRecusar}
        >
          {MENSAGEM_VERIFICACAO_BOTAO_RECUSAR}
        </Botao>
      </div>
    </section>
  );
}
