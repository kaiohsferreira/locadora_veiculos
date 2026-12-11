// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostasEmSequencia, type RespostaRota } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_ABA_RESERVAS,
  MENSAGEM_COMPRAS_CODIGO_RESERVA,
  MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_RESERVAS,
  MENSAGEM_COMPRAS_FILTRO_LOCADORA,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS,
  MENSAGEM_COMPRAS_GAVETA_DADOS_RESERVA,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheReserva, LinhaReserva, OpcaoLocadoraCompras, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_RESERVA_7 = `${CAMINHO_RESERVAS}/7`;
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaReserva = {
  idReserva: 7,
  codigo: 'AV-00007',
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  nomeCategoria: 'Econômico',
  dataReserva: '2026-11-01T09:00:00',
  dataRetiradaPrevista: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  diarias: 3,
  situacao: 'CONFIRMADA',
  valorEstimado: 450,
};

const DETALHE: DetalheReserva = {
  ...LINHA,
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'ABC1D23',
  idLocacaoOriginada: null,
  situacaoLocacaoOriginada: null,
};

function pagina(itens: LinhaReserva[], total = itens.length): PaginaCompras<LinhaReserva> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

/** Casca com o título (h1) e o Outlet: a página lê o contexto das abas, como na rota real. */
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

function renderizarPagina(rota = '/back-office/plataforma/alugueis/reservas') {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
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

describe('ReservasPlataformaPagina em clique: lista', () => {
  it('mostra o código como link, a locadora e o valor por linha, sem placa e sem botão de ação', async () => {
    const comPlacaVazada = { ...LINHA, placa: 'ABC1D23' } as unknown as LinhaReserva;
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([comPlacaVazada])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'AV-00007' });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByRole('link', { name: 'AV-00007' })).toBeTruthy();
    expect(within(tabela).getByText('Atlas Locadora')).toBeTruthy();
    expect(within(tabela).queryByText('ABC1D23')).toBeNull();
    expect(within(tabela).queryByRole('columnheader', { name: /placa/i })).toBeNull();
    expect(within(tabela).queryByRole('button')).toBeNull();
  });

  it('rodapé com uma reserva fala no singular e não traz soma em reais', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'AV-00007' });
    await waitFor(() => expect(document.body.textContent).toContain('de 1 reserva'));
    expect(document.body.textContent).not.toContain('de 1 reservas');
    expect(document.body.textContent).not.toMatch(/Total[^.]*R\$/);
  });

  it('vazio sem filtro mostra a frase de nenhuma reserva', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_RESERVAS)).toBeTruthy();
  });

  it('erro da lista mostra o título, a mensagem do servidor e Tentar novamente que refaz a consulta', async () => {
    definirRota(
      'GET',
      CAMINHO_RESERVAS,
      respostasEmSequencia(falhaCom(0, 'Sem conexão.'), respondeCom(pagina([LINHA]))),
    );
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_RESERVAS)).toBeTruthy();
    expect(screen.getByText('Sem conexão.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('link', { name: 'AV-00007' })).toBeTruthy();
  });

  it('período inválido no endereço não vai ao servidor com as datas', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/reservas?de=2026-11-30&ate=2026-11-01');

    await screen.findByRole('link', { name: 'AV-00007' });
    const chamadas = chamadasDe('GET', CAMINHO_RESERVAS);
    expect(chamadas.length).toBeGreaterThan(0);
    for (const chamada of chamadas) {
      expect(chamada.parametros).not.toMatchObject({ de: '2026-11-30' });
    }
  });

  it('sem datas no endereço, o pedido não leva de nem ate', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'AV-00007' });
    const chamadas = chamadasDe('GET', CAMINHO_RESERVAS);
    expect(chamadas.length).toBeGreaterThan(0);
    for (const chamada of chamadas) {
      expect(chamada.parametros).not.toHaveProperty('de');
      expect(chamada.parametros).not.toHaveProperty('ate');
    }
  });

  it('com de e ate no endereço, os dois vão no pedido', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/reservas?de=2026-11-01&ate=2026-11-30');

    await screen.findByRole('link', { name: 'AV-00007' });
    const chamadas = chamadasDe('GET', CAMINHO_RESERVAS);
    expect(chamadas.length).toBeGreaterThan(0);
    for (const chamada of chamadas) {
      expect(chamada.parametros).toMatchObject({ de: '2026-11-01', ate: '2026-11-30' });
    }
  });

  it('o título recebe o foco ao entrar na página', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('link', { name: 'AV-00007' });
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
  });

  it('a tabela não tem a coluna de placa, e o rótulo da aba fica como legenda', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    const tabela = await screen.findByRole('table');
    expect(within(tabela).getByText(MENSAGEM_COMPRAS_ABA_RESERVAS, { exact: false })).toBeTruthy();
  });
});

