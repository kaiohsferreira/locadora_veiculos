// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigate } from 'react-router-dom';
import { chamadasDe, definirRota } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const ROTA_LISTA = '/back-office/plataforma/locadoras';
/** Entrada anterior à tela no histórico: Voltar a leva para cá quando a tela não tem outra entrada antes. */
const ROTA_ANTERIOR = '/teste-anterior';

const ATLAS: LocadoraPlataforma = {
  idEmpresa: 1,
  nomeFantasia: 'Atlas Locadora',
  razaoSocial: 'Atlas Veículos Ltda',
  cnpj: '12.345.678/0001-90',
  cidade: 'Campinas',
  uf: 'SP',
  ativo: true,
  dataCadastro: '01/11/2026 14:32',
  totalVeiculos: 12,
  totalFuncionariosAtivos: 4,
};

const ORION: LocadoraPlataforma = {
  idEmpresa: 2,
  nomeFantasia: 'Orion Rent',
  razaoSocial: 'Orion Locações ME',
  cnpj: '98.765.432/0001-10',
  cidade: 'Sorocaba',
  uf: 'SP',
  ativo: false,
  dataCadastro: '15/10/2026',
  totalVeiculos: 3,
  totalFuncionariosAtivos: 1,
};

/** A lista responde pela situação pedida: ATIVAS só Atlas, DESATIVADAS só Orion, TODAS as duas. */
function prepararListaPorSituacao(): void {
  definirRota('GET', CAMINHO_LISTA, (chamada) => {
    const situacao = (chamada.parametros as { situacao: string }).situacao;
    const itens = situacao === 'ATIVAS' ? [ATLAS] : situacao === 'DESATIVADAS' ? [ORION] : [ATLAS, ORION];
    const pagina: Pagina<LocadoraPlataforma> = { itens, total: itens.length, pagina: 1, tamanhoPagina: 20 };
    return pagina;
  });
}

/** Sonda: a query da URL a cada navegação. */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

/**
 * Controles só do teste (não são da tela): empurram entradas no histórico com o próprio roteador e voltam com `navigate(-1)`.
 * Assim o histórico é de verdade: o Voltar do teste é o Voltar do navegador.
 */
function ControlesDeHistorico() {
  const navegar = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navegar(`${ROTA_LISTA}?situacao=DESATIVADAS`)}>
        Ir para desativadas do teste
      </button>
      <button type="button" onClick={() => navegar(`${ROTA_LISTA}?situacao=DESATIVADAS&locadora=2`)}>
        Abrir gaveta do teste
      </button>
      <button type="button" onClick={() => navegar(-1)}>
        Voltar do teste
      </button>
    </>
  );
}

function renderizarComSonda(rota: string): { buscaUrl: () => string; caminho: () => string } {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <LocadorasPlataformaPagina />
      <ControlesDeHistorico />
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota },
  );
  return { buscaUrl: () => sonda.busca, caminho: resultado.caminhoAtual };
}

