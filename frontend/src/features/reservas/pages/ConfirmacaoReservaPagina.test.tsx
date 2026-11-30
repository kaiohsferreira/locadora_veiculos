import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BotaoProps, EstadoErroProps } from '@/components/ui';
import { RESERVA_ATIVA } from '@/features/area-cliente/reservas/fixturasReservas';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import type { DetalheReservaCliente } from '@/types/reservas';
import { useReserva } from '../hooks/useReserva';
import ConfirmacaoReservaPagina from './ConfirmacaoReservaPagina';

const { observarBotao, observarErro } = vi.hoisted(() => ({
  observarBotao: vi.fn<(props: BotaoProps) => void>(),
  observarErro: vi.fn<(props: EstadoErroProps) => void>(),
}));

vi.mock('@/components/ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/ui')>();
  return {
    ...original,
    useAviso: () => ({ erro: vi.fn() }),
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
vi.mock('../hooks/useReserva', () => ({ useReserva: vi.fn() }));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({ useAutenticacao: vi.fn() }));

const RESERVA: DetalheReservaCliente = { ...RESERVA_ATIVA, diarias: 4 };

function simularConsulta(parcial: Partial<ReturnType<typeof useReserva>>) {
  vi.mocked(useReserva).mockReturnValue({
    isSuccess: true,
    isFetchedAfterMount: true,
    data: RESERVA,
    ...parcial,
  } as ReturnType<typeof useReserva>);
}

function renderizar(id = '42') {
  return renderToStaticMarkup(
    <StaticRouter location={'/reservas/' + id + '/confirmacao'}>
      <Routes>
        <Route path={CAMINHOS.confirmacaoReserva} element={<ConfirmacaoReservaPagina />} />
      </Routes>
    </StaticRouter>,
  );
}

function simularSessao(autenticado: boolean) {
  vi.mocked(useAutenticacao).mockReturnValue({ autenticado } as ReturnType<typeof useAutenticacao>);
}

beforeEach(() => {
  vi.clearAllMocks();
  simularSessao(true);
});

describe('ConfirmacaoReservaPagina', () => {
  it('consulta a URL direta e apresenta os dados oficiais da mesma reserva na tela e no voucher', () => {
    simularConsulta({});
    const html = renderizar();
    expect(useReserva).toHaveBeenCalledExactlyOnceWith(42);
    expect(html).toContain('Reserva criada com sucesso');
    expect(html).toContain('Ativa');
    expect(html).toContain('Voucher de reserva');
    expect(html).toContain('<code');
    expect(html).toContain(RESERVA.codigo);
    expect(html).toContain('Copiar código');
    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('Avenida Central, 100 - Centro');
    expect(html).toContain('<time dateTime="2026-11-14">14/11/2026</time>');
    expect(html).toContain('<time dateTime="2026-11-18">18/11/2026</time>');
    expect(html).toContain('4 diárias');
    expect(html).toContain('R$ 1.146,16');
    expect(html).toContain('href="/minhas-reservas"');
    expect(html).toContain('Imprimir ou salvar em PDF');
  });

  it('envia o voucher de uma reserva confirmada ao diálogo de impressão', () => {
    simularConsulta({ data: { ...RESERVA, status: 'CONFIRMADA' } });
    const imprimir = vi.fn();
    vi.stubGlobal('window', { print: imprimir });
    try {
      expect(renderizar()).toContain('Reserva confirmada');
      const acao = observarBotao.mock.lastCall?.[0].onClick;
      acao?.({} as Parameters<NonNullable<BotaoProps['onClick']>>[0]);
      expect(imprimir).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['CANCELADA', 'Reserva cancelada'],
    ['CONCLUIDA', 'Reserva concluída'],
  ] as const)('mostra a situação %s sem oferecer voucher e lida com estimativa ausente', (status, titulo) => {
    simularConsulta({ data: { ...RESERVA, status, valorEstimado: null, valorEstimadoStr: '' } });
    const html = renderizar();
    expect(html).toContain(titulo);
    expect(html).toContain('Estimativa indisponível');
    expect(html).not.toContain('Imprimir ou salvar em PDF');
    expect(html).not.toContain('Voucher de reserva');
  });

  it('rejeita id inválido sem consultar a API', () => {
    expect(renderizar('2147483648')).toContain('Reserva não encontrada');
    expect(useReserva).not.toHaveBeenCalled();
  });

  it('informa a falta de sessão se o modo de desenvolvimento permitir abrir a rota sem login', () => {
    simularSessao(false);
    expect(renderizar()).toContain('Entre com uma conta de cliente');
    expect(useReserva).not.toHaveBeenCalled();
  });

  it('oculta código e voucher quando o GET responde 404, mesmo com dados de uma consulta anterior', () => {
    simularConsulta({
      isSuccess: false,
      isError: true,
      error: new ErroApi({ status: 404, mensagem: 'Reserva não encontrada.' }),
    });
    const html = renderizar();
    expect(html).toContain('Reserva não encontrada');
    expect(html).not.toContain(RESERVA.codigo);
    expect(html).not.toContain('Imprimir ou salvar em PDF');
  });

  it('não exibe dados de cache antes da consulta desta visita', () => {
    simularConsulta({ isFetchedAfterMount: false, fetchStatus: 'fetching' });
    const html = renderizar();
    expect(html).toContain('Carregando confirmação da reserva');
    expect(html).not.toContain(RESERVA.codigo);
  });

  it('oferece uma nova tentativa da consulta depois de uma falha transitória', () => {
    const refetch = vi.fn();
    simularConsulta({ isSuccess: false, isError: true, error: new Error(), refetch, fetchStatus: 'idle' });
    const html = renderizar();
    expect(html).toContain('Não foi possível consultar a reserva.');
    expect(html).not.toContain(RESERVA.codigo);
    observarErro.mock.lastCall?.[0].aoTentarNovamente?.();
    expect(refetch).toHaveBeenCalledOnce();
  });
});
