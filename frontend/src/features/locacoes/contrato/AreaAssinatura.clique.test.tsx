// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { CONTRATO_PENDENTE } from './contratoLocacao.fixture';
import { AreaAssinatura } from './AreaAssinatura';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** Hash distinto dos outros testes do contrato: 64 hexadecimais minúsculos. */
const HASH_DISTINTO = '0123456789abcdef'.repeat(4);
/** PNG mínimo aceito pelo quadro (o quadro real é substituído no teste). */
const PNG_VALIDO = 'iVBORw0KGgo=';

const { enviar } = vi.hoisted(() => ({ enviar: vi.fn(async (_corpo: unknown) => undefined) }));

vi.mock('./useContratoLocacao', () => ({
  useAssinarContratoLocacao: () => ({ isPending: false, mutateAsync: enviar }),
}));

// O quadro real depende de canvas; o teste entrega uma assinatura pronta ao montar.
vi.mock('./QuadroAssinatura', async () => {
  const React = await import('react');
  return {
    QuadroAssinatura: ({ aoMudar }: { aoMudar: (base64: string) => void }) => {
      React.useEffect(() => {
        aoMudar(PNG_VALIDO);
      }, [aoMudar]);
      return null;
    },
  };
});

describe('AreaAssinatura em clique: o envio leva o hash do documento exibido', () => {
  it('assinar pela tela envia hashDocumentoEsperadoSha256 igual ao hash do contrato exibido', async () => {
    enviar.mockClear();
    const contrato = { ...CONTRATO_PENDENTE, hashDocumentoPendenteSha256: HASH_DISTINTO };
    renderizarComoFuncionario(<AreaAssinatura contrato={contrato} idLocacao={15} />, { cargo: 'ATENDENTE', rota: '/' });
    const user = userEvent.setup();

    for (const caixa of screen.getAllByRole('checkbox')) await user.click(caixa);
    await user.click(screen.getByRole('button', { name: M.assinarContrato }));

    await waitFor(() => expect(enviar).toHaveBeenCalledTimes(1));
    expect(enviar.mock.calls[0][0]).toMatchObject({ hashDocumentoEsperadoSha256: HASH_DISTINTO });
  });
});
