import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { ContextoDevolucao } from '@/types/devolucao';
import type { CargoFuncionario, StatusLocacao } from '@/types/enums';
import { useMultasLocacao } from '../hooks/useMultasLocacao';
import { BlocoMultasLocacao } from './BlocoMultasLocacao';

vi.mock('@/routes/autenticacao/usePermissoes', () => ({ usePermissoes: vi.fn() }));
vi.mock('../hooks/useMultasLocacao', () => ({ useMultasLocacao: vi.fn() }));

const consultar = vi.fn();

interface Cenario {
  equipe: boolean;
  status?: StatusLocacao;
  comSaida?: boolean;
  cargo?: CargoFuncionario;
}

/** Contexto mínimo: só o que o bloco lê (status da locação e a saída da comparação). */
function contextoDe({ status = 'EM_ANDAMENTO', comSaida = true }: Pick<Cenario, 'status' | 'comSaida'>): ContextoDevolucao {
  return {
    locacao: { idLocacao: 42, status },
    comparacao: comSaida ? { saida: { tipo: 'SAIDA' } } : null,
  } as unknown as ContextoDevolucao;
}

function renderizar({ equipe, status, comSaida = true, cargo = 'ATENDENTE' }: Cenario): string {
  vi.mocked(usePermissoes).mockReturnValue({ cargo, somenteConsulta: equipe, ehEquipeSuporte: equipe } as unknown as ReturnType<typeof usePermissoes>);
  vi.mocked(useMultasLocacao).mockReturnValue({
    historico: { isPending: false, isError: false, isFetching: false, data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }, refetch: vi.fn() },
    consulta: { isPending: false, isError: false, data: undefined, error: null },
    consultar,
  } as unknown as ReturnType<typeof useMultasLocacao>);
  return renderToStaticMarkup(
    <BlocoMultasLocacao contexto={contextoDe({ status, comSaida })} atualizando={false} />,
  );
}

beforeEach(() => { vi.clearAllMocks(); });

describe('bloco de multas para a equipe da plataforma (só consulta)', () => {
  it('locação aberta com saída: sem o botão de consulta nem a caixa; o histórico fica', () => {
    const html = renderizar({ equipe: true });
    expect(html).not.toContain(M.consultar);
    expect(html).not.toContain(M.semSaida);
    expect(html).toContain(M.vazio);
    expect(consultar).not.toHaveBeenCalled();
  });

  it('locação aberta sem saída: sem o texto "sem saída"', () => {
    const html = renderizar({ equipe: true, comSaida: false });
    expect(html).not.toContain(M.semSaida);
    expect(html).not.toContain(M.consultar);
  });

  it('locação já encerrada: o texto de só histórico continua', () => {
    const html = renderizar({ equipe: true, status: 'FINALIZADA' });
    expect(html).toContain(M.somenteHistorico);
    expect(html).not.toContain(M.consultar);
  });
});

describe('bloco de multas para quem consulta o provedor (prova contrária)', () => {
  it('locação aberta com saída: o botão de consulta aparece', () => {
    const html = renderizar({ equipe: false });
    expect(html).toContain(M.consultar);
  });

  it('locação aberta sem saída: o texto "sem saída" aparece', () => {
    const html = renderizar({ equipe: false, comSaida: false });
    expect(html).toContain(M.semSaida);
  });
});
