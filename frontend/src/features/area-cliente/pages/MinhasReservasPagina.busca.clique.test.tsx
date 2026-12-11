// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import MinhasReservasPagina from './MinhasReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/reservas';

const PAGINA_VAZIA = { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 };

/** Buscas (parâmetro `busca`) que já foram enviadas à lista de reservas, na ordem. */
function buscasEnviadas(): string[] {
  return chamadasDe('GET', CAMINHO_RESERVAS)
    .map((chamada) => (chamada.parametros as { busca?: string } | undefined)?.busca)
    .filter((busca): busca is string => busca !== undefined);
}

function abrirHistorico(usuario: ReturnType<typeof userEvent.setup>): Promise<void> {
  return usuario.click(screen.getByRole('tab', { name: /Histórico de locações/ }));
}

describe('Minhas reservas: busca do histórico refaz a consulta com o termo', () => {
  it('Filtrar envia o termo digitado na consulta da aba Histórico, sem esperar a pausa', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(PAGINA_VAZIA));
    const usuario = userEvent.setup();
    renderizarComoFuncionario(<MinhasReservasPagina />, { rota: CAMINHOS.minhasReservas });

    await abrirHistorico(usuario);
    await usuario.type(screen.getByRole('textbox', { name: /Filtrar por código ou modelo/ }), 'AV-00017');
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }));

    await waitFor(() => expect(buscasEnviadas()).toContain('AV-00017'));
  });

  it('digitar sem clicar consulta depois da pausa de digitação (uma consulta com o termo final)', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(PAGINA_VAZIA));
    const usuario = userEvent.setup();
    renderizarComoFuncionario(<MinhasReservasPagina />, { rota: CAMINHOS.minhasReservas });

    await abrirHistorico(usuario);
    await usuario.type(screen.getByRole('textbox', { name: /Filtrar por código ou modelo/ }), 'Renegade');

    await waitFor(() => expect(buscasEnviadas()).toContain('Renegade'), { timeout: 2000 });
    expect(buscasEnviadas().filter((busca) => busca === 'Renegade')).toHaveLength(1);
  });

  it('a busca não é enviada na aba Ativas e próximas', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(PAGINA_VAZIA));
    renderizarComoFuncionario(<MinhasReservasPagina />, { rota: CAMINHOS.minhasReservas });

    await screen.findByRole('tab', { name: /Ativas e próximas/ });
    expect(buscasEnviadas()).toEqual([]);
  });
});
