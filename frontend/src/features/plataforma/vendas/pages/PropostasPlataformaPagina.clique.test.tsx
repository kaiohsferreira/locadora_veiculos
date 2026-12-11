// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_CODIGO_PROPOSTA,
  MENSAGEM_COMPRAS_ERRO_PROPOSTAS,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheProposta, LinhaProposta, PaginaCompras } from '@/types/plataformaCompras';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const CAMINHO_ROTA = '/back-office/plataforma/vendas/propostas';

const LINHA: LinhaProposta = {
  idPropostaCompra: 9,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'RECUSADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

const DETALHE: DetalheProposta = {
  ...LINHA,
  placa: 'XYZ9W87',
  cor: 'Prata',
  valorUltimaParcela: 905,
  statusVeiculo: 'DISPONIVEL',
};

function pagina(itens: LinhaProposta[], total = itens.length): PaginaCompras<LinhaProposta> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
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
          <Route path="*" element={<PropostasPlataformaPagina />} />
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

describe('PropostasPlataformaPagina em clique', () => {
  it('lista mostra a parcela "48x de R$ 890,00", a recusada, sem placa e sem botão de ação', async () => {
    const comPlacaVazada = { ...LINHA, placa: 'XYZ9W87' } as unknown as LinhaProposta;
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([comPlacaVazada])));
    opcoesVazias();
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 9' });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText(/48x de R\$\s?890,00/)).toBeTruthy();
    expect(within(tabela).getByText('Recusada')).toBeTruthy();
    expect(within(tabela).queryByText('XYZ9W87')).toBeNull();
    expect(within(tabela).queryByRole('columnheader', { name: /placa/i })).toBeNull();
    expect(within(tabela).queryByRole('button')).toBeNull();
  });

  it('o filtro de situação tem as quatro: Enviada, Aceita, Recusada e Cancelada', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([LINHA])));
    opcoesVazias();
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 9' });
    const situacao = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_SITUACAO });
    const textos = within(situacao)
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(textos).toEqual(['Todas as situações', 'Enviada', 'Aceita', 'Recusada', 'Cancelada']);
  });

  it('a lista de propostas não mostra soma de entradas nem de parcelas', async () => {
    definirRota(
      'GET',
      CAMINHO_PROPOSTAS,
      respondeCom(
        pagina([
          { ...LINHA, idPropostaCompra: 31, valorEntrada: 10000 },
          { ...LINHA, idPropostaCompra: 32, valorEntrada: 20000 },
        ]),
      ),
    );
    opcoesVazias();
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 31' });
    expect(screen.queryByText(/30\.000,00/)).toBeNull();
    expect(screen.queryByText(/30000/)).toBeNull();
  });

  it('vazio sem filtro mostra a frase de nenhuma proposta', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([])));
    opcoesVazias();
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS)).toBeTruthy();
  });

  it('erro da lista mostra o título da seção de propostas', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, falhaCom(0, 'Sem conexão.'));
    opcoesVazias();
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_PROPOSTAS)).toBeTruthy();
  });

  it('?proposta=9 abre a gaveta com a placa, o título "Dados da proposta" e a última parcela', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_PROPOSTAS}/9`, respondeCom(DETALHE));
    opcoesVazias();
    renderizarPagina(`${CAMINHO_ROTA}?proposta=9`);

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('XYZ9W87')).toBeTruthy();
    expect(within(gaveta).getByText('Dados da proposta')).toBeTruthy();
    expect(within(gaveta).getByText(/R\$\s?905,00/)).toBeTruthy();
    expect(screen.getByRole('table').textContent).not.toContain('XYZ9W87');
  });

  it('clicar no número abre a gaveta, grava proposta=9 e Esc devolve o foco ao link', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_PROPOSTAS}/9`, respondeCom(DETALHE));
    opcoesVazias();
    const tela = renderizarPagina();
    const user = userEvent.setup();

    const link = await screen.findByRole('link', { name: 'nº 9' });
    await user.click(link);

    const gaveta = await screen.findByRole('dialog');
    await within(gaveta).findByText('XYZ9W87');
    expect(tela.buscaUrl()).toContain('proposta=9');
    // Tira o foco de qualquer elemento antes do Esc: sem isso, o link ainda teria o foco do clique e a prova seria falsa.
    act(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    expect(document.activeElement).not.toBe(link);
    // O evento cancel simula a tecla Esc do diálogo nativo.
    fireEvent(gaveta, new Event('cancel', { cancelable: true }));
    const linkDeVolta = await screen.findByRole('link', { name: 'nº 9' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(linkDeVolta));
  });

  it('número com prefixo AV- não é aceito: erro junto do campo e a API não é chamada', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([LINHA])));
    opcoesVazias();
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_PROPOSTA });
    await user.type(campo, 'AV-9');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do número não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText('Informe apenas o número.')).toBeTruthy();
    expect(chamadasDe('GET', `${CAMINHO_PROPOSTAS}/9`)).toHaveLength(0);
  });

  it('número que o servidor não acha (404) aparece junto do campo e a gaveta não abre', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_PROPOSTAS}/99`, falhaCom(404, 'Proposta de compra não encontrada.'));
    opcoesVazias();
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_PROPOSTA });
    await user.type(campo, '99');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do número não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText('Proposta de compra não encontrada.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_PROPOSTAS}/99`)).toHaveLength(1);
  });
});
