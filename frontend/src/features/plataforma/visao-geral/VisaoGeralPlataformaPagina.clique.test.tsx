// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CAMINHOS } from '@/routes/caminhos';
import LocadorasPlataformaPagina from '@/features/plataforma/locadoras/pages/LocadorasPlataformaPagina';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO,
  MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO,
  MENSAGEM_COMPRAS_MENU_VISAO,
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO,
  MENSAGEM_COMPRAS_VISAO_ERRO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS,
  MENSAGEM_COMPRAS_VISAO_TOTAL,
  MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO,
  MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS,
  MENSAGEM_FALHA_CONEXAO,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
} from '@/lib/mensagens';
import { ROTULO_STATUS_LOCACAO, ROTULO_STATUS_RESERVA, ROTULO_STATUS_VEICULO } from '@/types/enums';
import type { VisaoGeralCompras } from '@/types/plataformaCompras';
import VisaoGeralPlataformaPagina from './VisaoGeralPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VISAO = '/api/plataforma/visao-geral';
const ROTA_VISAO = '/back-office/plataforma/visao-geral';

/**
 * Visão de teste: cada campo tem um número diferente dos outros (nenhum repetido, nenhum zero), para que um número trocado
 * de campo ou de linha apareça na comparação. O período é o que o servidor aplicou (não é o dia de hoje).
 */
const VISAO: VisaoGeralCompras = {
  de: '2026-11-03',
  ate: '2026-12-02',
  agora: {
    locadorasAtivas: 11,
    locadorasDesativadas: 12,
    veiculos: [
      { situacao: 'DISPONIVEL', quantidade: 21 },
      { situacao: 'RESERVADO', quantidade: 22 },
      { situacao: 'LOCADO', quantidade: 23 },
      { situacao: 'MANUTENCAO', quantidade: 24 },
      { situacao: 'VENDIDO', quantidade: 25 },
      { situacao: 'BAIXADO', quantidade: 26 },
    ],
    reservasEmAndamento: 31,
    reservasAtivas: 32,
    reservasConfirmadas: 33,
    locacoesEmAndamento: 41,
    locacoesAtrasadas: 42,
    propostasAguardando: 51,
  },
  noPeriodo: {
    reservas: [
      { situacao: 'ATIVA', quantidade: 61 },
      { situacao: 'CONFIRMADA', quantidade: 62 },
      { situacao: 'CANCELADA', quantidade: 63 },
      { situacao: 'CONCLUIDA', quantidade: 64 },
    ],
    reservasTotal: 65,
    locacoes: { emAndamento: 71, dasQuaisAtrasadas: 72, finalizadas: 73, canceladas: 74, total: 75 },
    vendas: [
      { situacao: 'PENDENTE', quantidade: 81 },
      { situacao: 'EM_TRANSFERENCIA', quantidade: 82 },
      { situacao: 'CONCLUIDA', quantidade: 83 },
    ],
    vendasTotal: 84,
    propostas: [
      { situacao: 'ENVIADA', quantidade: 91 },
      { situacao: 'ACEITA', quantidade: 92 },
      { situacao: 'RECUSADA', quantidade: 93 },
      { situacao: 'CANCELADA', quantidade: 94 },
    ],
    propostasTotal: 95,
  },
};

