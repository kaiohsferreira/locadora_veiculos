import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server.js';
import type { BotaoProps } from '@/components/ui';
import { ErroApi } from '@/types/api';
import type { ReservaCriada } from '@/types/reservas';
import type { VeiculoLocacao } from '@/types/veiculos';
import { useCriarReserva } from '../hooks/useCriarReserva';
import { useDetalheVeiculo } from '../hooks/useDetalheVeiculo';
import CheckoutReservaPagina from './CheckoutReservaPagina';

const { observarBotao, observarNavegacao } = vi.hoisted(() => ({
  observarBotao: vi.fn<(props: BotaoProps) => void>(),
  observarNavegacao: vi.fn(),
}));

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  Navigate: (props: unknown) => {
    observarNavegacao(props);
    return null;
  },
}));

vi.mock('@/components/ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/ui')>();
  return {
    ...original,
    Botao: (props: BotaoProps) => {
      observarBotao(props);
      return <original.Botao {...props} />;
    },
  };
});
vi.mock('@/api/client', () => ({ api: {} }));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({
  useAutenticacao: () => ({ usuario: { perfil: 'cliente', nome: 'Cliente de teste' } }),
}));
vi.mock('../hooks/useCriarReserva', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/useCriarReserva')>()),
  useCriarReserva: vi.fn(),
}));
vi.mock('../hooks/useDetalheVeiculo', () => ({ useDetalheVeiculo: vi.fn() }));

const DATAS = { dataRetirada: '2099-06-10', dataDevolucao: '2099-06-14' };
const PARAMETROS = new URLSearchParams({ cidade: 'São Paulo', uf: 'SP', ...DATAS }).toString();
const VEICULO: VeiculoLocacao = {
  idVeiculo: 7, idCategoria: 3, categoriaNome: 'SUVs', marca: 'Jeep', modelo: 'Renegade',
  anoFabricacao: 2024, anoModelo: 2025, cor: 'Prata',
  valorDiaria: 229, valorDiariaStr: 'R$ 229,00', locadoraNomeFantasia: 'Locadora Paulista',
  locadoraCidade: 'São Paulo', locadoraUf: 'SP', disponivelNoPeriodo: true,
  fotos: [{ url: 'https://fotos.example/capa', urlMiniatura: null, expiraEm: '2099-06-10T10:00:00Z' }],
  erroFotos: null,
};
const RESERVA: ReservaCriada = {
  idReserva: 42, codigo: 'AV-00042', idVeiculo: 7, ...DATAS,
  dataRetiradaStr: '10/06/2099', dataDevolucaoStr: '14/06/2099', diarias: 4, status: 'ATIVA',
  valorEstimado: 950, valorEstimadoStr: 'R$ 950,00',
};

function simularConsulta(parcial: Partial<ReturnType<typeof useDetalheVeiculo>> = {}) {
  vi.mocked(useDetalheVeiculo).mockReturnValue({
    data: VEICULO, fetchStatus: 'idle', isSuccess: true, isFetchedAfterMount: true, refetch: vi.fn(), ...parcial,
  } as ReturnType<typeof useDetalheVeiculo>);
}

function simularCriacao(parcial: Partial<ReturnType<typeof useCriarReserva>> = {}) {
  vi.mocked(useCriarReserva).mockReturnValue({
    mutateAsync: vi.fn(), reset: vi.fn(), isPending: false, isError: false, ...parcial,
  } as ReturnType<typeof useCriarReserva>);
}

function renderizar(parametros = PARAMETROS, id = '7') {
  return renderToStaticMarkup(
    <StaticRouter location={`/reservas/checkout/${id}?${parametros}`}>
      <Routes>
        <Route path="/reservas/checkout/:veiculoId" element={<CheckoutReservaPagina />} />
      </Routes>
    </StaticRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  simularConsulta();
  simularCriacao();
});

