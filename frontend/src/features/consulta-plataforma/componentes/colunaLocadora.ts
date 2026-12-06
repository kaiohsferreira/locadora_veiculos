import { createElement } from 'react';
import type { ColunaTabela } from '@/components/ui';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import type { LocadoraCruaDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { montarLocadoraDaLinha } from '../montarLocadoraDaLinha';
import { CelulaLocadoraConsulta } from './CelulaLocadoraConsulta';

/**
 * Coluna "Locadora" das tabelas das telas padrão. `acessor` devolve o id e o nome que a linha traz do servidor; cidade,
 * UF e a marca de desativada vêm de `opcoes` (as opções carregadas, ou `undefined` enquanto carregam ou com erro).
 * A tela decide quando a coluna entra (só para a equipe da plataforma); esta função só monta a coluna.
 */
export function colunaLocadora<T>(
  acessor: (item: T) => LocadoraCruaDaLinha,
  opcoes: readonly OpcaoLocadoraConsulta[] | undefined,
): ColunaTabela<T> {
  return {
    chave: 'locadora',
    titulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
    renderizar: (item: T) => {
      const locadora = montarLocadoraDaLinha(acessor(item), opcoes);
      return locadora === null ? null : createElement(CelulaLocadoraConsulta, locadora);
    },
  };
}