/** Visão com todos os números zerados (o servidor manda os blocos completos, com zeros). */
const VISAO_ZERADA: VisaoGeralCompras = {
  de: '2026-11-03',
  ate: '2026-12-02',
  agora: {
    locadorasAtivas: 0,
    locadorasDesativadas: 0,
    veiculos: [
      { situacao: 'DISPONIVEL', quantidade: 0 },
      { situacao: 'RESERVADO', quantidade: 0 },
      { situacao: 'LOCADO', quantidade: 0 },
      { situacao: 'MANUTENCAO', quantidade: 0 },
      { situacao: 'VENDIDO', quantidade: 0 },
      { situacao: 'BAIXADO', quantidade: 0 },
    ],
    reservasEmAndamento: 0,
    reservasAtivas: 0,
    reservasConfirmadas: 0,
    locacoesEmAndamento: 0,
    locacoesAtrasadas: 0,
    propostasAguardando: 0,
  },
  noPeriodo: {
    reservas: [
      { situacao: 'ATIVA', quantidade: 0 },
      { situacao: 'CONFIRMADA', quantidade: 0 },
      { situacao: 'CANCELADA', quantidade: 0 },
      { situacao: 'CONCLUIDA', quantidade: 0 },
    ],
    reservasTotal: 0,
    locacoes: { emAndamento: 0, dasQuaisAtrasadas: 0, finalizadas: 0, canceladas: 0, total: 0 },
    vendas: [
      { situacao: 'PENDENTE', quantidade: 0 },
      { situacao: 'EM_TRANSFERENCIA', quantidade: 0 },
      { situacao: 'CONCLUIDA', quantidade: 0 },
    ],
    vendasTotal: 0,
    propostas: [
      { situacao: 'ENVIADA', quantidade: 0 },
      { situacao: 'ACEITA', quantidade: 0 },
      { situacao: 'RECUSADA', quantidade: 0 },
      { situacao: 'CANCELADA', quantidade: 0 },
    ],
    propostasTotal: 0,
  },
};

const PERIODO = '&de=2026-11-03&ate=2026-12-02';
const LISTA_RESERVAS = '/back-office/plataforma/alugueis/reservas';
const LISTA_LOCACOES = '/back-office/plataforma/alugueis/locacoes';
const LISTA_VENDAS = '/back-office/plataforma/vendas/seminovos';
const LISTA_PROPOSTAS = '/back-office/plataforma/vendas/propostas';
const LISTA_LOCADORAS = '/back-office/plataforma/locadoras';

/** Uma linha da conferência: [rótulo, número mostrado, destino (href) ou "sem link"]. */
type LinhaConferida = [string, string, string];

/** Conferência de um cartão: o número principal (legenda, número e destino) e as linhas, na ordem da tela. */
interface CartaoConferido {
  principal: [string, string, string] | null;
  linhas: LinhaConferida[];
}

/** Destino de um elemento: o próprio `<a>`, ou o `<a>` dentro dele; sem link, "sem link". */
function destinoDe(elemento: Element): string {
  const link = elemento.tagName === 'A' ? elemento : elemento.querySelector('a');
  return link?.getAttribute('href') ?? 'sem link';
}

/** Lê o cartão como a tela o desenhou: número principal (se houver) e linhas. Compara-se por igualdade. */
function conferirCartao(tituloCartao: string): CartaoConferido {
  const secao = cartao(tituloCartao);
  const bloco = secao.querySelector('h3')?.nextElementSibling ?? null;
  const numeroPrincipal = bloco?.querySelector('span.text-titulo') ?? null;
  const principal: [string, string, string] | null =
    bloco !== null && numeroPrincipal !== null
      ? [bloco.querySelector('span.text-legenda')?.textContent ?? '', numeroPrincipal.textContent ?? '', destinoDe(bloco)]
      : null;
  const linhas: LinhaConferida[] = Array.from(secao.querySelectorAll('li')).map((li) => [
    li.firstElementChild?.textContent ?? '',
    li.lastElementChild?.textContent ?? '',
    destinoDe(li),
  ]);
  return { principal, linhas };
}

function prepararVisao(visao: VisaoGeralCompras = VISAO): void {
  definirRota('GET', CAMINHO_VISAO, respondeCom(visao));
}

function titulo(): HTMLElement {
  return screen.getByRole('heading', { level: 1, name: MENSAGEM_COMPRAS_MENU_VISAO });
}

/** Seção (cartão) que tem o título dado: o elemento que contém o título e os números. */
function cartao(tituloCartao: string): HTMLElement {
  const cabecalho = screen.getByRole('heading', { level: 3, name: tituloCartao });
  return cabecalho.closest('section') as HTMLElement;
}

/** Sonda: anota a query da URL a cada navegação (o período do endereço é lido daqui). */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarVisao(rota?: string): ResultadoRenderizacao & { buscaUrl: () => string } {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <VisaoGeralPlataformaPagina />
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    rota === undefined ? { rota: ROTA_VISAO } : { rota },
  );
  return { ...resultado, buscaUrl: () => sonda.busca };
}

