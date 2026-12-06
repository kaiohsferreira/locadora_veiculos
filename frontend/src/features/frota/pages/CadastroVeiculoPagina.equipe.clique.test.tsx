// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { generatePath } from 'react-router-dom';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import {
  MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO,
  MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA,
  MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL,
  MENSAGEM_VEICULO_TITULO_LEITURA,
} from '@/lib/mensagensVeiculos';
import { CAMINHOS } from '@/routes/caminhos';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { FotoDoVeiculo } from '@/types/fotosVeiculo';
import type { VeiculoRetorno } from '@/types/veiculos';
import CadastroVeiculoPagina from './CadastroVeiculoPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VEICULO = '/api/veiculos/7';
const CAMINHO_FOTOS = '/api/veiculos/7/fotos';

const VEICULO: VeiculoRetorno = {
  idVeiculo: 7,
  idLocadora: 3,
  idCategoria: 2,
  categoriaNome: 'Grupo B',
  placa: 'BRA2E19',
  chassi: '9BD1237A8P8491021',
  renavam: '00984521360',
  marca: 'Fiat',
  modelo: 'Argo Drive 1.0',
  anoFabricacao: 2023,
  anoModelo: 2024,
  cor: 'Prata',
  kmAtual: 24850,
  valorDiaria: 229,
  valorDiariaStr: 'R$ 229,00',
  valorVenda: null,
  valorVendaStr: '',
  status: 'DISPONIVEL',
  dataAquisicao: null,
  dataAquisicaoStr: '',
  fornecedor: null,
  numeroNotaFiscalCompra: null,
  locadoraNomeFantasia: 'Rota Sul',
  locadoraCidade: 'Campinas',
  locadoraUf: 'SP',
  fotoCapa: null,
  erroFotoCapa: null,
};

const FOTO: FotoDoVeiculo = {
  idVeiculoFoto: 1,
  ordem: 1,
  url: 'https://arquivos.exemplo/foto-1.jpg',
  urlMiniatura: null,
  expiraEm: '2026-12-01T12:00:00Z',
  erroFoto: null,
};

function prepararEdicao(): void {
  definirRota('GET', CAMINHO_VEICULO, respondeCom(VEICULO));
  definirRota('GET', CAMINHO_FOTOS, respondeCom([FOTO]));
  definirRota(
    'GET',
    '/api/categorias',
    respondeCom({
      itens: [{ idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Econômico', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' }],
      total: 1,
      pagina: 1,
      tamanhoPagina: 20,
    }),
  );
}

/** Sessão da equipe da plataforma (ADMINISTRADOR com a flag): por dentro do render de teste. */
function sessaoEquipe(): AutenticacaoContextoValor {
  return {
    usuario: {
      nome: 'Equipe Autovia',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaNomeFantasia: 'Plataforma',
      equipeSuporteAutovia: true,
    },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function abrirEdicaoComoEquipe(): ResultadoRenderizacao {
  const ui: ReactElement = (
    <AutenticacaoContexto.Provider value={sessaoEquipe()}>
      <CadastroVeiculoPagina />
    </AutenticacaoContexto.Provider>
  );
  return renderizarComoFuncionario(ui, {
    cargo: 'ADMINISTRADOR',
    rota: generatePath(CAMINHOS.frotaEditarVeiculo, { idVeiculo: '7' }),
    padraoRota: CAMINHOS.frotaEditarVeiculo,
  });
}

/** Qualquer chamada de escrita sobre o veículo ou as fotos. */
function escritasFeitas(): number {
  return (
    chamadasDe('PUT', CAMINHO_VEICULO).length +
    chamadasDe('POST', CAMINHO_FOTOS).length +
    chamadasDe('DELETE', `${CAMINHO_FOTOS}/1`).length +
    chamadasDe('POST', '/api/veiculos').length +
    chamadasDe('PATCH', `${CAMINHO_VEICULO}/status`).length
  );
}

describe('Edição do veículo para a equipe da plataforma: sempre em modo leitura', () => {
  it('mesmo sendo ADMINISTRADOR, a equipe abre a edição em leitura: título de consulta e sem "Salvar Alterações"', async () => {
    prepararEdicao();
    abrirEdicaoComoEquipe();

    expect(await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 })).toBeTruthy();
    expect(await screen.findByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO })).toBeNull();
  });

  it('a equipe não tem seletor de arquivo nem botão de remover foto', async () => {
    prepararEdicao();
    abrirEdicaoComoEquipe();

    expect(await screen.findByRole('img', { name: /Foto do veículo/ })).toBeTruthy();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remover imagem 1' })).toBeNull();
  });

  it('disparar o envio do formulário não faz nenhuma escrita (PUT, POST, DELETE ou PATCH de status)', async () => {
    prepararEdicao();
    abrirEdicaoComoEquipe();

    await screen.findByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL);
    const formulario = document.querySelector('form');
    expect(formulario).not.toBeNull();
    fireEvent.submit(formulario as HTMLFormElement);
    // Uma volta do laço de eventos basta: o envio passa só por promessas antes de qualquer chamada.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
    expect(escritasFeitas()).toBe(0);
  });

  it('voltar da leitura não faz escrita e leva de volta à frota', async () => {
    prepararEdicao();
    const tela = abrirEdicaoComoEquipe();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA }));

    expect(escritasFeitas()).toBe(0);
    expect(tela.caminhoAtual()).toBe(CAMINHOS.frota);
  });
});
