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

/** Renderiza a rota; `estado` simula o state da navegação vindo do checkout. */
function renderizar(id = '42', estado?: unknown) {
  return renderToStaticMarkup(
    <StaticRouter location={{ pathname: '/reservas/' + id + '/confirmacao', state: estado }}>
      <Routes>
        <Route path={CAMINHOS.confirmacaoReserva} element={<ConfirmacaoReservaPagina />} />
      </Routes>
    </StaticRouter>,
  );
}

function simularSessao(autenticado: boolean) {
  vi.mocked(useAutenticacao).mockReturnValue({
    autenticado,
    usuario: autenticado ? { nome: 'Cliente de teste', perfil: 'cliente' } : null,
  } as ReturnType<typeof useAutenticacao>);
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

  it('mostra o nome da sessão como condutor principal no voucher', () => {
    simularConsulta({});
    const html = renderizar();
    expect(html).toContain('Condutor principal');
    expect(html).toContain('Cliente de teste');
  });

  it('oferece Adicionar à agenda só para a reserva ativa', () => {
    simularConsulta({});
    expect(renderizar()).toContain('Adicionar à agenda');
    simularConsulta({ data: { ...RESERVA, status: 'CANCELADA' } });
    expect(renderizar()).not.toContain('Adicionar à agenda');
  });

  it('não oferece Adicionar à agenda quando o arquivo não pode ser montado (datas impossíveis)', () => {
    simularConsulta({ data: { ...RESERVA, dataDevolucao: '2026-02-31' } });
    const html = renderizar();
    expect(html).toContain('Voucher de reserva');
    expect(html).not.toContain('Adicionar à agenda');
  });

  it('usa "Retirada agendada" para a reserva ativa e rótulos neutros para a cancelada e a concluída', () => {
    simularConsulta({});
    expect(renderizar()).toContain('Retirada agendada');
    for (const status of ['CANCELADA', 'CONCLUIDA'] as const) {
      simularConsulta({ data: { ...RESERVA, status } });
      const html = renderizar();
      expect(html).not.toContain('Retirada agendada');
      expect(html).not.toContain('Devolução estimada');
      expect(html).toMatch(/<dt[^>]*>Retirada<\/dt>/);
      expect(html).toMatch(/<dt[^>]*>Devolução<\/dt>/);
    }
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

  it('marca o voucher para a impressão: só o papel fica visível e os blocos de tela saem', () => {
    simularConsulta({});
    const html = renderizar();
    expect(html).toContain('id="voucher-reserva"');
    expect(html).toContain('@media print');
    expect(html).toContain('#voucher-reserva, #voucher-reserva *');
    expect(html).toContain('print:absolute');
    expect(html).toContain('print:hidden');
    expect(html).toContain('print:block');
    expect(html).toContain('print:[&amp;_*]:!bg-transparent');
  });

  it('não grava o CSS de impressão do voucher quando a reserva não é mais ativa', () => {
    simularConsulta({ data: { ...RESERVA, status: 'CANCELADA' } });
    const html = renderizar();
    expect(html).not.toContain('@media print');
    expect(html).not.toContain('id="voucher-reserva"');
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

  it('mostra o código recebido do checkout junto da falha, com Tentar novamente e Minhas reservas', () => {
    simularConsulta({ isSuccess: false, isError: true, error: new Error(), refetch: vi.fn(), fetchStatus: 'idle' });
    const html = renderizar('42', { codigo: 'AV-00042' });
    expect(html).toContain('Não foi possível consultar a reserva.');
    expect(html).toContain('Código da reserva');
    expect(html).toContain('AV-00042');
    expect(html).toContain('Tentar novamente');
    expect(html).toContain('href="/minhas-reservas"');
  });

  it('não mostra código quando o estado da navegação não traz um código válido', () => {
    simularConsulta({ isSuccess: false, isError: true, error: new Error(), refetch: vi.fn(), fetchStatus: 'idle' });
    expect(renderizar('42', { codigo: '<b>x</b>' })).not.toContain('<b>x</b>');
    expect(renderizar('42')).not.toContain('Código da reserva');
  });

  it('mostra as etapas com a confirmação como etapa atual só na reserva ativa ou confirmada', () => {
    simularConsulta({});
    const html = renderizar();
    expect(html).toContain('aria-label="Etapas da reserva"');
    expect(html).toMatch(/aria-current="step"[^>]*>.*Confirmação da reserva/);
    expect(html).toContain('Voucher de reserva, AutoVia');
    simularConsulta({ data: { ...RESERVA, status: 'CANCELADA' } });
    expect(renderizar()).not.toContain('Etapas da reserva');
  });

  it('leva ao mapa só no roteiro da retirada, com o endereço da locadora', () => {
    simularConsulta({});
    const html = renderizar();
    expect(html.match(/Como chegar/g)).toHaveLength(1);
    expect(html).toContain('https://www.google.com/maps/search/?api=1&amp;query=');
    expect(html).toContain('target="_blank"');
  });

  it('mostra o código com o botão de copiar e o resumo com período, condutor e valor estimado', () => {
    simularConsulta({});
    const html = renderizar();
    expect(html).toContain('Código da reserva');
    expect(html).toContain('Período');
    expect(html).toContain('Condutor principal');
    expect(html).toContain('Valor estimado');
    expect(html).toContain('R$ 1.146,16');
  });
});