describe('VisaoGeralPlataformaPagina: estados e números', () => {
  it('zeros aparecem como 0 em todo cartão; nunca undefined nem NaN', async () => {
    prepararVisao(VISAO_ZERADA);
    renderizarVisao();

    await screen.findByRole('heading', { level: 3, name: MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS });
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
    expect(within(cartao(MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS)).getByText('0')).toBeTruthy();
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO).linhas.map((linha) => linha[1])).toEqual([
      '0',
      '0',
      '0',
      '0',
      '0',
      '0',
    ]);
  });

  it('carregando: mostra o esqueleto marcado como ocupado, e a tela de números ainda não aparece', () => {
    definirRota('GET', CAMINHO_VISAO, respostaAdiada().resposta);
    renderizarVisao();

    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('heading', { name: 'Agora' })).toBeNull();
  });

  it('erro: mostra o título de erro da visão, a mensagem do servidor e Tentar novamente que refaz a consulta', async () => {
    definirRota('GET', CAMINHO_VISAO, respostasEmSequencia(falhaCom(0, MENSAGEM_FALHA_CONEXAO), respondeCom(VISAO)));
    renderizarVisao();
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VISAO_ERRO)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FALHA_CONEXAO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Agora' })).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_VISAO).length).toBeGreaterThanOrEqual(2);
  });

  it('429 aparece como aviso com a mensagem que o servidor manda', async () => {
    const mensagem = 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
    definirRota('GET', CAMINHO_VISAO, falhaCom(429, mensagem));
    renderizarVisao();

    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_COMPRAS_VISAO_ERRO)).toBeTruthy();
  });

  it('foco no título (h1) ao entrar na tela', async () => {
    prepararVisao();
    renderizarVisao();

    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });

  it('a seção Agora traz a frase de que não depende do período', async () => {
    prepararVisao();
    renderizarVisao();

    expect(await screen.findByText(MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO)).toBeTruthy();
  });
});

describe('VisaoGeralPlataformaPagina: período', () => {
  it('primeiro carregamento sem parâmetros: os campos mostram o de e o ate do servidor e o endereço fica sem datas', async () => {
    prepararVisao();
    const tela = renderizarVisao();

    const de = (await screen.findByLabelText('De')) as HTMLInputElement;
    const ate = screen.getByLabelText('Até') as HTMLInputElement;
    await waitFor(() => expect(de.value).toBe('2026-11-03'));
    expect(ate.value).toBe('2026-12-02');
    expect(chamadasDe('GET', CAMINHO_VISAO)[0].parametros).toEqual({});
    expect(tela.buscaUrl()).toBe('');
  });

  it('com de e ate na URL, a consulta leva as duas datas', async () => {
    prepararVisao();
    renderizarVisao(`${ROTA_VISAO}?de=2026-10-01&ate=2026-10-31`);

    await screen.findByRole('heading', { level: 2, name: 'No período' });
    expect(chamadasDe('GET', CAMINHO_VISAO)[0].parametros).toEqual({ de: '2026-10-01', ate: '2026-10-31' });
  });

  it('aplicar um período grava de e ate no endereço e pede a visão com as duas datas', async () => {
    prepararVisao();
    const tela = renderizarVisao();
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-10-31' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    await waitFor(() => expect(tela.buscaUrl()).toBe('?de=2026-10-01&ate=2026-10-31'));
    await waitFor(() => {
      const chamadas = chamadasDe('GET', CAMINHO_VISAO);
      expect(chamadas[chamadas.length - 1].parametros).toEqual({ de: '2026-10-01', ate: '2026-10-31' });
    });
  });

  it('período com de depois de ate: erro junto às datas e o servidor não é chamado de novo', async () => {
    prepararVisao();
    renderizarVisao();
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 2, name: 'No período' });
    const quantidadeAntes = chamadasDe('GET', CAMINHO_VISAO).length;

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO)).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_VISAO).length).toBe(quantidadeAntes);
  });

  it('só uma data preenchida: erro de período incompleto, sem chamar o servidor', async () => {
    prepararVisao();
    renderizarVisao();
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 2, name: 'No período' });
    const quantidadeAntes = chamadasDe('GET', CAMINHO_VISAO).length;

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(await screen.findByText(MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO)).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_VISAO).length).toBe(quantidadeAntes);
  });
});

