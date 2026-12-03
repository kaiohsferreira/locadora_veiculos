// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartaoListaComGaveta } from './CartaoListaComGaveta';

afterEach(() => cleanup());

const TABELA = <p>conteudo da tabela</p>;

describe('CartaoListaComGaveta: erro da lista', () => {
  it('(a) erro SEM página carregada mostra o estado de erro com "Tentar novamente", no lugar da tabela', async () => {
    const aoTentar = vi.fn();
    render(
      <CartaoListaComGaveta
        dados={undefined}
        item="venda"
        erro={{ titulo: 'Não foi possível carregar as vendas.', mensagem: 'Falha de rede', aoTentarNovamente: aoTentar, tentando: false }}
        tabela={TABELA}
        aoMudarPagina={() => undefined}
        buscando={false}
      />,
    );

    expect(screen.getByText('Não foi possível carregar as vendas.')).toBeTruthy();
    expect(screen.queryByText('conteudo da tabela')).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(aoTentar).toHaveBeenCalledTimes(1);
  });

  it('(b) erro COM página em cache mantém a tabela, o total e a paginação, e não mostra o estado de erro', () => {
    render(
      <CartaoListaComGaveta
        dados={{ total: 137, limiteAtingido: false, pagina: 2, tamanhoPagina: 20 }}
        item="venda"
        erro={{ titulo: 'Não foi possível carregar as vendas.', mensagem: 'Falha de rede', aoTentarNovamente: () => undefined, tentando: false }}
        tabela={TABELA}
        aoMudarPagina={() => undefined}
        buscando={false}
      />,
    );

    expect(screen.getByText('conteudo da tabela')).toBeTruthy();
    expect(screen.getByText('137 vendas', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByText('Não foi possível carregar as vendas.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).toBeNull();
  });
});
