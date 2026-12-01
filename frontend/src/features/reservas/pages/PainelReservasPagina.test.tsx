import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BotaoProps, EstadoErroProps } from '@/components/ui';
import { useRetiradasDeHoje } from '@/features/locacoes/hooks/useRetiradasDeHoje';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

const { observarBotao, observarErro } = vi.hoisted(() => ({
  observarBotao: vi.fn<(props: BotaoProps) => void>(),
  observarErro: vi.fn<(props: EstadoErroProps) => void>(),
}));

vi.mock('@/components/ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/ui')>();
  return {
    ...original,
    Botao: (props: BotaoProps) => {
      observarBotao(props);
      return <original.Botao {...props} />;
    },
    EstadoErro: (props: EstadoErroProps) => {
      observarErro(props);
      return <original.EstadoErro {...props} />;
    },
  };
});
vi.mock('@/features/locacoes/hooks/useRetiradasDeHoje', () => ({ useRetiradasDeHoje: vi.fn() }));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({ useAutenticacao: vi.fn() }));

const RESERVA: ItemPainelOperacional = {
  origem: 'RESERVA', idReserva: 44, idLocacao: null, codigoReserva: 'AV-00044', dataHora: '30/11/2026 09:30',
  status: 'ATIVA', idCliente: 12, nomeCliente: 'Ana Souza', idVeiculo: 5, placa: 'ABC1D23', marca: 'Fiat', modelo: 'Pulse',
};
const LOCACAO: ItemPainelOperacional = {
  ...RESERVA, origem: 'LOCACAO', idReserva: null, idLocacao: 61, codigoReserva: null, dataHora: '30/11/2026 17:30',
  status: 'ATRASADA', nomeCliente: 'Bia Lima', placa: 'DEF2G34', marca: 'Renault', modelo: 'Kwid',
};
const PAINEL: RespostaPainelOperacionalHoje = {
  data: '2026-11-30', dataStr: '30/11/2026', retiradas: [RESERVA], devolucoes: [LOCACAO],
};

function simularConsulta(parcial: Partial<ReturnType<typeof useRetiradasDeHoje>>) {
  vi.mocked(useRetiradasDeHoje).mockReturnValue({
    isFetchedAfterMount: true,
    data: PAINEL,
    ...parcial,
  } as ReturnType<typeof useRetiradasDeHoje>);
}

function renderizar() {
  return renderToStaticMarkup(<PainelReservasPagina />);
}

function lerColuna(html: string, tipo: 'retiradas' | 'devolucoes'): string {
  const inicio = html.indexOf(`<section aria-labelledby="painel-operacional-${tipo}"`);
  expect(inicio).toBeGreaterThanOrEqual(0);
  return html.slice(inicio, html.indexOf('</section>', inicio));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAutenticacao).mockReturnValue({
    usuario: { nome: 'Marina', perfil: 'funcionario' },
    autenticado: true,
  } as ReturnType<typeof useAutenticacao>);
});

describe('PainelReservasPagina', () => {
  it('mostra a data do servidor e mantém a reserva criada para hoje apenas em retiradas', () => {
    simularConsulta({});
    const html = renderizar();
    const retiradas = lerColuna(html, 'retiradas');
    const devolucoes = lerColuna(html, 'devolucoes');
    expect(useRetiradasDeHoje).toHaveBeenCalledOnce();
    expect(html).toMatch(/<time[^>]*dateTime="2026-11-30"[^>]*>30\/11\/2026<\/time>/);
    expect(retiradas).toContain('Retiradas de hoje');
    expect(retiradas).toContain('Total de retiradas: </span>1');
    expect(retiradas).toContain(RESERVA.codigoReserva);
    expect(retiradas).toContain('09:30');
    expect(retiradas).toContain(RESERVA.nomeCliente);
    expect(retiradas).toContain('Fiat Pulse');
    expect(retiradas).toContain(RESERVA.placa);
    expect(retiradas).toContain('Ativa');
    expect(devolucoes).not.toContain(RESERVA.codigoReserva);
    expect(devolucoes).toContain('Devoluções de hoje');
    expect(devolucoes).toContain('Total de devoluções: </span>1');
    expect(devolucoes).toContain('Locação nº 61');
    expect(devolucoes).toContain('17:30');
    expect(devolucoes).toContain('Atrasada');
  });

  it('preserva a ordem da API e admite reserva e locação em ambos os grupos', () => {
    simularConsulta({ data: { ...PAINEL, retiradas: [LOCACAO, RESERVA], devolucoes: [RESERVA, LOCACAO] } });
    const html = renderizar();
    const retiradas = lerColuna(html, 'retiradas');
    const devolucoes = lerColuna(html, 'devolucoes');
    expect(retiradas.indexOf('Locação nº 61')).toBeLessThan(retiradas.indexOf('AV-00044'));
    expect(devolucoes.indexOf('AV-00044')).toBeLessThan(devolucoes.indexOf('Locação nº 61'));
  });

  it('mostra o estado vazio de uma coluna preservando a lista da outra', () => {
    simularConsulta({ data: { ...PAINEL, retiradas: [] } });
    const html = renderizar();
    expect(lerColuna(html, 'retiradas')).toContain('Nenhuma retirada prevista para hoje.');
    expect(lerColuna(html, 'retiradas')).toContain('Total de retiradas: </span>0');
    expect(lerColuna(html, 'devolucoes')).toContain('Locação nº 61');
  });

  it('anuncia o carregamento inicial sem mostrar dados em cache', () => {
    simularConsulta({ isFetchedAfterMount: false, isFetching: true });
    const html = renderizar();
    expect(html).toContain('<output class="sr-only">');
    expect(html).toContain('Carregando as retiradas e devoluções do dia.');
    expect(html).not.toContain('AV-00044');
  });

  it('oferece nova tentativa na falha e omite os dados desatualizados', () => {
    const refetch = vi.fn();
    simularConsulta({ isError: true, error: new Error('diagnóstico técnico'), refetch });
    const html = renderizar();
    expect(html).toContain('role="alert"');
    expect(html).toContain('Não foi possível carregar o painel.');
    expect(html).not.toContain('diagnóstico técnico');
    expect(html).not.toContain('AV-00044');
    observarErro.mock.lastCall?.[0].aoTentarNovamente?.();
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('atualiza o painel sem navegar para outra rota', () => {
    const refetch = vi.fn();
    simularConsulta({ refetch });
    expect(renderizar()).toContain('Atualizar painel');
    observarBotao.mock.lastCall?.[0].onClick?.({} as Parameters<NonNullable<BotaoProps['onClick']>>[0]);
    expect(refetch).toHaveBeenCalledOnce();
  });

  it.each([null, { nome: 'Cliente', perfil: 'cliente' as const }])('exige sessão de funcionário (%j)', (usuario) => {
    vi.mocked(useAutenticacao).mockReturnValue({ usuario } as ReturnType<typeof useAutenticacao>);
    expect(renderizar()).toContain('Entre com uma conta de funcionário para consultar o painel.');
    expect(useRetiradasDeHoje).not.toHaveBeenCalled();
  });
});
