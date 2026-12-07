import type { FormEvent, ReactNode } from 'react';
import { Botao, Campo } from '@/components/ui';
import { MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR } from '@/lib/mensagens';
import { TAMANHO_MAXIMO_TERMO } from '../listagem/parametros';

export interface CampoBuscaPessoaProps {
  rotuloBusca: string;
  /** Texto de ajuda do campo quando o termo foi recusado (a dica), ou ausente. */
  dicaRecusa?: string;
  valor: string;
  aoMudar: (valor: string) => void;
  /** Envio: Enter no campo ou o botão Buscar. Só aqui o termo sai para o servidor. */
  aoEnviar: (evento: FormEvent<HTMLFormElement>) => void;
  /** Controles ao lado (filtros), quando houver. */
  filtros?: ReactNode;
}

/**
 * Formulário de busca de pessoa: campo de texto e o botão Buscar. Digitar não envia nada: a busca só sai no Enter ou no botão.
 * A dica aparece no campo quando o termo foi recusado (não há chamada ao servidor nesse caso).
 */
export function CampoBuscaPessoa({ rotuloBusca, dicaRecusa, valor, aoMudar, aoEnviar, filtros }: CampoBuscaPessoaProps) {
  return (
    <form
      aria-label={rotuloBusca}
      noValidate
      onSubmit={aoEnviar}
      className="flex flex-wrap items-start gap-4 rounded-cartao bg-branco p-4 shadow-cartao"
    >
      <div className="flex w-full flex-wrap items-start gap-4 sm:w-auto">
        <div className="w-full min-w-0 sm:w-[28rem]">
          <Campo
            rotulo={rotuloBusca}
            ocultarRotulo
            type="search"
            iconeInicial="search"
            placeholder={rotuloBusca}
            maxLength={TAMANHO_MAXIMO_TERMO}
            autoComplete="off"
            value={valor}
            erro={dicaRecusa}
            onChange={(evento) => aoMudar(evento.target.value)}
          />
        </div>
        <div>
          <Botao type="submit" icone="search" variante="contorno">
            {MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR}
          </Botao>
        </div>
      </div>
      {filtros && <div className="flex flex-wrap items-start gap-4">{filtros}</div>}
    </form>
  );
}