describe('ReservasPlataformaPagina em clique: gaveta e código', () => {
  it('a primeira seção da gaveta se chama "Dados da reserva"', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', `${CAMINHO_RESERVAS}/7`, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/reservas?reserva=7');

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_GAVETA_DADOS_RESERVA)).toBeTruthy();
  });

  it('?reserva=7 no endereço abre a gaveta com a placa só ali', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_RESERVA_7, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/reservas?reserva=7');

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('ABC1D23')).toBeTruthy();
    expect(screen.getByText('ABC1D23')).toBeTruthy();
    expect(screen.getByRole('table').textContent).not.toContain('ABC1D23');
  });

  it('clicar no código abre a gaveta, grava reserva=7 no endereço e Esc devolve o foco ao link', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_RESERVA_7, respondeCom(DETALHE));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    const tela = renderizarPagina();
    const user = userEvent.setup();

    const link = await screen.findByRole('link', { name: 'AV-00007' });
    await user.click(link);

    const gaveta = await screen.findByRole('dialog');
    await within(gaveta).findByText('ABC1D23');
    expect(tela.buscaUrl()).toContain('reserva=7');
    fireEvent(gaveta, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(tela.buscaUrl()).not.toContain('reserva=7'));
    await waitFor(() => expect(document.activeElement).toBe(link));
  });

  it('código com formato inválido não chama o servidor e não abre a gaveta', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_RESERVA });
    await user.type(campo, 'ABC');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do código não encontrado.');
    fireEvent.submit(formulario);
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });

    // Nenhum detalhe foi pedido ao servidor: nem o id 7, nem os ids que um código inválido produziria (0 e 42).
    for (const caminho of [CAMINHO_RESERVA_7, `${CAMINHO_RESERVAS}/0`, `${CAMINHO_RESERVAS}/42`]) {
      expect(chamadasDe('GET', caminho)).toHaveLength(0);
    }
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('código que o servidor não acha (404) aparece junto do campo e a gaveta não abre', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', '/api/plataforma/alugueis/reservas/9', falhaCom(404, MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: MENSAGEM_COMPRAS_CODIGO_RESERVA });
    await user.type(campo, 'AV-00009');
    const formulario = campo.closest('form');
    if (formulario === null) throw new Error('Formulário do código não encontrado.');
    fireEvent.submit(formulario);

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a página não tem botão de ação em nenhum lugar (só consulta)', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();

    await screen.findByRole('table');
    const nomes = screen.getAllByRole('button').map((botao) => botao.textContent ?? '');
    for (const nome of nomes) {
      expect(nome).not.toMatch(/cancelar|encerrar|editar|excluir|retirar|devolver/i);
    }
  });
});