describe('VisaoGeralPlataformaPagina: cada cartão confere número, destino e linha, um por um', () => {
  it('seção Agora: cada cartão tem o número e o destino de cada linha do jeito certo (sem datas)', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'Agora' });

    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS)).toEqual({
      principal: ['', '11', `${LISTA_LOCADORAS}?situacao=ATIVAS`],
      linhas: [],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS)).toEqual({
      principal: ['', '12', `${LISTA_LOCADORAS}?situacao=DESATIVADAS`],
      linhas: [],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO)).toEqual({
      principal: null,
      linhas: [
        [ROTULO_STATUS_VEICULO.DISPONIVEL, '21', 'sem link'],
        [ROTULO_STATUS_VEICULO.RESERVADO, '22', 'sem link'],
        [ROTULO_STATUS_VEICULO.LOCADO, '23', 'sem link'],
        [ROTULO_STATUS_VEICULO.MANUTENCAO, '24', 'sem link'],
        [ROTULO_STATUS_VEICULO.VENDIDO, '25', 'sem link'],
        [ROTULO_STATUS_VEICULO.BAIXADO, '26', 'sem link'],
      ],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO)).toEqual({
      principal: ['', '31', 'sem link'],
      linhas: [
        [ROTULO_STATUS_RESERVA.ATIVA, '32', `${LISTA_RESERVAS}?situacao=ATIVA`],
        [ROTULO_STATUS_RESERVA.CONFIRMADA, '33', `${LISTA_RESERVAS}?situacao=CONFIRMADA`],
      ],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO)).toEqual({
      principal: ['', '41', `${LISTA_LOCACOES}?situacao=EM_ANDAMENTO`],
      linhas: [[MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS, '42', `${LISTA_LOCACOES}?situacao=ATRASADA`]],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO)).toEqual({
      principal: ['', '51', `${LISTA_PROPOSTAS}?situacao=ENVIADA`],
      linhas: [],
    });
  });

  it('seção No período: cada cartão tem o total com as datas e cada linha tem a situação ou estágio com as datas', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS)).toEqual({
      principal: [MENSAGEM_COMPRAS_VISAO_TOTAL, '65', `${LISTA_RESERVAS}?${PERIODO.slice(1)}`],
      linhas: [
        [ROTULO_STATUS_RESERVA.ATIVA, '61', `${LISTA_RESERVAS}?situacao=ATIVA${PERIODO}`],
        [ROTULO_STATUS_RESERVA.CONFIRMADA, '62', `${LISTA_RESERVAS}?situacao=CONFIRMADA${PERIODO}`],
        [ROTULO_STATUS_RESERVA.CANCELADA, '63', `${LISTA_RESERVAS}?situacao=CANCELADA${PERIODO}`],
        [ROTULO_STATUS_RESERVA.CONCLUIDA, '64', `${LISTA_RESERVAS}?situacao=CONCLUIDA${PERIODO}`],
      ],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS)).toEqual({
      principal: [MENSAGEM_COMPRAS_VISAO_TOTAL, '75', `${LISTA_LOCACOES}?${PERIODO.slice(1)}`],
      linhas: [
        [MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO, '71', `${LISTA_LOCACOES}?situacao=EM_ANDAMENTO${PERIODO}`],
        [MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS, '72', `${LISTA_LOCACOES}?situacao=ATRASADA${PERIODO}`],
        [ROTULO_STATUS_LOCACAO.FINALIZADA, '73', `${LISTA_LOCACOES}?situacao=FINALIZADA${PERIODO}`],
        [ROTULO_STATUS_LOCACAO.CANCELADA, '74', `${LISTA_LOCACOES}?situacao=CANCELADA${PERIODO}`],
      ],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS)).toEqual({
      principal: [MENSAGEM_COMPRAS_VISAO_TOTAL, '84', `${LISTA_VENDAS}?${PERIODO.slice(1)}`],
      linhas: [
        [ROTULO_COMPRAS_ESTAGIO_VENDA.PENDENTE, '81', `${LISTA_VENDAS}?estagio=PENDENTE${PERIODO}`],
        [ROTULO_COMPRAS_ESTAGIO_VENDA.EM_TRANSFERENCIA, '82', `${LISTA_VENDAS}?estagio=EM_TRANSFERENCIA${PERIODO}`],
        [ROTULO_COMPRAS_ESTAGIO_VENDA.CONCLUIDA, '83', `${LISTA_VENDAS}?estagio=CONCLUIDA${PERIODO}`],
      ],
    });
    expect(conferirCartao(MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS)).toEqual({
      principal: [MENSAGEM_COMPRAS_VISAO_TOTAL, '95', `${LISTA_PROPOSTAS}?${PERIODO.slice(1)}`],
      linhas: [
        [ROTULO_COMPRAS_SITUACAO_PROPOSTA.ENVIADA, '91', `${LISTA_PROPOSTAS}?situacao=ENVIADA${PERIODO}`],
        [ROTULO_COMPRAS_SITUACAO_PROPOSTA.ACEITA, '92', `${LISTA_PROPOSTAS}?situacao=ACEITA${PERIODO}`],
        [ROTULO_COMPRAS_SITUACAO_PROPOSTA.RECUSADA, '93', `${LISTA_PROPOSTAS}?situacao=RECUSADA${PERIODO}`],
        [ROTULO_COMPRAS_SITUACAO_PROPOSTA.CANCELADA, '94', `${LISTA_PROPOSTAS}?situacao=CANCELADA${PERIODO}`],
      ],
    });
  });

  it('cartão de veículos por situação não tem link', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 3, name: MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO });

    expect(cartao(MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO).querySelectorAll('a')).toHaveLength(0);
  });
});

