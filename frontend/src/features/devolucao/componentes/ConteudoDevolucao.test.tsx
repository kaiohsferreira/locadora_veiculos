import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import type { StatusLocacao } from '@/types/enums';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { ContextoDevolucao, VistoriaDevolucao } from '@/types/devolucao';
import { useEncerrarLocacao, useRegistrarSaida } from '../hooks/useDevolucao';
import { useSimulacaoEncerramento } from '../hooks/useSimulacaoEncerramento';
import { ConteudoDevolucao } from './ConteudoDevolucao';

const MARCADOR = 'MARCADOR_BLOCO_MULTAS';

// O bloco real depende de cargo e de consulta; aqui ele vira um marcador para testar só a posição na tela.
vi.mock('./BlocoMultasLocacao', async () => {
  const { createElement } = await import('react');
  return { BlocoMultasLocacao: () => createElement('p', null, 'MARCADOR_BLOCO_MULTAS') };
});
vi.mock('../hooks/useDevolucao', () => ({ useDevolucao: vi.fn(), useRegistrarSaida: vi.fn(), useEncerrarLocacao: vi.fn() }));
vi.mock('../hooks/useSimulacaoEncerramento', () => ({ useSimulacaoEncerramento: vi.fn() }));

const entrada: VistoriaDevolucao = {
  idVistoria: 1, idLocacao: 42, idFuncionario: 3, tipo: 'ENTRADA', dataHoraStr: '18/11/2026 09:00', kmRegistrado: 1000,
  nivelCombustivel: 1, observacoes: null, operadorStr: 'Marina C.',
};
const saida: VistoriaDevolucao = {
  ...entrada, idVistoria: 2, tipo: 'SAIDA', dataHoraStr: '18/11/2026 10:15', kmRegistrado: 1920, nivelCombustivel: 0.5, operadorStr: 'Carlos M.',
};
const comparacao = {
  entrada, saida, comparacaoRealizada: true, avariasPreexistentes: [], avariasNovas: [], avariasIndeterminadas: [],
};
const base: ContextoDevolucao = {
  locacao: { idLocacao: 42, idReserva: 8, idVeiculo: 3, kmSaida: 1000, status: 'EM_ANDAMENTO', valorCaucao: 1200 },
  entrada, avariasEntrada: [], comparacao,
  placa: 'ABC1D23', marca: 'Fiat', modelo: 'Toro', diariasPrevistas: 2, valorDiaria: 100, valorDiariaStr: 'R$ 100,00',
  totalDiarias: 200, totalDiariasStr: 'R$ 200,00', totalExtras: 160, totalExtrasStr: 'R$ 160,00', valorTotalPrevisto: 360,
  valorTotalPrevistoStr: 'R$ 360,00', idConfiguracao: 3, versaoEsperada: 7, caucao: { situacao: 'PENDENTE', acao: null },
};

const SESSAO_ATENDENTE: AutenticacaoContextoValor = {
  usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ATENDENTE', empresaNomeFantasia: 'Rota Sul Locadora' },
  autenticado: true, autenticacaoIgnorada: false, entrar: () => undefined, sair: () => undefined, possuiPerfil: () => true,
};
const SESSAO_VENDEDOR: AutenticacaoContextoValor = {
  usuario: { nome: 'Pedro Lima', perfil: 'funcionario', cargo: 'VENDEDOR', empresaNomeFantasia: 'Rota Sul Locadora' },
  autenticado: true, autenticacaoIgnorada: false, entrar: () => undefined, sair: () => undefined, possuiPerfil: () => true,
};

interface Fase {
  status?: StatusLocacao;
  semEntrada?: boolean;
  semSaida?: boolean;
  sessao?: AutenticacaoContextoValor;
}

