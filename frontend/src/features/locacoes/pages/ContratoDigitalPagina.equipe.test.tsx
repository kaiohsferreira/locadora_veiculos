import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { ContratoLocacao } from '@/types/contratoLocacao';
import { CONTRATO_ASSINADO, CONTRATO_PENDENTE } from '../contrato/contratoLocacao.fixture';
import { useAssinarContratoLocacao, useContratoLocacao } from '../contrato/useContratoLocacao';
import ContratoDigitalPagina from './ContratoDigitalPagina';

vi.mock('../contrato/useContratoLocacao', () => ({
  useContratoLocacao: vi.fn(),
  useAssinarContratoLocacao: vi.fn(),
}));

/** Sessão da equipe da plataforma (AUTOVIA, operadora) por padrão; `equipe: false` para a locadora (prova contrária). */
function sessao(equipe: boolean): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ATENDENTE', empresaNomeFantasia: 'AutoVia', equipeSuporteAutovia: equipe },
    autenticado: true, autenticacaoIgnorada: false, entrar: () => undefined, sair: () => undefined, possuiPerfil: () => true,
  };
}

function renderizar(contrato: ContratoLocacao, equipe: boolean): string {
  vi.mocked(useContratoLocacao).mockReturnValue({
    isPending: false, isError: false, error: null, data: contrato, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useContratoLocacao>);
  vi.mocked(useAssinarContratoLocacao).mockReturnValue({ isPending: false, mutateAsync: vi.fn() } as unknown as ReturnType<typeof useAssinarContratoLocacao>);
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={sessao(equipe)}>
      <AvisoProvider>
        <MemoryRouter initialEntries={['/back-office/locacoes/15/contrato']}>
          <Routes>
            <Route path="/back-office/locacoes/:locacaoId/contrato" element={<ContratoDigitalPagina />} />
          </Routes>
        </MemoryRouter>
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

beforeEach(() => { vi.clearAllMocks(); });

describe('tela 08 para a equipe da plataforma (só consulta)', () => {
  it('contrato pendente: lê a minuta, mas sem formulário, aceites, quadro nem botão de assinar', () => {
    const html = renderizar(CONTRATO_PENDENTE, true);
    expect(html).toContain('Emissão de contrato digital');
    expect(html).toContain('Minuta do contrato');
    expect(html).toContain('Locação nº 15');
    expect(html).not.toContain(M.assinarContrato);
    expect(html).not.toContain('Li e aceito as condições gerais deste contrato.');
    expect(html).not.toContain('aria-label="Quadro de assinatura do cliente"');
    expect(html).not.toContain('<form');
  });

  it('contrato assinado: a cópia guardada continua visível para a equipe', () => {
    const html = renderizar(CONTRATO_ASSINADO, true);
    expect(html).toContain('Contrato assinado');
    expect(html).toContain(M.registroTitulo);
  });
});

describe('tela 08 para a locadora (prova contrária: a tela de hoje não muda)', () => {
  it('contrato pendente: formulário, quadro e botão de assinar aparecem', () => {
    const html = renderizar(CONTRATO_PENDENTE, false);
    expect(html).toContain(M.assinarContrato);
    expect(html).toContain('aria-label="Quadro de assinatura do cliente"');
    expect(html).toContain('<form');
  });
});