describe('CheckoutReservaPagina', () => {
  it('confere o período da URL e exibe veículo, locadora, datas, extrato e pagamento sem cobrança', () => {
    const html = renderizar();
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, DATAS);
    expect(html).toContain('Jeep Renegade');
    expect(html).toContain('Locadora Paulista');
    expect(html).toContain('São Paulo – SP');
    expect(html).toContain('https://fotos.example/capa');
    expect(html).toContain('<time dateTime="2099-06-10">10/06/2099</time>');
    expect(html).toContain('<time dateTime="2099-06-14">14/06/2099</time>');
    expect(html).toContain('4 diárias');
    expect(html).toMatch(/R\$\s916,00/);
    expect(html).toContain('A confirmação da reserva não gera cobrança.');
    expect(html).toContain(`href="/veiculos/7?${PARAMETROS.replaceAll('&', '&amp;')}"`);
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(false);
  });

  it('mantém a identificação antes da foto e uma única confirmação depois do extrato', () => {
    const html = renderizar();
    const identificacao = html.indexOf('Jeep Renegade</h3>');
    const foto = html.indexOf('src="https://fotos.example/capa"');
    const extrato = html.indexOf('id="titulo-extrato-checkout"');
    const confirmacao = html.indexOf('Confirmar reserva</button>');

    expect(identificacao).toBeGreaterThanOrEqual(0);
    expect(foto).toBeGreaterThan(identificacao);
    expect(extrato).toBeGreaterThan(foto);
    expect(confirmacao).toBeGreaterThan(extrato);
    expect(html.match(/Confirmar reserva<\/button>/g)).toHaveLength(1);
    expect(html).toContain('Voltar ao veículo</span>');
  });

  it.each([
    ['2099-06-11', '1 diária'],
    ['2099-09-08', '90 diárias'],
  ])('aceita o período com devolução em %s (%s)', (dataDevolucao, quantidade) => {
    const datas = { ...DATAS, dataDevolucao };
    expect(renderizar(new URLSearchParams(datas).toString())).toContain(quantidade);
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, datas);
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(false);
  });

  it.each([
    ['dataRetirada=2099-06-10&dataDevolucao=2099-09-09', 'A reserva permite até 90 diárias.'],
    ['dataRetirada=2099-06-10&dataDevolucao=2099-06-10', 'devolução'],
    ['dataRetirada=2099-06-10', 'devolução'],
    ['', 'Selecione as datas de retirada e devolução'],
  ])('bloqueia a confirmação quando o período da URL é inválido (%s)', (parametros, mensagem) => {
    const html = renderizar(parametros);
    expect(html).toContain(mensagem);
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, undefined);
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it.each(['fetching', 'paused'] as const)('bloqueia dados em cache durante consulta %s', (fetchStatus) => {
    simularConsulta({ fetchStatus });
    expect(renderizar()).not.toContain('Total estimado');
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it('mantém a ação bloqueada sem confirmação da consulta desta visita', () => {
    simularConsulta({ isFetchedAfterMount: false });
    renderizar();
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it('mantém o contexto e bloqueia a confirmação quando a disponibilidade retorna false', () => {
    simularConsulta({ data: { ...VEICULO, disponivelNoPeriodo: false } });
    const html = renderizar();
    expect(html).toContain('Veículo indisponível nesse período.');
    expect(html).toContain('Jeep Renegade');
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it('exibe carregamento, falha de consulta e 404 e evita consultar um identificador inválido', () => {
    simularConsulta({ data: undefined, fetchStatus: 'fetching', isSuccess: false });
    expect(renderizar()).toContain('Carregando detalhes do veículo');
    simularConsulta({ data: undefined, isSuccess: false, isError: true, error: new ErroApi({ status: 500, mensagem: 'Tente em instantes.' }) });
    const falha = renderizar();
    expect(falha).toContain('Tente em instantes.');
    expect(falha).toContain('Tentar novamente');
    simularConsulta({ data: undefined, isSuccess: false, isError: true, error: new ErroApi({ status: 404, mensagem: 'Ausente.' }) });
    expect(renderizar()).toContain('Veículo indisponível para locação');
    vi.mocked(useDetalheVeiculo).mockClear();
    expect(renderizar('', '2147483648')).toContain('Veículo indisponível para locação');
    expect(useDetalheVeiculo).not.toHaveBeenCalled();
  });

  it('envia somente uma vez quando o mesmo botão é acionado duas vezes antes da atualização do React', () => {
    const envio = new Promise<ReservaCriada>(() => undefined);
    const mutateAsync = vi.fn().mockReturnValue(envio);
    simularCriacao({ mutateAsync });
    renderizar();
    const confirmar = observarBotao.mock.lastCall?.[0].onClick;
    const evento = {} as Parameters<NonNullable<BotaoProps['onClick']>>[0];
    confirmar?.(evento);
    confirmar?.(evento);
    expect(mutateAsync).toHaveBeenCalledExactlyOnceWith({ idVeiculo: 7, ...DATAS });
  });

  it('mostra o envio em andamento e desabilita a ação', () => {
    simularCriacao({ isPending: true });
    expect(renderizar()).toMatch(/<button[^>]*disabled=""[^>]*aria-busy="true"[^>]*>.*Confirmando reserva/);
  });

  it.each([
    [409, 'Este veículo já foi reservado neste período.'],
    [400, 'A data de retirada não pode ser anterior à data atual.'],
  ])('exibe o erro %i do servidor como falha e preserva o contexto', (status, mensagem) => {
    simularCriacao({ isError: true, error: new ErroApi({ status, mensagem }) });
    const html = renderizar();
    expect(html).toContain(mensagem);
    expect(html).toContain('role="alert"');
    expect(html).toContain('bg-erro-fundo');
    expect(html).toContain('Jeep Renegade');
    expect(html).toContain('10/06/2099');
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(false);
  });

  it('mostra o 409 de cadastro em análise como aviso, sem role de falha, e não oferece repetir o envio', () => {
    const mensagem = 'Seu cadastro está em análise pela locadora Locadora Paulista. Seus dados de cadastro foram compartilhados com ela para a verificação. A reserva fica disponível após a aprovação.';
    simularCriacao({ isError: true, error: new ErroApi({ status: 409, mensagem }) });
    const html = renderizar();
    expect(html).toContain(mensagem);
    expect(html).toContain('bg-situacao-pendente-fundo');
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('bg-erro-fundo');
    expect(html).toContain('Jeep Renegade');
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it('não envia de novo quando o botão é acionado depois do aviso de cadastro em análise', () => {
    const mutateAsync = vi.fn();
    simularCriacao({ mutateAsync, isError: true, error: new ErroApi({ status: 409, mensagem: 'Seu cadastro está em análise pela locadora X.' }) });
    renderizar();
    const confirmar = observarBotao.mock.lastCall?.[0].onClick;
    confirmar?.({} as Parameters<NonNullable<BotaoProps['onClick']>>[0]);
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('mostra uma mensagem só quando o envio responde 404 (veículo desativado): a de ausência, sem o erro do envio', () => {
    simularCriacao({ isError: true, error: new ErroApi({ status: 404, mensagem: 'Veículo não encontrado para esta reserva.' }) });
    const html = renderizar();
    expect(html).toContain('Veículo indisponível para locação');
    expect(html).toContain('Volte à busca para consultar outros veículos.');
    expect(html).not.toContain('Veículo não encontrado para esta reserva.');
    expect(html).not.toContain('Tentar novamente');
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).not.toContain('Jeep Renegade');
  });

  it('mostra o nome da sessão no bloco do condutor principal', () => {
    const html = renderizar();
    expect(html).toContain('Condutor principal');
    expect(html).toContain('Nome completo');
    expect(html).toContain('Cliente de teste');
  });

  it('mantém a região do aviso montada e sem caixa colorida quando não há aviso', () => {
    const html = renderizar();
    expect(html).toMatch(/<output class=""><\/output>/);
    expect(html).not.toContain('bg-situacao-pendente-fundo');
  });

  it('o voltar leva a consulta inteira do endereço (filtros da busca), não só as datas', () => {
    const consulta = new URLSearchParams({
      cidade: 'Santos', uf: 'SP', categoria: 'SUV', faixa: 'ate-300', ...DATAS,
    }).toString();
    const html = renderizar(consulta);
    expect(html).toContain(`href="/veiculos/7?${consulta.replaceAll('&', '&amp;')}"`);
  });

  it.each([0, 500])('orienta consultar Minhas reservas antes de repetir um envio com resposta incerta (%i)', (status) => {
    simularCriacao({ isError: true, error: new ErroApi({ status, mensagem: 'Não foi possível concluir a solicitação.' }) });
    const html = renderizar();
    expect(html).toContain('Confira em Minhas reservas se o pedido foi registrado antes de tentar novamente.');
    expect(html).toContain('href="/minhas-reservas"');
    expect(html).toContain('Jeep Renegade');
    expect(html).toContain('Consultar disponibilidade');
    expect(observarBotao.mock.lastCall?.[0].disabled).toBe(true);
  });

  it.each([
    [false, false, 0],
    [true, false, 0],
    [true, true, 1],
  ])('revalida explicitamente pelo GET antes de liberar novo envio (sucesso=%s, disponível=%s)', async (isSuccess, disponivelNoPeriodo, limpezas) => {
    const refetch = vi.fn().mockResolvedValue({ isSuccess, fetchStatus: 'idle', data: { ...VEICULO, disponivelNoPeriodo } });
    const reset = vi.fn();
    const mutateAsync = vi.fn();
    simularConsulta({ refetch });
    simularCriacao({
      reset, mutateAsync, isError: true, error: new ErroApi({ status: 0, mensagem: 'Falha de conexão.' }),
    });
    renderizar();
    const confirmar = observarBotao.mock.lastCall?.[0].onClick;
    const consultar = observarBotao.mock.calls.find(([props]) => props.children === 'Consultar disponibilidade')?.[0].onClick;
    const evento = {} as Parameters<NonNullable<BotaoProps['onClick']>>[0];

    confirmar?.(evento);
    expect(refetch).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    await Promise.all([consultar?.(evento), consultar?.(evento)]);
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(limpezas);
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, DATAS);
  });

  it('substitui o checkout pela confirmação após o 201, levando o ID na rota e o código no estado da navegação', () => {
    const mutateAsync = vi.fn();
    simularCriacao({ data: RESERVA, isSuccess: true, mutateAsync });
    const html = renderizar();
    expect(observarNavegacao).toHaveBeenCalledExactlyOnceWith({
      to: '/reservas/42/confirmacao', replace: true, state: { codigo: 'AV-00042' },
    });
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(html).not.toContain('Confirmar reserva');
  });

  it('mostra as três etapas da reserva com o checkout como etapa atual e a primeira concluída', () => {
    const html = renderizar();
    expect(html).toContain('aria-label="Etapas da reserva"');
    expect(html).toContain('Detalhes do veículo');
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="step"[^>]*>.*Checkout da reserva/);
  });

  it('monta o extrato com as datas, as diárias vezes a diária e o total, na caixa de resumo com sombra fixa', () => {
    const html = renderizar();
    expect(html).toContain('Data de retirada');
    expect(html).toContain('Data de devolução');
    expect(html).toContain('4 diárias × R$ 229,00');
    expect(html).toContain('Total estimado');
    expect(html).toContain('shadow-resumo-fixo');
  });

  it('mostra a foto do veículo em 4:3 e o preço da diária ao lado do nome, antes da foto na ordem de leitura', () => {
    const html = renderizar();
    expect(html).toContain('aspect-[4/3]');
    expect(html).toContain('R$ 229,00');
    expect(html).toContain('/ dia');
    expect(html).toContain('SUVs, 2025, Prata');
  });

  it('não mostra total nem valor de diárias quando o veículo está indisponível no período', () => {
    simularConsulta({ data: { ...VEICULO, disponivelNoPeriodo: false } });
    const html = renderizar();
    expect(html).toContain('4 diárias × R$ 229,00');
    expect(html).not.toContain('Total estimado');
    expect(html).not.toContain('R$ 916,00');
  });
});
