import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { CargoFuncionario, StatusLocacao } from '@/types/enums';
import type { ContextoDevolucao, VistoriaDevolucao } from '@/types/devolucao';
import { useEncerrarLocacao, useRegistrarSaida } from '../hooks/useDevolucao';
import { useSimulacaoEncerramento } from '../hooks/useSimulacaoEncerramento';
import { ConteudoDevolucao } from './ConteudoDevolucao';

const MARCADOR_BLOCO_MULTAS = 'MARCADOR_BLOCO_MULTAS';
const MARCADOR_COBRANCAS = 'MARCADOR_COBRANCAS_EXTRAS';
const MARCADOR_FORMULARIO_SAIDA = 'MARCADOR_FORMULARIO_SAIDA';

vi.mock('./BlocoMultasLocacao', async () => {
  const { createElement } = await import('react');
  return { BlocoMultasLocacao: () => createElement('p', null, MARCADOR_BLOCO_MULTAS) };
});
vi.mock('./CartaoCobrancasExtras', async () => {
  const { createElement } = await import('react');
  return { CartaoCobrancasExtras: () => createElement('p', null, MARCADOR_COBRANCAS) };
});
vi.mock('./FormularioSaida', async () => {
  const { createElement } = await import('react');
  return { FormularioSaida: () => createElement('p', null, MARCADOR_FORMULARIO_SAIDA) };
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
} as unknown as ContextoDevolucao;

/** Sessão com cargo e flag da equipe da plataforma. */
function sessao(cargo: CargoFuncionario, equipe: boolean): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo, empresaNomeFantasia: 'AutoVia', equipeSuporteAutovia: equipe },
    autenticado: true, autenticacaoIgnorada: false, entrar: () => undefined, sair: () => undefined, possuiPerfil: () => true,
  };
}

interface Cenario {
  status?: StatusLocacao;
  semEntrada?: boolean;
  semSaida?: boolean;
  cargo?: CargoFuncionario;
  equipe?: boolean;
}

function renderizar({ status = 'EM_ANDAMENTO', semEntrada = false, semSaida = false, cargo = 'ATENDENTE', equipe = true }: Cenario = {}): string {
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
    <AutenticacaoContexto.Provider value={sessao(cargo, equipe)}>
      <AvisoProvider>
        <MemoryRouter>
          <ConteudoDevolucao contexto={contexto} atualizando={false} />
        </MemoryRouter>
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

beforeEach(() => { vi.clearAllMocks(); });

describe('tela 06 para a equipe da plataforma (só consulta)', () => {
  it('aberta: sem cartão de cobranças extras, sem aviso de permissão e a simulação fica desligada (nenhum POST ao abrir)', () => {
    const html = renderizar();
    expect(html).not.toContain(MARCADOR_COBRANCAS);
    expect(html).not.toContain(M.semPermissaoEncerrar);
    expect(useSimulacaoEncerramento).toHaveBeenLastCalledWith(42, 2, false);
    expect(html).toContain(MARCADOR_BLOCO_MULTAS);
  });

  it('aberta: as colunas de retirada e de devolução continuam', () => {
    const html = renderizar();
    expect(html).toContain('18/11/2026 09:00');
    expect(html).toContain('18/11/2026 10:15');
  });

  it('sem entrada: o cartão "entrada necessária" some inteiro (título, texto e botão)', () => {
    const html = renderizar({ semEntrada: true });
    expect(html).not.toContain(M.entradaNecessariaTitulo);
    expect(html).not.toContain(M.semEntrada);
    expect(html).not.toContain(M.irParaVistoriaEntrada);
  });

  it('sem saída: sem o aviso e sem o formulário de saída; a coluna de retirada fica', () => {
    const html = renderizar({ semSaida: true });
    expect(html).not.toContain(M.avisoSemSaida);
    expect(html).not.toContain(MARCADOR_FORMULARIO_SAIDA);
    expect(html).toContain('18/11/2026 09:00');
  });
});

describe('tela 06 para quem encerra (prova contrária: a tela de hoje não muda)', () => {
  it('sem entrada: o cartão, o texto e o botão para a vistoria de entrada aparecem como hoje', () => {
    const html = renderizar({ semEntrada: true, equipe: false });
    expect(html).toContain(M.entradaNecessariaTitulo);
    expect(html).toContain(M.semEntrada);
    expect(html).toContain(M.irParaVistoriaEntrada);
  });

  it('sem saída: o aviso e o formulário de saída aparecem', () => {
    const html = renderizar({ semSaida: true, equipe: false });
    expect(html).toContain(M.avisoSemSaida);
    expect(html).toContain(MARCADOR_FORMULARIO_SAIDA);
  });

  it('aberta: o cartão de cobranças extras aparece e a simulação liga', () => {
    const html = renderizar({ equipe: false });
    expect(html).toContain(MARCADOR_COBRANCAS);
    expect(useSimulacaoEncerramento).toHaveBeenLastCalledWith(42, 2, true);
  });

  it('aberta com cargo sem permissão (VENDEDOR): o aviso de permissão continua', () => {
    const html = renderizar({ cargo: 'VENDEDOR', equipe: false });
    expect(html).toContain(M.semPermissaoEncerrar);
    expect(html).not.toContain(MARCADOR_COBRANCAS);
  });
});