describe('tela Locadoras lê ?situacao= do endereço', () => {
  it('?situacao=DESATIVADAS abre filtrada: pede DESATIVADAS e marca o filtro Desativadas', async () => {
    prepararListaPorSituacao();
    renderizarComSonda(`${ROTA_LISTA}?situacao=DESATIVADAS`);

    expect(await screen.findByText('Orion Rent')).toBeTruthy();
    expect(screen.queryByText('Atlas Locadora')).toBeNull();
    expect(screen.getByRole('button', { name: 'Desativadas' }).getAttribute('aria-pressed')).toBe('true');
    expect(chamadasDe('GET', CAMINHO_LISTA)[0].parametros).toMatchObject({ situacao: 'DESATIVADAS' });
  });

  it('valor inválido cai em todas: pede TODAS e mostra as duas locadoras', async () => {
    prepararListaPorSituacao();
    renderizarComSonda(`${ROTA_LISTA}?situacao=XPTO`);

    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
    expect(screen.getByText('Orion Rent')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('true');
    expect(chamadasDe('GET', CAMINHO_LISTA)[0].parametros).toMatchObject({ situacao: 'TODAS' });
  });

  it('trocar o filtro tira o parâmetro situacao do endereço e mantém ?locadora=ID', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(`${ROTA_LISTA}?situacao=DESATIVADAS&locadora=2`);
    const user = userEvent.setup();
    await screen.findByText('Orion Rent');

    await user.click(screen.getByRole('button', { name: 'Ativas' }));

    await waitFor(() => expect(tela.buscaUrl()).toBe('?locadora=2'));
    expect(screen.getByRole('button', { name: 'Ativas' }).getAttribute('aria-pressed')).toBe('true');
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'ATIVAS' });
  });

  it('sem situacao na URL, trocar o filtro não mexe no endereço', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(ROTA_LISTA);
    const user = userEvent.setup();
    await screen.findByText('Atlas Locadora');

    await user.click(screen.getByRole('button', { name: 'Desativadas' }));

    await screen.findByText('Orion Rent');
    expect(tela.buscaUrl()).toBe('');
  });

  it('caso A: trocar o filtro não cria entrada no histórico; Voltar sai da tela e não deixa endereço e tela em contradição', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(ROTA_ANTERIOR);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Ir para desativadas do teste' }));
    expect(await screen.findByText('Orion Rent')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ativas' }));
    await screen.findByText('Atlas Locadora');
    expect(tela.buscaUrl()).toBe('');

    await user.click(screen.getByRole('button', { name: 'Voltar do teste' }));

    await waitFor(() => expect(tela.caminho()).toBe(ROTA_ANTERIOR));
  });

  it('caso B: Voltar para uma entrada com situacao=DESATIVADAS faz a tela seguir o endereço (filtro Desativadas e consulta DESATIVADAS)', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(`${ROTA_LISTA}?situacao=DESATIVADAS`);
    const user = userEvent.setup();
    await screen.findByText('Orion Rent');

    await user.click(screen.getByRole('button', { name: 'Abrir gaveta do teste' }));
    const gaveta = await screen.findByRole('complementary', { name: 'Detalhes da locadora' });
    await user.click(within(gaveta).getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Detalhes da locadora' })).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Ativas' }));
    await screen.findByText('Atlas Locadora');
    expect(tela.buscaUrl()).toBe('');

    await user.click(screen.getByRole('button', { name: 'Voltar do teste' }));

    await waitFor(() => expect(tela.buscaUrl()).toContain('situacao=DESATIVADAS'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Desativadas' }).getAttribute('aria-pressed')).toBe('true'));
    await screen.findByText('Orion Rent');
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'DESATIVADAS' });
  });

  it('parâmetro ausente não mexe no filtro: depois de tirar o parâmetro, o filtro e a consulta continuam em Ativas', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(`${ROTA_LISTA}?situacao=DESATIVADAS`);
    const user = userEvent.setup();
    await screen.findByText('Orion Rent');

    await user.click(screen.getByRole('button', { name: 'Ativas' }));
    await screen.findByText('Atlas Locadora');

    expect(tela.buscaUrl()).toBe('');
    expect(screen.getByRole('button', { name: 'Ativas' }).getAttribute('aria-pressed')).toBe('true');
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'ATIVAS' });
  });

  it('?locadora=ID com situacao=DESATIVADAS abre a gaveta e mantém situacao no endereço e no filtro', async () => {
    prepararListaPorSituacao();
    const tela = renderizarComSonda(`${ROTA_LISTA}?situacao=DESATIVADAS&locadora=2`);

    await screen.findByRole('complementary', { name: 'Detalhes da locadora' });
    expect(tela.buscaUrl()).toBe('?situacao=DESATIVADAS&locadora=2');
    expect(screen.getByRole('button', { name: 'Desativadas' }).getAttribute('aria-pressed')).toBe('true');
  });
});
