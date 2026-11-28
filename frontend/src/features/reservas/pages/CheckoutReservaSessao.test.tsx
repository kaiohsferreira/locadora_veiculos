import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UsuarioSessao } from '@/types/autenticacao';
import CheckoutReservaPagina from './CheckoutReservaPagina';

const contexto = vi.hoisted(() => ({
  usuario: null as UsuarioSessao | null,
  estado: undefined as unknown,
}));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useState: (inicial: unknown) => {
    contexto.estado ??= inicial;
    return [contexto.estado, (novo: unknown) => { contexto.estado = novo; }];
  },
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: () => ({ veiculoId: '7' }),
  useSearchParams: () => [new URLSearchParams('dataRetirada=2099-06-10&dataDevolucao=2099-06-14')],
}));
vi.mock('@/api/client', () => ({ api: {} }));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({
  useAutenticacao: () => ({ usuario: contexto.usuario }),
}));
vi.mock('@/hooks/useTituloDocumento', () => ({ useTituloDocumento: vi.fn() }));

function chaveDoCheckout(usuario: UsuarioSessao | null) {
  contexto.usuario = usuario;
  const pagina: ReactElement<{ children: ReactElement }> = CheckoutReservaPagina();
  return pagina.props.children.key;
}

beforeEach(() => { contexto.estado = undefined; });

describe('isolamento da montagem do checkout por sessão', () => {
  it('troca a chave do componente que guarda sucesso e POST pendente ao trocar de cliente na mesma URL', () => {
    const primeiro: UsuarioSessao = { nome: 'Cliente', perfil: 'cliente', idUsuario: 14 };
    const segundo: UsuarioSessao = { nome: 'Cliente', perfil: 'cliente', idUsuario: 37 };

    const chaveDoPrimeiro = chaveDoCheckout(primeiro);
    expect(chaveDoCheckout(primeiro)).toBe(chaveDoPrimeiro);
    const chaveDoSegundo = chaveDoCheckout(segundo);
    expect(chaveDoSegundo).not.toBe(chaveDoPrimeiro);
    expect(chaveDoCheckout(segundo)).toBe(chaveDoSegundo);
    expect(chaveDoCheckout(primeiro)).not.toBe(chaveDoPrimeiro);
  });

  it('separa referências de clientes homônimos sem ID e gera outra chave no retorno à conta', () => {
    const primeiro: UsuarioSessao = { nome: 'Cliente', perfil: 'cliente' };
    const segundo: UsuarioSessao = { ...primeiro };

    const chaveOriginal = chaveDoCheckout(primeiro);
    const chaveDaSegundaConta = chaveDoCheckout(segundo);
    expect(chaveDaSegundaConta).not.toBe(chaveOriginal);
    expect(chaveDoCheckout(null)).not.toBe(chaveDaSegundaConta);
    expect(chaveDoCheckout(primeiro)).not.toBe(chaveOriginal);
    expect(chaveOriginal).not.toContain(primeiro.nome);
  });
});
