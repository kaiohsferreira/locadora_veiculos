import { useId, type Ref } from 'react';
import { CLASSES_ERRO_SOBRE_PRETO } from '@/components/ui/estilosCampo';
import { ACESSO_OPCAO_CLIENTE, ACESSO_OPCAO_EQUIPE, ACESSO_ROTULO_PERFIL } from '@/lib/mensagens';
import type { PerfilApi } from '@/types/autenticacao';

export interface SeletorPerfilProps {
  /** Perfil escolhido agora. */
  valor: PerfilApi;
  aoMudar: (perfil: PerfilApi) => void;
  /** Mensagem de erro do campo (ex.: perfil não informado). */
  erro?: string;
  /** Ref do campo para o foco (ex.: `field.ref` do Controller). Vai para a opção marcada. */
  campoRef?: Ref<HTMLInputElement>;
  /** Rótulo do grupo. Padrão: "Perfil de acesso". A recuperação usa "Perfil do cadastro". */
  rotulo?: string;
}

interface OpcaoPerfil {
  valor: PerfilApi;
  rotulo: string;
}

const OPCOES_PERFIL: readonly OpcaoPerfil[] = [
  { valor: 'CLIENTE', rotulo: ACESSO_OPCAO_CLIENTE },
  { valor: 'FUNCIONARIO', rotulo: ACESSO_OPCAO_EQUIPE },
];

/**
 * Escolha entre Cliente e Equipe, sobre a barra escura (protótipo: `.sw`, dois segmentos em 52 px; o marcado fica
 * branco com texto preto e negrito). Grupo de rádios nativos: setas e Tab funcionam pelo teclado. Redesenhado em
 * 11/12/2026; o estado marcado aparece também pelo texto em negrito, não só pela cor.
 */
export function SeletorPerfil({ valor, aoMudar, erro, campoRef, rotulo = ACESSO_ROTULO_PERFIL }: SeletorPerfilProps) {
  const idGerado = useId();
  const idRotulo = `${idGerado}-rotulo`;
  const idErro = `${idGerado}-erro`;
  const nomeGrupo = `${idGerado}-perfil`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={idRotulo} className="block text-corpo-denso font-semibold text-sobre-preto-rotulo">
        {rotulo}
      </span>

      <div
        role="radiogroup"
        aria-labelledby={idRotulo}
        aria-required="true"
        aria-describedby={erro ? idErro : undefined}
        className="grid h-[52px] grid-cols-2 gap-1 rounded-bloco border-[1.5px] border-preto-campo-borda bg-preto-campo-fundo p-1"
      >
        {OPCOES_PERFIL.map((opcao) => {
          const selecionado = valor === opcao.valor;
          return (
            <label
              key={opcao.valor}
              className={
                'relative flex cursor-pointer items-center justify-center rounded-controle text-corpo transition-colors motion-reduce:transition-none ' +
                'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-acento-foco-sobre-preto ' +
                (selecionado ? 'bg-branco font-semibold text-preto' : 'font-medium text-sobre-preto-rotulo hover:text-branco')
              }
            >
              <input
                ref={selecionado ? campoRef : undefined}
                type="radio"
                name={nomeGrupo}
                value={opcao.valor}
                checked={selecionado}
                onChange={() => aoMudar(opcao.valor)}
                className="sr-only"
              />
              <span>{opcao.rotulo}</span>
            </label>
          );
        })}
      </div>

      {erro && (
        <p id={idErro} role="alert" className={CLASSES_ERRO_SOBRE_PRETO}>
          {erro}
        </p>
      )}
    </div>
  );
}
