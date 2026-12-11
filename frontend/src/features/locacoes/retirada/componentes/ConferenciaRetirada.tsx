import { useId, type FormEvent, type ReactNode } from 'react';
import { Icone } from '@/components/ui';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import type { ContextoRetirada } from '@/types/retirada';
import type { EscolhaSimulacaoCaucao, SituacaoPreAutorizacao } from '../regrasCaucaoRetirada';
import { contarConferidos, linhaDeEnvio, textoAvisoCnhVencida, textoResultadoItem } from '../regrasRetirada';
import type { ConferenciaRetirada as ValoresConferencia, ItemConferencia } from '../validacaoRetirada';
import { SimulacaoCaucaoRetirada } from './SimulacaoCaucaoRetirada';

/** Id do formulário: o botão principal, que fica na barra fixa, envia por ele (atributo form). */
export const ID_FORMULARIO_RETIRADA = 'formulario-conferencia-retirada';

/** Caução na conferência: o item da pré-autorização, depois da lista. Só existe com a caução exigida. */
export interface CaucaoConferenciaProps {
  /** Valor pronto do servidor, no título do item. */
  valorCaucaoStr: string;
  cartaoReal?: ReactNode;
  /**
   * O que fica no lugar do painel (situacaoDaPreAutorizacao): PAINEL, o painel de simulação; INDISPONIVEL, o texto de
   * indisponível inteiro; SEM_PERMISSAO, o aviso de que só atendente ou administrador inicia com caução (ajuste A1).
   */
  situacao: SituacaoPreAutorizacao;
  escolha: EscolhaSimulacaoCaucao | null;
  aoEscolher: (escolha: EscolhaSimulacaoCaucao) => void;
}

export interface ConferenciaRetiradaProps {
  contexto: ContextoRetirada;
  valores: ValoresConferencia;
  /** Atestados em uso, na ordem do protótipo: 3 sem caução e 4 com a caução exigida (a titularidade do cartão entra). */
  itens: readonly ItemConferencia[];
  /** Nulo sem caução. Com a caução exigida, o item da pré-autorização aparece depois da lista (não conta no contador). */
  caucao: CaucaoConferenciaProps | null;
  /** Nome de quem está logado, para a linha de resultado. Nulo quando não há nome. */
  nomeFuncionario: string | null;
  /** Bloqueia as caixas, o painel de simulação e o formulário (consulta atualizando, envio ou retirada indisponível). */
  bloqueada: boolean;
  ocupada: boolean;
  indisponivel: boolean;
  /** Erro da abertura da locação (texto do servidor e, quando houver, o complemento). */
  alertaErro: ReactNode;
  aoAlternar: (item: ItemConferencia) => void;
  aoEnviar: (evento: FormEvent<HTMLFormElement>) => void;
}

interface ItemProps {
  item: ItemConferencia;
  contexto: ContextoRetirada;
  marcado: boolean;
  nomeFuncionario: string | null;
  bloqueado: boolean;
  aoAlternar: (item: ItemConferencia) => void;
}

/**
 * Um dos atestados (protótipo BoRetirada, bloco `.cl`): uma caixa de seleção dentro de um rótulo que ocupa o cartão inteiro.
 * O nome da caixa é o título do próprio item. Marcado, o cartão ganha a borda e o fundo verdes e a linha de quem conferiu.
 */
function ItemConferenciaRetirada({ item, contexto, marcado, nomeFuncionario, bloqueado, aoAlternar }: ItemProps) {
  const idTitulo = useId();
  const textos = M.itens[item];
  const linhas: ReactNode[] = [];
  if (item === 'cnhOriginal') {
    const itens = M.itens.cnhOriginal;
    linhas.push(<span key="dados" className="text-corpo-denso text-texto-apoio-escuro">{itens.dados(contexto.cnhCategoria, contexto.cnhValidadeStr)}</span>);
    linhas.push(<span key="envio" className="text-corpo-denso text-texto-apoio-escuro">{linhaDeEnvio(contexto.cnhEnviadaEmStr, itens.envioComData, itens.semEnvio)}</span>);
  }
  if (item === 'comprovanteResidencia') {
    const itens = M.itens.comprovanteResidencia;
    linhas.push(<span key="envio" className="text-corpo-denso text-texto-apoio-escuro">{linhaDeEnvio(contexto.comprovanteResidenciaEnviadoEmStr, itens.envioComData, itens.semEnvio)}</span>);
  }
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-4 rounded-zona border border-linha bg-branco p-4 transition-colors hover:border-preto has-[:checked]:border-situacao-disponivel-bolinha has-[:checked]:bg-sucesso-suave has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 motion-reduce:transition-none">
        <input
          type="checkbox"
          checked={marcado}
          disabled={bloqueado}
          aria-labelledby={idTitulo}
          onChange={() => aoAlternar(item)}
          className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-preto"
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span id={idTitulo} className="text-corpo font-semibold text-preto">{textos.titulo}</span>
          <span className="text-corpo-denso text-texto-secundario">{textos.descricao}</span>
          {linhas}
          {marcado && (
            <span className="mt-1 flex items-center gap-1 text-corpo-denso font-semibold text-situacao-disponivel-texto">
              <Icone nome="check" tamanho={16} />
              {textoResultadoItem(nomeFuncionario)}
            </span>
          )}
        </span>
      </label>
    </li>
  );
}

