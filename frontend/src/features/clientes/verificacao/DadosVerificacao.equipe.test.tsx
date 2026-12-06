import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ClienteVerificacao } from '@/types/verificacaoCadastros';
import { DadosVerificacao } from './DadosVerificacao';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const CLIENTE: ClienteVerificacao = {
  idCliente: 7,
  nome: 'Mariana Ribeiro de Souza',
  cpf: '32849180845',
  dataCadastro: '18/11/2026 09:00',
  status: 'PENDENTE',
  dataSolicitacao: '18/11/2026 09:30',
  dataVerificacao: null,
  justificativaRecusa: null,
  dataNascimento: '14/08/1992',
  email: 'mariana.souza@email.com.br',
  telefone: '11987654321',
  cnhNumero: '06284918230',
  cnhCategoria: 'B',
  cnhValidade: '22/10/2028',
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  uf: null,
  cep: null,
};

function dados(somenteEquipe?: boolean): string {
  return renderToStaticMarkup(<DadosVerificacao cliente={CLIENTE} somenteEquipe={somenteEquipe} />);
}

describe('DadosVerificacao (ajuste 5): o título do pedido muda só na visão da equipe', () => {
  it('na visão da equipe, o bloco do pedido diz "Pedido na locadora" e não diz "sua locadora"', () => {
    const marcado = dados(true);

    expect(marcado).toContain('Pedido na locadora</h3>');
    expect(marcado).not.toContain('Pedido na sua locadora');
  });

  it('fora da equipe (sem a prop), o título é o de hoje, e o texto novo não aparece', () => {
    const marcado = dados();

    expect(marcado).toContain('Pedido na sua locadora</h3>');
    expect(marcado).not.toContain('Pedido na locadora');
  });

  it('com a prop em falso, o título é o de hoje, igual à ausência da prop', () => {
    const marcado = dados(false);

    expect(marcado).toContain('Pedido na sua locadora</h3>');
    expect(marcado).not.toContain('Pedido na locadora');
  });
});
