import type { FormEvent, ReactNode } from 'react';
import { Botao, Campo } from '@/components/ui';
import { CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM } from '@/components/ui/estilosCampo';
import { MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR } from '@/lib/mensagens';
import { TAMANHO_MAXIMO_TERMO } from '../listagem/parametros';

export interface CampoBuscaPessoaProps {
  /** Rótulo visível do campo (ex.: "Buscar por nome, CPF completo ou e-mail completo"). */
  rotuloBusca: string;
  /** Dica de ajuda que fica sempre abaixo do campo (o protótipo mostra a orientação antes da busca). */
  dicaAjuda?: string;
  /** Texto de erro quando o termo foi recusado (a mesma dica, em vermelho), ou ausente. */
  dicaRecusa?: string;
  valor: string;
  aoMudar: (valor: string) => void;
  /** Envio: Enter no campo ou o botão Buscar. Só aqui o termo sai para o servidor. */
  aoEnviar: (evento: FormEvent<HTMLFormElement>) => void;
  /** Controles ao lado (filtros), quando houver. */
  filtros?: ReactNode;
}

/**
 * Formulário de busca de pessoa (`.flt` do protótipo): campo com rótulo visível, o botão primário Buscar e, ao lado, os
 * filtros. Digitar não envia nada: a busca só sai no Enter ou no botão. A dica aparece abaixo do campo; quando o termo foi
 * recusado, o erro troca a dica (não há chamada ao servidor nesse caso).
 */
export function CampoBuscaPessoa({ rotuloBusca, dicaAjuda, dicaRecusa, valor, aoMudar, aoEnviar, filtros }: CampoBuscaPessoaProps) {
  return (
    <form aria-label={rotuloBusca} noValidate onSubmit={aoEnviar} className="flex flex-wrap items-start gap-4">
      <div className="w-full min-w-0 sm:w-[28rem]">
        <Campo
          rotulo={rotuloBusca}
          altura="filtro"
          type="search"
          iconeInicial="search"
          maxLength={TAMANHO_MAXIMO_TERMO}
          autoComplete="off"
          value={valor}
          dica={dicaRecusa === undefined ? dicaAjuda : undefined}
          erro={dicaRecusa}
          onChange={(evento) => aoMudar(evento.target.value)}
        />
      </div>
      <Botao
        type="submit"
        icone="search"
        variante="primario"
        tamanho="medio"
        className={`w-full sm:w-auto ${CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}`}
      >
        {MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR}
      </Botao>
      {filtros}
    </form>
  );
}
