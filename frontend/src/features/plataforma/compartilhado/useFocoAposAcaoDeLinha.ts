import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** O que a tela recebe do hook de foco. As funções são estáveis entre renderizações. */
export interface FocoAposAcaoDeLinha {
  /** Guarda o botão que abriu a ação (ou a gaveta) e os dados que a tela mostrava naquele momento. */
  registrarGatilho: (gatilho: HTMLElement) => void;
  /**
   * Conclui a ação (depois que a mutação terminou). Se o botão que a abriu já saiu da tela, o foco vai para o título. Se
   * ainda está na tela, o pedido vale só para a atualização que segue a ação: a primeira mudança dos dados que tira o
   * botão da tela leva o foco; se a recarga terminar sem mudar nada, o pedido é descartado.
   */
  concluirAcao: () => void;
  /** Foco direto no título da página (ex.: a gaveta aberta pela URL foi fechada sem botão de origem). */
  focarTitulo: () => void;
}

/**
 * Foco depois de uma ação de linha (desativar, reativar) ou de uma ação dentro da gaveta, para as telas da plataforma. O
 * botão da ação troca ou some quando a lista é atualizada; sem este cuidado o foco se perde no body. A página passa o ref
 * do título (com tabIndex -1), os dados que mostra, se a consulta está buscando de novo, e chama `concluirAcao` no momento
 * certo.
 */
export function useFocoAposAcaoDeLinha(
  refTitulo: RefObject<HTMLHeadingElement>,
  dadosAtuais: unknown,
  buscando: boolean,
): FocoAposAcaoDeLinha {
  const refGatilho = useRef<HTMLElement | null>(null);
  /** Dados da última renderização (lidos ao abrir a ação, para saber contra o que comparar). */
  const dadosRenderizados = useRef<unknown>(dadosAtuais);
  useEffect(() => {
    dadosRenderizados.current = dadosAtuais;
  });
  /** Dados que a tela mostrava quando a ação começou. */
  const baseAcao = useRef<unknown>(dadosAtuais);
  /** Pedido de foco da ação concluída; some ao ser usado ou descartado. */
  const pedido = useRef<{ base: unknown } | null>(null);
  /** Contador que força a avaliação do pedido numa renderização logo depois de `concluirAcao`. */
  const [versaoPedido, definirVersaoPedido] = useState(0);

  const focarTitulo = useCallback(() => {
    refTitulo.current?.focus();
  }, [refTitulo]);

  const registrarGatilho = useCallback((gatilho: HTMLElement) => {
    refGatilho.current = gatilho;
    baseAcao.current = dadosRenderizados.current;
  }, []);

  const concluirAcao = useCallback(() => {
    pedido.current = { base: baseAcao.current };
    definirVersaoPedido((versao) => versao + 1);
  }, []);

  // Avalia o pedido depois de cada renderização que muda os dados, a busca ou a conclusão da ação.
  useEffect(() => {
    const pendente = pedido.current;
    if (pendente === null) return;
    const gatilho = refGatilho.current;
    const gatilhoSaiu = gatilho === null || !gatilho.isConnected;
    if (gatilhoSaiu) {
      // O botão da ação já não está na tela: o foco vai para o título. Só não mexe se a pessoa estiver digitando num campo
      // (a gaveta, ao fechar, devolve o foco ao botão Detalhes, que não é uma escolha da pessoa).
      pedido.current = null;
      const ativo = document.activeElement;
      const digitando =
        ativo instanceof HTMLInputElement || ativo instanceof HTMLTextAreaElement || ativo instanceof HTMLSelectElement;
      if (!digitando) focarTitulo();
      return;
    }
    if (dadosAtuais !== pendente.base) {
      // A mudança dos dados chegou e o botão continua na tela: o pedido foi usado, sem mover o foco.
      pedido.current = null;
      return;
    }
    // Mesmos dados: espera a recarga terminar; se terminou sem mudar nada, descarta o pedido.
    if (!buscando) pedido.current = null;
  }, [dadosAtuais, buscando, versaoPedido, focarTitulo]);

  return { registrarGatilho, concluirAcao, focarTitulo };
}
