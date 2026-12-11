// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { useLocation } from 'react-router-dom';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_LOCADORAS_VAZIO } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const ROTA_LISTA = '/back-office/plataforma/locadoras';

const LISTA_VAZIA: Pagina<LocadoraPlataforma> = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 };

const DETALHE_LOCADORA_12: LocadoraPlataformaDetalhe = {
  idEmpresa: 12,
  nomeFantasia: 'Dozeneto Locadora',
  razaoSocial: 'Dozeneto Locadora Ltda',
  cnpj: '12.345.678/0001-90',
  cidade: 'Campinas',
  uf: 'SP',
  ativo: true,
  dataCadastro: '01/11/2026',
  totalVeiculos: 3,
  totalFuncionariosAtivos: 2,
  email: null,
  telefone: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  totalFuncionariosInativos: 0,
  totalClientesAprovados: 0,
  totalReservasAbertas: 0,
  totalLocacoesAbertas: 0,
};

/** Lê o endereço a cada renderização e guarda a sequência das chaves de entrada no histórico. */
function criarSondaEndereco() {
  const sonda = { busca: '', chaves: [] as string[] };
  function Sonda() {
    const local = useLocation();
    sonda.busca = local.search;
    if (sonda.chaves[sonda.chaves.length - 1] !== local.key) sonda.chaves.push(local.key);
    return null;
  }
  return { sonda, Sonda };
}

async function esperarUmTique(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 50));
  });
}

describe('Locadoras: número inválido em ?locadora= sai do endereço sem pedido de detalhe', () => {
  it.each(['3000000000', '007', 'abc'])('?locadora=%s some do endereço, sem detalhe, com uma só mudança de entrada', async (valor) => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    const { sonda, Sonda } = criarSondaEndereco();
    renderizarComoFuncionario(
      <>
        <LocadorasPlataformaPagina />
        <Sonda />
      </>,
      { rota: `${ROTA_LISTA}?locadora=${valor}` },
    );

    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    await waitFor(() => expect(sonda.busca).not.toContain('locadora='));
    await esperarUmTique();
    expect(sonda.chaves.length - 1).toBe(1);
    expect(screen.queryByRole('complementary', { name: 'Detalhes da locadora' })).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/${valor}`)).toHaveLength(0);
  });

  it('?locadora=007 não pede a locadora 7 nem abre o detalhe', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    const { sonda, Sonda } = criarSondaEndereco();
    renderizarComoFuncionario(
      <>
        <LocadorasPlataformaPagina />
        <Sonda />
      </>,
      { rota: `${ROTA_LISTA}?locadora=007` },
    );

    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    await waitFor(() => expect(sonda.busca).not.toContain('locadora='));
    await esperarUmTique();
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/7`)).toHaveLength(0);
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/007`)).toHaveLength(0);
    expect(screen.queryByRole('complementary', { name: 'Detalhes da locadora' })).toBeNull();
  });

  it('?locadora=12 abre o detalhe com os dados da locadora e fica no endereço', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    definirRota('GET', `${CAMINHO_LISTA}/12`, respondeCom(DETALHE_LOCADORA_12));
    const { sonda, Sonda } = criarSondaEndereco();
    renderizarComoFuncionario(
      <>
        <LocadorasPlataformaPagina />
        <Sonda />
      </>,
      { rota: `${ROTA_LISTA}?locadora=12` },
    );

    const gaveta = await screen.findByRole('complementary', { name: 'Detalhes da locadora' });
    // O nome aparece no subtítulo do painel e na linha "Nome fantasia": basta que apareça.
    expect((await within(gaveta).findAllByText(DETALHE_LOCADORA_12.nomeFantasia)).length).toBeGreaterThan(0);
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/12`).length).toBeGreaterThan(0);
    expect(sonda.busca).toContain('locadora=12');
  });
});

describe('Locadoras em modo estrito: ?locadora= inválido sai do endereço sem detalhe', () => {
  it('?locadora=007 sai do endereço, há de 1 a 2 trocas, nenhuma depois de 50 ms e nenhum detalhe é pedido', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA_VAZIA));
    const { sonda, Sonda } = criarSondaEndereco();
    renderizarComoFuncionario(
      <StrictMode>
        <LocadorasPlataformaPagina />
        <Sonda />
      </StrictMode>,
      { rota: `${ROTA_LISTA}?locadora=007` },
    );

    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    await waitFor(() => expect(sonda.busca).not.toContain('locadora='));
    await esperarUmTique();
    const trocas = sonda.chaves.length - 1;
    await esperarUmTique();

    expect(sonda.busca).not.toContain('locadora=');
    expect(sonda.chaves.length - 1).toBe(trocas);
    expect(trocas).toBeGreaterThanOrEqual(1);
    expect(trocas).toBeLessThanOrEqual(2);
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/007`)).toHaveLength(0);
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/7`)).toHaveLength(0);
    expect(screen.queryByRole('complementary', { name: 'Detalhes da locadora' })).toBeNull();
  });
});