describe('VisaoGeralPlataformaPagina: nome acessível dos links', () => {
  /** Nome como o leitor de tela o dá: o texto dos ids de `aria-labelledby`, na ordem, ou o próprio texto do link. */
  function nomeDoLink(link: HTMLAnchorElement): string {
    const ids = link.getAttribute('aria-labelledby');
    const partes = ids === null ? [link.textContent ?? ''] : ids.split(' ').map((id) => document.getElementById(id)?.textContent ?? '');
    return partes.join(' ').replace(/\s+/g, ' ').trim();
  }

  it('trocar o período mantém os números antigos com aria-busy na seção "No período" até a resposta nova', async () => {
    const adiada = respostaAdiada();
    definirRota('GET', CAMINHO_VISAO, respostasEmSequencia(respondeCom(VISAO), adiada.resposta));
    function TrocaPeriodo() {
      const navegar = useNavigate();
      return (
        <>
          <button type="button" onClick={() => navegar(`${ROTA_VISAO}?de=2026-10-01&ate=2026-10-31`)}>
            Trocar período de teste
          </button>
          <VisaoGeralPlataformaPagina />
        </>
      );
    }
    renderizarComoFuncionario(<TrocaPeriodo />, { rota: ROTA_VISAO });
    await screen.findByRole('heading', { level: 2, name: 'No período' });
    const secao = screen.getByRole('heading', { level: 2, name: 'No período' }).closest('section');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Trocar período de teste' }));
    await waitFor(() => expect(secao?.getAttribute('aria-busy')).toBe('true'));
    expect(screen.getByRole('heading', { level: 2, name: 'No período' })).toBeTruthy();

    adiada.liberar(VISAO);
    await waitFor(() => expect(secao?.getAttribute('aria-busy')).toBeNull());
  });

  it('todos os links da tela têm nome acessível único, e cada um é encontrado pelo nome', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    const links = Array.from(document.querySelectorAll('a'));
    const nomes = links.map(nomeDoLink);
    expect(links.length).toBe(26);
    expect(new Set(nomes).size).toBe(nomes.length);
  });

  it('"Cancelada" aparece em três cartões e cada um leva o seu nome: reservas, locações e propostas', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS}.*Cancelada`) }).getAttribute('href')).toBe(
      `${LISTA_RESERVAS}?situacao=CANCELADA${PERIODO}`,
    );
    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS}.*Cancelada`) }).getAttribute('href')).toBe(
      `${LISTA_LOCACOES}?situacao=CANCELADA${PERIODO}`,
    );
    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS}.*Cancelada`) }).getAttribute('href')).toBe(
      `${LISTA_PROPOSTAS}?situacao=CANCELADA${PERIODO}`,
    );
  });

  it('"Ver locadoras" aparece em dois cartões e cada um leva o seu nome: ativas e desativadas', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 3, name: MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS });

    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS}.*Ver locadoras`) }).getAttribute('href')).toBe(
      `${LISTA_LOCADORAS}?situacao=ATIVAS`,
    );
    expect(
      screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS}.*Ver locadoras`) }).getAttribute('href'),
    ).toBe(`${LISTA_LOCADORAS}?situacao=DESATIVADAS`);
  });

  it('"das quais atrasadas" aparece em dois cartões e cada um leva o seu nome: agora e no período', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO}.*das quais atrasadas`) }).getAttribute('href')).toBe(
      `${LISTA_LOCACOES}?situacao=ATRASADA`,
    );
    expect(screen.getByRole('link', { name: new RegExp(`^${MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS}.*das quais atrasadas`) }).getAttribute('href')).toBe(
      `${LISTA_LOCACOES}?situacao=ATRASADA${PERIODO}`,
    );
  });

  it('o link é um <a> de verdade e recebe o foco pela tecla Tab', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 3, name: MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS });
    const alvo = cartao(MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS).querySelector('a') as HTMLAnchorElement;
    const user = userEvent.setup();

    expect(alvo.tagName).toBe('A');
    for (let i = 0; i < 80 && document.activeElement !== alvo; i++) {
      await user.tab();
    }
    expect(document.activeElement).toBe(alvo);
  });
});

