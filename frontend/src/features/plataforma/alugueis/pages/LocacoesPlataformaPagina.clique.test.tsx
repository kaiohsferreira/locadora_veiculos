// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_CODIGO_LOCACAO,
  MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_LOCACOES,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_GAVETA_DADOS_LOCACAO,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ATRASADAS,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheLocacao, LinhaLocacao, PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOCACOES = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaLocacao = {
  idLocacao: 12,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  idReserva: 7,
  codigoReserva: 'AV-00007',
  dataRetirada: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  dataDevolucaoEfetiva: null,
  situacao: 'EM_ANDAMENTO',
  valorDiaria: 150,
  valorTotal: null,
};

const DETALHE: DetalheLocacao = {
  ...LINHA,
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'XYZ9W87',
  kmSaida: 15000,
  kmChegada: null,
};

function pagina(itens: LinhaLocacao[], total = itens.length): PaginaCompras<LinhaLocacao> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

/** Casca com o título (h1) e o Outlet, como na rota real. */
function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarPagina(rota = '/back-office/plataforma/alugueis/locacoes') {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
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

describe('LocacoesPlataformaPagina em clique', () => {
  it('lista mostra o número como link e a reserva de origem, sem placa e sem botão de ação', async () => {
    const comPlacaVazada = { ...LINHA, placa: 'XYZ9W87' } as unknown as LinhaLocacao;
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([comPlacaVazada])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 12' });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('AV-00007')).toBeTruthy();
    expect(within(tabela).queryByText('XYZ9W87')).toBeNull();
    expect(within(tabela).queryByRole('columnheader', { name: /placa/i })).toBeNull();
    expect(within(tabela).queryByRole('button')).toBeNull();
  });

  it('vazio sem filtro mostra a frase de nenhuma locação', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_LOCACOES)).toBeTruthy();
  });

  it('erro da lista mostra o título da seção de locações', async () => {
    definirRota('GET', CAMINHO_LOCACOES, falhaCom(0, 'Sem conexão.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_LOCACOES)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('?locacao=12 no endereço abre a gaveta com a placa só ali', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_LOCACOES}/12`, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/locacoes?locacao=12');

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('XYZ9W87')).toBeTruthy();
    expect(screen.getByRole('table').textContent).not.toContain('XYZ9W87');
  });

  it('clicar no número abre a gaveta, grava locacao=12 e Esc devolve o foco ao link', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_LOCACOES}/12`, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    const tela = renderizarPagina();
    const user = userEvent.setup();

    const link = await screen.findByRole('link', { name: 'nº 12' });
    await user.click(link);

    const gaveta = await screen.findByRole('dialog');
    await within(gaveta).findByText('XYZ9W87');
    expect(tela.buscaUrl()).toContain('locacao=12');
    fireEvent(gaveta, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(tela.buscaUrl()).not.toContain('locacao=12'));
    await waitFor(() => expect(document.activeElement).toBe(link));
  });

  it('número que o servidor não acha (404) aparece junto do campo e a gaveta não abre', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_LOCACOES}/99`, falhaCom(404, MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_LOCACAO });
    await user.type(campo, '99');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do número não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_LOCACOES}/99`)).toHaveLength(1);
  });

  it('período inválido no endereço não manda as datas ao servidor', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/locacoes?de=2026-11-30&ate=2026-11-01');

    await screen.findByRole('link', { name: 'nº 12' });
    for (const chamada of chamadasDe('GET', CAMINHO_LOCACOES)) {
      expect(chamada.parametros).not.toMatchObject({ de: '2026-11-30' });
    }
  });

  it('filtro de situação diz "Em andamento (com as atrasadas)" e "Atrasadas", e as quatro opções aparecem', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 12' });
    const filtro = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_SITUACAO });
    const textos = within(filtro)
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(textos).toContain(MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO);
    expect(textos).toContain(MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ATRASADAS);
    expect(textos).toContain('Finalizada');
    expect(textos).toContain('Cancelada');
    expect(textos).not.toContain('Em andamento');
    expect(textos).not.toContain('Atrasada');
  });

  it('a lista de locações não mostra soma em reais, nem no rodapé', async () => {
    definirRota(
      'GET',
      CAMINHO_LOCACOES,
      respondeCom(
        pagina([
          { ...LINHA, idLocacao: 21, valorTotal: 100 },
          { ...LINHA, idLocacao: 22, valorTotal: 200 },
        ]),
      ),
    );
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'nº 21' });
    expect(screen.queryByText(/300,00/)).toBeNull();
  });

  it('a primeira seção da gaveta se chama "Dados da locação"', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_LOCACOES}/12`, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/locacoes?locacao=12');

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_GAVETA_DADOS_LOCACAO)).toBeTruthy();
  });
});