/** Página `numero` da lista de reservas, com 45 registros (três páginas). */
function paginaNumero(numero: number): PaginaCompras<LinhaReserva> {
  return { itens: [LINHA], total: 45, pagina: numero, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

/** Página pedida (o padrão é a primeira) e situação pedida, lidas dos parâmetros do pedido simulado. */
function paginaDoPedido(parametros: unknown): number {
  return (parametros as { pagina?: number } | undefined)?.pagina ?? 1;
}

function situacaoDoPedido(parametros: unknown): string | undefined {
  return (parametros as { situacao?: string } | undefined)?.situacao;
}

/** Deixa as respostas da API de mentira chegarem e o React aplicar o efeito do foco. */
async function esperarRespostas(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('ReservasPlataformaPagina em clique: locadora do endereço', () => {
  it('locadora acima do teto não vai ao servidor e o filtro mostra "Todas as locadoras"', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina('/back-office/plataforma/alugueis/reservas?locadora=3000000000');

    await screen.findByRole('link', { name: 'AV-00007' });
    const pedidos = chamadasDe('GET', CAMINHO_RESERVAS);
    expect(pedidos.length).toBeGreaterThan(0);
    for (const pedido of pedidos) {
      expect(pedido.parametros).not.toHaveProperty('idLocadora');
    }
    const filtro = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_LOCADORA });
    expect((filtro as HTMLSelectElement).value).toBe('');
  });

  it('locadora fora da lista aparece como "Locadora nº 999", selecionada, e some ao escolher "Todas as locadoras"', async () => {
    const opcoes: OpcaoLocadoraCompras[] = [
      { idLocadora: 1, nomeFantasia: 'Atlas Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
    ];
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: opcoes, truncado: false, limite: 200 }));
    const tela = renderizarPagina('/back-office/plataforma/alugueis/reservas?locadora=999');
    const user = userEvent.setup();

    const filtro = (await screen.findByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_LOCADORA })) as HTMLSelectElement;
    await waitFor(() => expect(within(filtro).getByRole('option', { name: 'Atlas Locadora' })).toBeTruthy());
    expect(filtro.value).toBe('999');
    expect(filtro.options[filtro.selectedIndex]?.textContent).toBe('Locadora nº 999');

    await user.selectOptions(filtro, '');
    await waitFor(() => expect(tela.buscaUrl()).not.toContain('locadora=999'));
    expect(filtro.value).toBe('');
    expect(within(filtro).queryByRole('option', { name: 'Locadora nº 999' })).toBeNull();
  });
});

describe('ReservasPlataformaPagina em clique: foco depois de trocar de página', () => {
  it('voltar à página 1 (do cache, sem pedido novo) leva o foco ao título na hora; depois, o filtro de situação devolve o foco ao select', async () => {
    definirRota('GET', CAMINHO_RESERVAS, (chamada) => paginaNumero(paginaDoPedido(chamada.parametros)));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    await screen.findByRole('link', { name: 'AV-00007' });
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_RESERVAS).some((chamada) => paginaDoPedido(chamada.parametros) === 2)).toBe(true),
    );
    await esperarRespostas();
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));

    const pedidosPagina1 = chamadasDe('GET', CAMINHO_RESERVAS).filter((chamada) => paginaDoPedido(chamada.parametros) === 1);
    await user.click(screen.getByRole('button', { name: 'Página anterior' }));
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
    expect(chamadasDe('GET', CAMINHO_RESERVAS).filter((chamada) => paginaDoPedido(chamada.parametros) === 1)).toHaveLength(
      pedidosPagina1.length,
    );

    const situacao = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_SITUACAO });
    await user.selectOptions(situacao, 'CONFIRMADA');
    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_RESERVAS).some((chamada) => situacaoDoPedido(chamada.parametros) === 'CONFIRMADA')).toBe(
        true,
      ),
    );
    await esperarRespostas();
    expect(document.activeElement).toBe(situacao);
  });

  it('a busca da página 2 falha; ao trocar o filtro de situação, a lista nova chega e o foco continua no select', async () => {
    const falhaNaPagina2: RespostaRota = falhaCom(0, 'Sem conexão.');
    definirRota('GET', CAMINHO_RESERVAS, (chamada) =>
      paginaDoPedido(chamada.parametros) === 2 ? falhaNaPagina2(chamada) : paginaNumero(paginaDoPedido(chamada.parametros)),
    );
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina();
    const user = userEvent.setup();

    await screen.findByRole('link', { name: 'AV-00007' });
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_RESERVAS)).toBeTruthy();

    const situacao = screen.getByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_SITUACAO });
    await user.selectOptions(situacao, 'CONFIRMADA');
    await screen.findByRole('link', { name: 'AV-00007' });
    await esperarRespostas();
    expect(document.activeElement).toBe(situacao);
  });
});