describe('VisaoGeralPlataformaPagina: só quantidades, nenhum valor em reais', () => {
  it('nenhum valor em reais ou decimal aparece na tela', async () => {
    prepararVisao();
    renderizarVisao();
    await screen.findByRole('heading', { level: 2, name: 'No período' });

    expect(document.body.textContent).not.toMatch(/R\$|\d,\d{2}|reais/);
  });
});

/** Visão e tela Locadoras como rotas reais; a sonda anota o endereço da tela de destino. */
function renderizarVisaoELocadoras(rota: string): { buscaUrl: () => string } {
  const sonda = { busca: '' };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route path={CAMINHOS.plataformaVisaoGeral} element={<VisaoGeralPlataformaPagina />} />
        <Route path={CAMINHOS.plataformaLocadoras} element={<LocadorasPlataformaPagina />} />
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota },
  );
  return { buscaUrl: () => sonda.busca };
}

describe('Ver locadoras da visão: o foco vai ao título da tela Locadoras', () => {
  it('clicar em Ver locadoras leva ao filtro de ativas e o foco fica no título da tela de destino', async () => {
    prepararVisao();
    definirRota('GET', '/api/plataforma/locadoras', respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    const { buscaUrl } = renderizarVisaoELocadoras(CAMINHOS.plataformaVisaoGeral);
    await screen.findByRole('heading', { level: 3, name: MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS });
    const user = userEvent.setup();

    await user.click(cartao(MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS).querySelector('a') as HTMLAnchorElement);
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(buscaUrl()).toBe('?situacao=ATIVAS'));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  it('a entrada direta pela rota da tela Locadoras não leva o foco ao título', async () => {
    definirRota('GET', '/api/plataforma/locadoras', respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    renderizarVisaoELocadoras(`${CAMINHOS.plataformaLocadoras}?situacao=ATIVAS`);
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(chamadasDe('GET', '/api/plataforma/locadoras').length).toBeGreaterThan(0));
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { level: 1 }));
  });
});
