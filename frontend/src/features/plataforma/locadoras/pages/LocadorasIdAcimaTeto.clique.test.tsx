// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_LOCADORAS_VAZIO } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const ROTA_LISTA = '/back-office/plataforma/locadoras';

const LISTA_VAZIA: Pagina<LocadoraPlataforma> = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 };

describe('Locadoras: id acima do teto não vira pedido de detalhe', () => {
  it('?locadora=3000000000 não abre a gaveta e não consulta o detalhe', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=3000000000` });

    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    expect(screen.queryByRole('dialog', { name: 'Detalhes da locadora' })).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/3000000000`)).toHaveLength(0);
  });

  it('?locadora=2147483648 também não consulta o detalhe', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=2147483648` });

    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/2147483648`)).toHaveLength(0);
  });
});
