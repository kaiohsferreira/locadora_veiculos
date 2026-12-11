// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { CONTRATO_PENDENTE } from './contratoLocacao.fixture';
import { AreaAssinatura } from './AreaAssinatura';

// Contador da assinatura: cada envio que chega ao hook de assinatura conta uma vez.
const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn(async () => undefined) }));

vi.mock('./useContratoLocacao', () => ({
  useAssinarContratoLocacao: () => ({ isPending: false, mutateAsync }),
}));

// Quadro simulado: entrega um PNG válido (o do fixture) ao montar, para isolar a regra dos aceites no envio.
vi.mock('./QuadroAssinatura', async () => {
  const React = await vi.importActual<typeof import('react')>('react');
  return {
    QuadroAssinatura: ({ aoMudar }: { aoMudar: (base64: string) => void }) => {
      React.useEffect(() => {
        aoMudar('iVBORw0KGgo=');
      }, [aoMudar]);
      return null;
    },
  };
});

function renderizarArea() {
  return render(
    <MemoryRouter>
      <AvisoProvider>
        <AreaAssinatura contrato={CONTRATO_PENDENTE} idLocacao={15} />
      </AvisoProvider>
    </MemoryRouter>,
  );
}

describe('AreaAssinatura: aviso "Marque os aceites para assinar."', () => {
  afterEach(() => cleanup());

  it('aparece enquanto falta aceite e some quando os dois aceites (condições e combustível) estão marcados', async () => {
    const user = userEvent.setup();
    renderizarArea();
    expect(screen.getByText(M.aceitesParaAssinar)).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: /Condições gerais de locação/ }));
    // Falta o aceite de combustível: o aviso continua.
    expect(screen.getByText(M.aceitesParaAssinar)).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: /Política de nível de combustível/ }));
    expect(screen.queryByText(M.aceitesParaAssinar)).toBeNull();
  });

  it('desmarcar um aceite faz o aviso voltar', async () => {
    const user = userEvent.setup();
    renderizarArea();
    const condicoes = screen.getByRole('checkbox', { name: /Condições gerais de locação/ });
    const combustivel = screen.getByRole('checkbox', { name: /Política de nível de combustível/ });
    await user.click(condicoes);
    await user.click(combustivel);
    expect(screen.queryByText(M.aceitesParaAssinar)).toBeNull();

    await user.click(combustivel);
    expect(screen.getByText(M.aceitesParaAssinar)).toBeTruthy();
  });
});

describe('AreaAssinatura: envio da assinatura conforme os aceites', () => {
  beforeEach(() => mutateAsync.mockClear());
  afterEach(() => cleanup());

  it('sem os dois aceites, "Assinar contrato" não chama a assinatura (zero envios)', async () => {
    const user = userEvent.setup();
    renderizarArea();
    await user.click(screen.getByRole('button', { name: 'Assinar contrato' }));
    // O erro do aceite aparece: prova que o envio foi processado e recusado pela validação, não ignorado.
    await waitFor(() => expect(screen.getByText(/Marque|aceite/i, { selector: 'p[role="alert"]' })).toBeTruthy());
    expect(mutateAsync).toHaveBeenCalledTimes(0);
  });

  it('com os dois aceites e a assinatura, envia uma vez com os aceites marcados', async () => {
    const user = userEvent.setup();
    renderizarArea();
    await user.click(screen.getByRole('checkbox', { name: /Condições gerais de locação/ }));
    await user.click(screen.getByRole('checkbox', { name: /Política de nível de combustível/ }));
    await user.click(screen.getByRole('button', { name: 'Assinar contrato' }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        aceiteCondicoesGerais: true,
        aceitePoliticaCombustivel: true,
        assinaturaPngBase64: 'iVBORw0KGgo=',
      }),
    );
  });
});
