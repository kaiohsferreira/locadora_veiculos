// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_CODIGO_VENDA,
  MENSAGEM_COMPRAS_ERRO_VENDAS,
  MENSAGEM_COMPRAS_FILTRO_ESTAGIO,
  MENSAGEM_COMPRAS_FILTRO_FORMA,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheVenda, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';
import VendasPlataformaPagina from './VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const CAMINHO_ROTA = '/back-office/plataforma/vendas/seminovos';

const LINHA: LinhaVenda = {
  idVenda: 7,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'FINANCIAMENTO',
  statusDocumentacao: 'EM_TRANSFERENCIA',
  valorVenda: 61500,
};

const DETALHE: DetalheVenda = {
  ...LINHA,
  placa: 'XYZ9W87',
  cor: 'Prata',
  statusVeiculo: 'VENDIDO',
};

function pagina(itens: LinhaVenda[], total = itens.length): PaginaCompras<LinhaVenda> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: '2026-10-05', ate: '2026-11-03' };
}

/** Casca com o título (h1) e o Outlet, como na rota real. */
function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_VENDAS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarPagina(rota = CAMINHO_ROTA) {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota },
  );
  return { ...resultado, buscaUrl: () => sonda.busca };
}

function opcoesVazias() {
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('VendasPlataformaPagina em clique', () => {
  it('lista mostra o número como link, a data cortada e o valor, sem placa e sem botão de ação', async () => {
    const comPlacaVazada = { ...LINHA, placa: 'XYZ9W87' } as unknown as LinhaVenda;
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([comPlacaVazada])));
    opcoesVazias();
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 7' });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('03/11/2026')).toBeTruthy();
    expect(within(tabela).getByText('Fiat Argo 2024')).toBeTruthy();
    expect(within(tabela).queryByText('XYZ9W87')).toBeNull();
    expect(within(tabela).queryByRole('columnheader', { name: /placa/i })).toBeNull();
    expect(within(tabela).queryByRole('button')).toBeNull();
  });

  it('vazio sem filtro mostra a frase de nenhuma venda', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([])));
    opcoesVazias();
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS)).toBeTruthy();
  });

  it('erro da lista mostra o título da seção de vendas e "Tentar novamente"', async () => {
    definirRota('GET', CAMINHO_VENDAS, falhaCom(0, 'Sem conexão.'));
    opcoesVazias();
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_VENDAS)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('os filtros de estágio e de forma aparecem com os rótulos do contrato', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    opcoesVazias();
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 7' });
    const estagio = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_ESTAGIO });
    const forma = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_FORMA });
    const textosEstagio = within(estagio).getAllByRole('option').map((opcao) => opcao.textContent);
    const textosForma = within(forma).getAllByRole('option').map((opcao) => opcao.textContent);
    expect(textosEstagio).toEqual(['Todos os estágios', 'Documentação pendente', 'Em transferência', 'Concluída']);
    expect(textosForma).toEqual(['Todas as formas', 'À vista', 'Financiamento', 'Consórcio']);
  });

  it('?venda=7 no endereço abre a gaveta com a placa só ali e o título "Dados da venda"', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_VENDAS}/7`, respondeCom(DETALHE));
    opcoesVazias();
    renderizarPagina(`${CAMINHO_ROTA}?venda=7`);

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('XYZ9W87')).toBeTruthy();
    expect(within(gaveta).getByText('Dados da venda')).toBeTruthy();
    expect(screen.getByRole('table').textContent).not.toContain('XYZ9W87');
  });

  it('clicar no número abre a gaveta, grava venda=7 e Esc devolve o foco ao link', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_VENDAS}/7`, respondeCom(DETALHE));
    opcoesVazias();
    const tela = renderizarPagina();
    const user = userEvent.setup();

    const link = await screen.findByRole('link', { name: 'nº 7' });
    await user.click(link);

    const gaveta = await screen.findByRole('dialog');
    await within(gaveta).findByText('XYZ9W87');
    expect(tela.buscaUrl()).toContain('venda=7');
    fireEvent(gaveta, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(tela.buscaUrl()).not.toContain('venda=7'));
    await waitFor(() => expect(document.activeElement).toBe(link));
  });

  it('número com AV- não é aceito: erro junto do campo e a API não é chamada', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    opcoesVazias();
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_VENDA });
    await user.type(campo, 'AV-123');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do número não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText('Informe apenas o número.')).toBeTruthy();
    expect(chamadasDe('GET', `${CAMINHO_VENDAS}/123`)).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('número que o servidor não acha (404) aparece junto do campo e a gaveta não abre', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_VENDAS}/99`, falhaCom(404, 'Venda não encontrada.'));
    opcoesVazias();
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_VENDA });
    await user.type(campo, '99');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do número não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText('Venda não encontrada.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_VENDAS}/99`)).toHaveLength(1);
  });

  it('página 6 no endereço cai na página 1 e não vai ao servidor', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(pagina([LINHA])));
    opcoesVazias();
    renderizarPagina(`${CAMINHO_ROTA}?pagina=6`);

    await screen.findByRole('link', { name: 'nº 7' });
    for (const chamada of chamadasDe('GET', CAMINHO_VENDAS)) {
      expect(chamada.parametros).not.toMatchObject({ pagina: 6 });
    }
  });
});