function renderizar({ status = 'EM_ANDAMENTO', semEntrada = false, semSaida = false, sessao = SESSAO_ATENDENTE }: Fase = {}): string {
  vi.mocked(useRegistrarSaida).mockReturnValue({ isPending: false, isError: false, mutateAsync: vi.fn() } as unknown as ReturnType<typeof useRegistrarSaida>);
  vi.mocked(useEncerrarLocacao).mockReturnValue({
    data: undefined, error: null, isPending: false, isSuccess: false, mutate: vi.fn(),
  } as unknown as ReturnType<typeof useEncerrarLocacao>);
  vi.mocked(useSimulacaoEncerramento).mockReturnValue({
    data: undefined, isPending: false, isError: false, isFetching: false, error: null, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSimulacaoEncerramento>);
  const contexto: ContextoDevolucao = {
    ...base,
    locacao: { ...base.locacao, status },
    entrada: semEntrada ? null : entrada,
    avariasEntrada: [],
    comparacao: semEntrada || semSaida ? null : comparacao,
  };
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={sessao}>
      <AvisoProvider>
        <MemoryRouter>
          <ConteudoDevolucao contexto={contexto} atualizando={false} />
        </MemoryRouter>
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

function contarMarcador(html: string): number {
  return html.split(MARCADOR).length - 1;
}

/**
 * Confere que o marcador vem depois da referência. Antes, as comparações com indexOf passavam vazias quando o texto de
 * referência não existia (indexOf devolve -1): agora cada posição tem de existir (maior que -1).
 */
function expectDepois(posicao: number, referencia: number): void {
  expect(referencia).toBeGreaterThan(-1);
  expect(posicao).toBeGreaterThan(-1);
  expect(posicao).toBeGreaterThan(referencia);
}

describe('posição do bloco de multas na tela 06 (depois de tudo, por fase)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('aberta: o bloco vem depois das duas colunas e antes do cartão Cobranças Extras', () => {
    const html = renderizar();
    const marcador = html.indexOf(MARCADOR);
    expectDepois(marcador, html.indexOf(M.colunaDevolucao));
    expectDepois(html.indexOf(M.cobrancasTitulo), marcador);
  });

  it('aberta sem permissão de encerrar: o bloco vem depois das colunas e antes do aviso de quem não pode encerrar', () => {
    const html = renderizar({ sessao: SESSAO_VENDEDOR });
    const marcador = html.indexOf(MARCADOR);
    expectDepois(marcador, html.indexOf(M.colunaDevolucao));
    expectDepois(html.indexOf(M.semPermissaoEncerrar), marcador);
  });

  it('finalizada: o bloco vem depois das colunas e antes do estado de encerrada', () => {
    const html = renderizar({ status: 'FINALIZADA' });
    const marcador = html.indexOf(MARCADOR);
    expectDepois(marcador, html.indexOf(M.colunaDevolucao));
    expectDepois(html.indexOf(M.finalizadaTitulo('18/11/2026 10:15')), marcador);
  });

  it('finalizada sem comparação no contexto: as colunas não são desenhadas e o bloco aparece uma vez, como último elemento', () => {
    const html = renderizar({ status: 'FINALIZADA', semSaida: true });
    expect(html).not.toContain(M.colunaDevolucao);
    expect(contarMarcador(html)).toBe(1);
  });

  it('sem saída: o bloco é o último, depois do formulário de saída', () => {
    const html = renderizar({ semSaida: true });
    const marcador = html.indexOf(MARCADOR);
    expectDepois(marcador, html.indexOf('<form'));
    expectDepois(marcador, html.indexOf(M.avisoSemSaida));
    expectDepois(marcador, html.lastIndexOf('</form>'));
  });

  it('sem entrada: o bloco é o último, depois do aviso de vistoria de entrada', () => {
    const html = renderizar({ semEntrada: true });
    expectDepois(html.indexOf(MARCADOR), html.indexOf(M.entradaNecessariaTitulo));
  });

  it('cancelada: o bloco é o último, depois do aviso de locação cancelada', () => {
    const html = renderizar({ status: 'CANCELADA' });
    expectDepois(html.indexOf(MARCADOR), html.indexOf(M.cancelada));
  });

  it.each([
    ['aberta', {}],
    ['finalizada', { status: 'FINALIZADA' as const }],
    ['cancelada', { status: 'CANCELADA' as const }],
    ['sem saída', { semSaida: true }],
    ['sem entrada', { semEntrada: true }],
  ])('o bloco aparece uma vez só na fase %s', (_nome, fase) => {
    expect(contarMarcador(renderizar(fase))).toBe(1);
  });
});