/** Texto do item da pré-autorização no lugar do painel (indisponível ou cargo sem permissão), sem role="alert". */
function AvisoPreAutorizacao({ texto }: { texto: string }) {
  return (
    <p className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-4 text-corpo-denso text-erro-texto">
      <Icone nome="block" tamanho={18} />
      <span>{texto}</span>
    </p>
  );
}

/**
 * Item "Pré-autorização da caução" do protótipo (bloco `.bx2`), depois da lista, SEM caixa: a pré-autorização acontece no
 * clique do botão principal. No lugar do painel vêm, nesta ordem, o texto de indisponível, o aviso do cargo sem permissão
 * (ajuste A1) ou o painel de simulação, com o cartão real quando o provedor é o do cartão. Não conta no contador.
 */
function ItemPreAutorizacaoCaucao({ caucao }: { caucao: CaucaoConferenciaProps }) {
  return (
    <div className="flex flex-col gap-2 rounded-zona bg-cinza-claro p-4">
      <h3 className="text-subtitulo text-preto">{M.preAutorizacaoTitulo(caucao.valorCaucaoStr)}</h3>
      <p className="text-corpo-denso text-texto-secundario">{M.preAutorizacaoDescricao}</p>
      {caucao.situacao === 'PAINEL' ? caucao.cartaoReal ?? (
        <SimulacaoCaucaoRetirada escolha={caucao.escolha} aoEscolher={caucao.aoEscolher} />
      ) : (
        <AvisoPreAutorizacao texto={caucao.situacao === 'INDISPONIVEL' ? M.caucaoIndisponivel : M.caucaoCargoSemPermissao} />
      )}
    </div>
  );
}

/**
 * Conferência da retirada (protótipo BoRetirada, coluna da esquerda): título com o contador, a instrução ao operador, os
 * atestados em caixas de seleção e, com a caução exigida, a pré-autorização. Os itens são atestados do atendente; nada é
 * gravado. No topo aparecem, nesta ordem, o aviso de retirada indisponível e o de CNH vencida, que não bloqueia nada.
 */
export function ConferenciaRetirada({ contexto, valores, itens, caucao, nomeFuncionario, bloqueada, ocupada, indisponivel, alertaErro, aoAlternar, aoEnviar }: ConferenciaRetiradaProps) {
  const idTitulo = useId();
  const conferidos = contarConferidos(valores, itens);
  const completo = conferidos === itens.length;
  const aviso = textoAvisoCnhVencida(contexto);
  return (
    <form id={ID_FORMULARIO_RETIRADA} noValidate onSubmit={aoEnviar} aria-busy={ocupada} aria-labelledby={idTitulo} className="flex flex-col gap-6">
      {indisponivel && (
        <p role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-4 text-corpo-denso text-erro-texto">
          <Icone nome="block" tamanho={18} />
          <span>{M.indisponivel}</span>
        </p>
      )}
      {aviso && (
        <p role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-4 text-corpo-denso text-erro-texto">
          <Icone nome="warning" tamanho={18} />
          <span>{aviso}</span>
        </p>
      )}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id={idTitulo} className="text-titulo-secao text-preto">{M.checklist}</h2>
          <span
            className={`rounded-pilula px-3 py-1 text-corpo-denso font-semibold ${completo ? 'bg-situacao-disponivel-fundo text-situacao-disponivel-texto' : 'bg-situacao-pendente-fundo text-situacao-pendente-texto'}`}
          >
            {M.contadorConferidos(conferidos, itens.length)}
          </span>
        </div>
        <p className="flex items-start gap-2.5 rounded-bloco bg-cinza-medio px-3.5 py-3 text-apoio-leitura text-texto-apoio-escuro">
          <Icone nome="info" tamanho={18} />
          <span>{M.instrucao}</span>
        </p>
      </div>
      <fieldset disabled={bloqueada} className="flex min-w-0 flex-col gap-3">
        <legend className="mb-1 text-corpo-denso font-semibold text-preto">{M.legendaConferencia}</legend>
        <ul className="flex flex-col gap-3">
          {itens.map((item) => (
            <ItemConferenciaRetirada
              key={item}
              item={item}
              contexto={contexto}
              marcado={valores[item]}
              nomeFuncionario={nomeFuncionario}
              bloqueado={bloqueada}
              aoAlternar={aoAlternar}
            />
          ))}
        </ul>
        {caucao && <ItemPreAutorizacaoCaucao caucao={caucao} />}
        {alertaErro}
      </fieldset>
    </form>
  );
}
