// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { definirRota, falhaCom, respondeCom, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_PLATAFORMA_ACAO_REATIVAR, MENSAGEM_PLATAFORMA_TITULO_LOCADORAS } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const CAMINHO_VISAO_GERAL = '/api/plataforma/visao-geral';
const CAMINHO_DETALHE_1 = `${CAMINHO_LISTA}/1`;
const CAMINHO_DETALHE_2 = `${CAMINHO_LISTA}/2`;
const CAMINHO_SITUACAO_1 = `${CAMINHO_LISTA}/1/situacao`;
const CAMINHO_SITUACAO_2 = `${CAMINHO_LISTA}/2/situacao`;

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

const DETALHE_ATLAS: LocadoraPlataformaDetalhe = {
  ...ATLAS,
  email: 'contato@atlas.example',
  telefone: '1930000000',
  cep: '13010000',
  logradouro: 'Rua A',
  numero: '100',
  complemento: null,
  bairro: 'Centro',
  totalFuncionariosInativos: 2,
  totalClientesAprovados: 30,
  totalReservasAbertas: 0,
  totalLocacoesAbertas: 0,
};

const DETALHE_ORION: LocadoraPlataformaDetalhe = {
  ...ORION,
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

const LISTA: Pagina<LocadoraPlataforma> = { itens: [ATLAS, ORION], total: 2, pagina: 1, tamanhoPagina: 20 };

/** Bloco "Agora" da visão geral (só os dois campos que o cabeçalho lê). */
function visaoAgora(locadorasAtivas: number, locadorasDesativadas: number): { agora: Record<string, number> } {
  return { agora: { locadorasAtivas, locadorasDesativadas } };
}

/** Texto do cabeçalho ao lado do total ("locadoras, 11 ativas" ou "locadora, 1 ativa"). */
const TEXTO_CABECALHO = (ativas: number, locadoras: number) =>
  `${locadoras === 1 ? 'locadora' : 'locadoras'}, ${ativas === 1 ? '1 ativa' : `${ativas} ativas`}`;

function painelDeDetalhe(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Detalhes da locadora' });
}

describe('cabeçalho de locadoras: a contagem acompanha desativar e reativar', () => {
  it('desativar: o total fica e as ativas caem de 12 para 11 (a releitura da visão geral é invalidada)', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    // Primeira leitura (abertura) e a releitura depois da desativação.
    definirRota('GET', CAMINHO_VISAO_GERAL, respostasEmSequencia(respondeCom(visaoAgora(12, 2)), respondeCom(visaoAgora(11, 3))));
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();

    expect(await screen.findByText(TEXTO_CABECALHO(12, 14))).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' }));
    await within(painelDeDetalhe()).findByText('contato@atlas.example');
    await user.click(within(painelDeDetalhe()).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(/A equipe perde o acesso/);
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(TEXTO_CABECALHO(11, 14))).toBeTruthy();
    expect(screen.queryByText(TEXTO_CABECALHO(12, 14))).toBeNull();
  });

  it('reativar: o total fica e as ativas sobem de 11 para 12', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respostasEmSequencia(respondeCom(visaoAgora(11, 3)), respondeCom(visaoAgora(12, 2))));
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();

    expect(await screen.findByText(TEXTO_CABECALHO(11, 14))).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: 'Detalhes da locadora Orion Rent' }));
    await user.click(await within(painelDeDetalhe()).findByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_REATIVAR }));

    expect(await screen.findByText(TEXTO_CABECALHO(12, 14))).toBeTruthy();
  });

  it('o bloco da contagem fica na ponta direita do cabeçalho, fora da linha do título', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(visaoAgora(12, 2)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    const numero = await screen.findByText('14');
    const titulo = screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS });
    // A linha do título (h1 e selo, quando existe) não contém a contagem: ela é uma ação à direita.
    expect(titulo.parentElement?.contains(numero)).toBe(false);
    expect(numero.closest('h1')).toBeNull();
  });

  it('erro na releitura depois de desativar: a lista segue, o bloco some (sem número antigo) e nada fica undefined', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respostasEmSequencia(respondeCom(visaoAgora(12, 2)), falhaCom(500, 'Erro interno do servidor.')));
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();

    await screen.findByText(TEXTO_CABECALHO(12, 14));
    await user.click(await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' }));
    await within(painelDeDetalhe()).findByText('contato@atlas.example');
    await user.click(within(painelDeDetalhe()).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(/A equipe perde o acesso/);
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS })).toBeTruthy();
    // A releitura falhou: o bloco some por inteiro (nem o 12 antigo, nem "undefined").
    await vi.waitFor(() => expect(screen.queryByText(TEXTO_CABECALHO(12, 14))).toBeNull());
    expect(screen.queryByText(/undefined|NaN/)).toBeNull();
  });
});
