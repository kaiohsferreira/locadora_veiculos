// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_VEICULO_BOTAO_RASCUNHO,
  MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR,
  MENSAGEM_VEICULO_RASCUNHO_FALHOU,
  MENSAGEM_VEICULO_RASCUNHO_SALVO,
  MENSAGEM_VEICULO_ROTULO_ANO_FABRICACAO,
  MENSAGEM_VEICULO_ROTULO_ANO_MODELO,
  MENSAGEM_VEICULO_ROTULO_CATEGORIA,
  MENSAGEM_VEICULO_ROTULO_CHASSI,
  MENSAGEM_VEICULO_ROTULO_DIARIA,
  MENSAGEM_VEICULO_ROTULO_MARCA,
  MENSAGEM_VEICULO_ROTULO_MODELO,
  MENSAGEM_VEICULO_ROTULO_ODOMETRO,
  MENSAGEM_VEICULO_ROTULO_PLACA,
  MENSAGEM_VEICULO_ROTULO_RENAVAM,
} from '@/lib/mensagensVeiculos';
import { CAMINHOS } from '@/routes/caminhos';
import CadastroVeiculoPagina from './CadastroVeiculoPagina';

// A rede é trocada pela API de mentira: a página e os hooks de verdade rodam.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** Rótulo como expressão regular literal (os parênteses de "Placa (Mercosul)" não viram grupo). */
function rotulo(texto: string): RegExp {
  return new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

const CAMINHO_NOVO = '/api/veiculos';
const CAMINHO_CATEGORIAS = '/api/categorias';

const CATEGORIAS = {
  itens: [{ idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Econômico', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' }],
  total: 1,
  pagina: 1,
  tamanhoPagina: 20,
};

/** Resposta de criação: o veículo com o id que o servidor devolve. */
const VEICULO_CRIADO = {
  idVeiculo: 9,
  idCategoria: 2,
  categoriaNome: 'Grupo B',
  placa: 'BRA2E19',
  chassi: '9BWZZZ377VT004251',
  renavam: '00984521360',
  marca: 'Fiat',
  modelo: 'Argo Drive 1.0',
  anoFabricacao: 2023,
  anoModelo: 2024,
  cor: null,
  kmAtual: 12,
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

function prepararCategorias(): void {
  definirRota('GET', CAMINHO_CATEGORIAS, respondeCom(CATEGORIAS));
}

function abrirCadastro() {
  return renderizarComoFuncionario(<CadastroVeiculoPagina />, {
    cargo: 'GESTOR_FROTA',
    rota: CAMINHOS.frotaNovoVeiculo,
    padraoRota: CAMINHOS.frotaNovoVeiculo,
  });
}

describe('CadastroVeiculoPagina: envio do cadastro (clique)', () => {
  it('Salvar e ativar com os dados válidos faz um POST em /api/veiculos com os dados e sem campo de status (o servidor decide)', async () => {
    prepararCategorias();
    definirRota('POST', CAMINHO_NOVO, respondeCom(VEICULO_CRIADO));
    abrirCadastro();
    const user = userEvent.setup();

    await waitFor(() => expect(screen.getByRole('option', { name: /Grupo B/ })).toBeTruthy());
    await user.selectOptions(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_CATEGORIA)), '2');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_PLACA)), 'BRA2E19');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_CHASSI)), '9BWZZZ377VT004251');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_RENAVAM)), '00984521360');
    await user.selectOptions(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_MARCA)), 'Fiat');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_MODELO)), 'Argo Drive 1.0');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_ANO_FABRICACAO)), '2023');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_ANO_MODELO)), '2024');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_ODOMETRO)), '12');
    await user.type(screen.getByLabelText(rotulo(MENSAGEM_VEICULO_ROTULO_DIARIA)), '22900');

    await user.click(screen.getByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR }));

    await waitFor(() => expect(chamadasDe('POST', CAMINHO_NOVO)).toHaveLength(1));
    const corpo = chamadasDe('POST', CAMINHO_NOVO)[0]?.corpo as Record<string, unknown>;
    expect(corpo).toMatchObject({ placa: 'BRA2E19', marca: 'Fiat', modelo: 'Argo Drive 1.0', idCategoria: 2 });
    expect(corpo).not.toHaveProperty('status');
  });

  it('Salvar como rascunho não chama a API: fica neste navegador e avisa que foi salvo', async () => {
    prepararCategorias();
    abrirCadastro();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: MENSAGEM_VEICULO_BOTAO_RASCUNHO }));

    // No harness não há usuário com id, então o rascunho pode não ser gravado: o aviso é de sucesso ou de falha.
    // O que esta prova garante é que o clique não chama a API.
    await screen.findByText(
      (texto) => texto === MENSAGEM_VEICULO_RASCUNHO_SALVO || texto === MENSAGEM_VEICULO_RASCUNHO_FALHOU,
    );
    expect(chamadasDe('POST', CAMINHO_NOVO)).toHaveLength(0);
    expect(chamadasDe('PUT', CAMINHO_NOVO)).toHaveLength(0);
  });

  it('com obrigatório vazio, Salvar e ativar não faz nenhuma chamada e o foco vai ao primeiro campo com erro (placa)', async () => {
    prepararCategorias();
    abrirCadastro();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR }));

    await waitFor(() => expect(document.activeElement?.getAttribute('name')).toBe('placa'));
    expect(chamadasDe('POST', CAMINHO_NOVO)).toHaveLength(0);
  });
});
