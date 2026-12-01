// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { generatePath } from 'react-router-dom';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_VEICULO_APOIO_LEITURA,
  MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO,
  MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA,
  MENSAGEM_VEICULO_TITULO_EDITAR,
  MENSAGEM_VEICULO_TITULO_LEITURA,
  MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL,
  MENSAGEM_VEICULO_ROTULO_STATUS_INICIAL,
  MENSAGEM_VEICULO_STATUS_INICIAL_DISPONIVEL,
} from '@/lib/mensagensVeiculos';
import {
  MENSAGEM_FOTOS_ADICIONAR_MAIS,
  MENSAGEM_FOTOS_ZONA_ROTULO,
  mensagemFotoLimiteAtingido,
  mensagemFotoRemoverNumero,
} from '@/lib/mensagensFotosVeiculo';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { FotoDoVeiculo } from '@/types/fotosVeiculo';
import type { VeiculoRetorno } from '@/types/veiculos';
import CadastroVeiculoPagina from './CadastroVeiculoPagina';

// A rede é trocada pela API de mentira: a página e os hooks de verdade rodam.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VEICULO = '/api/veiculos/7';
const CAMINHO_FOTOS = '/api/veiculos/7/fotos';
const CAMINHO_CATEGORIAS = '/api/categorias';
const CAMINHO_NOVO = '/api/veiculos';

const VEICULO: VeiculoRetorno = {
  idVeiculo: 7,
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

/** Campos do formulário do veículo (incluindo os que ficam dentro do fieldset). */
function camposDoFormulario(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('form input, form select, form textarea'));
}

/** Prepara as respostas da edição do veículo 7 (dados, fotos e categorias). */
function prepararEdicao(): void {
  definirRota('GET', CAMINHO_VEICULO, respondeCom(VEICULO));
  definirRota('GET', CAMINHO_FOTOS, respondeCom([FOTO]));
  definirRota(
    'GET',
    CAMINHO_CATEGORIAS,
    respondeCom({
      itens: [{ idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Econômico', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' }],
      total: 1,
      pagina: 1,
      tamanhoPagina: 20,
    }),
  );
}

/** Abre a edição do veículo 7 como o cargo pedido. */
function abrirEdicao(cargo: CargoFuncionario) {
  return renderizarComoFuncionario(<CadastroVeiculoPagina />, {
    cargo,
    rota: generatePath(CAMINHOS.frotaEditarVeiculo, { idVeiculo: '7' }),
    padraoRota: CAMINHOS.frotaEditarVeiculo,
  });
}

/** Chamadas de escrita feitas nesta tela (PUT, POST e DELETE sobre o veículo e as fotos). */
function escritasFeitas(): number {
  return (
    chamadasDe('PUT', CAMINHO_VEICULO).length +
    chamadasDe('POST', CAMINHO_FOTOS).length +
    chamadasDe('DELETE', `${CAMINHO_FOTOS}/1`).length +
    chamadasDe('POST', CAMINHO_NOVO).length
  );
}

describe('CadastroVeiculoPagina em modo leitura (lote 4): quem não cadastra nem edita', () => {
  it('ATENDENTE abre a edição em modo leitura: título e apoio de consulta, e todos os campos desabilitados', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    expect(await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_VEICULO_APOIO_LEITURA)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: MENSAGEM_VEICULO_TITULO_EDITAR })).toBeNull();

    const campos = await waitFor(() => {
      const lista = camposDoFormulario();
      expect(lista.length).toBeGreaterThan(0);
      return lista;
    });
    for (const campo of campos) {
      expect(campo.matches(':disabled'), campo.outerHTML.slice(0, 80)).toBe(true);
    }
  });

  it('modo leitura: o campo de status mostra o status ATUAL do veículo ("Status Atual"), não "Disponível" fixo', async () => {
    prepararEdicao();
    definirRota('GET', CAMINHO_VEICULO, respondeCom({ ...VEICULO, status: 'MANUTENCAO' }));
    abrirEdicao('ATENDENTE');

    await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 });
    const campo = (await screen.findByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL)) as HTMLSelectElement;
    expect(campo.selectedOptions[0]?.textContent).toBe('Em manutenção');
    expect(screen.queryByText(MENSAGEM_VEICULO_STATUS_INICIAL_DISPONIVEL)).toBeNull();
    expect(screen.queryByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_INICIAL)).toBeNull();
  });

  it('modo leitura: sem "Salvar Alterações", só o botão de voltar', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    expect(await screen.findByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO })).toBeNull();
  });

  it('modo leitura: sem seletor de arquivo, sem adicionar foto e sem remover; as fotos seguem listadas', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 });
    expect(await screen.findByRole('img', { name: /Foto do veículo/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_FOTOS_ZONA_ROTULO })).toBeNull();
    expect(screen.queryByRole('button', { name: MENSAGEM_FOTOS_ADICIONAR_MAIS })).toBeNull();
    expect(screen.queryByRole('button', { name: mensagemFotoRemoverNumero(1) })).toBeNull();
    // Nem desenhado: fora da árvore de acessibilidade, como um seletor que não existe para quem só consulta.
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('edição com gestor de frota: o seletor de arquivo continua na tela e habilitado, com o título de edição', async () => {
    prepararEdicao();
    abrirEdicao('GESTOR_FROTA');

    expect(await screen.findByRole('img', { name: /Foto do veículo/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: MENSAGEM_VEICULO_TITULO_EDITAR, level: 1 })).toBeTruthy();
    const entrada = document.querySelector<HTMLInputElement>('input[type="file"]');
    expect(entrada).not.toBeNull();
    expect(entrada?.disabled).toBe(false);
    await waitFor(() => expect(document.title).toContain(MENSAGEM_VEICULO_TITULO_EDITAR));
  });

  it('modo leitura: disparar o envio do formulário não faz nenhuma chamada de escrita (prova da guarda de aoEnviar)', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    await screen.findByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL);
    const formulario = document.querySelector('form');
    expect(formulario).not.toBeNull();
    fireEvent.submit(formulario as HTMLFormElement);
    // O envio passa pela validação (só promessas, sem temporizador) antes de qualquer chamada: uma volta do laço de
    // eventos esvazia a fila pendente, então a conferência não depende de quanto a máquina demora.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
    expect(escritasFeitas()).toBe(0);
  });

  it('modo leitura com 15 fotos: não aparece o aviso "Limite de 15 fotos atingido. Remova uma foto..." (texto que manda agir)', async () => {
    const quinze: FotoDoVeiculo[] = Array.from({ length: 15 }, (_, indice) => ({
      ...FOTO,
      idVeiculoFoto: indice + 1,
      ordem: indice + 1,
      url: `https://arquivos.exemplo/foto-${indice + 1}.jpg`,
    }));
    prepararEdicao();
    definirRota('GET', CAMINHO_FOTOS, respondeCom(quinze));
    abrirEdicao('ATENDENTE');

    await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 });
    expect(await screen.findAllByRole('img', { name: /Foto do veículo/ })).toHaveLength(15);
    expect(screen.queryByText(mensagemFotoLimiteAtingido(15))).toBeNull();
    expect(screen.queryByText(/Remova uma foto/)).toBeNull();
  });

  it('modo leitura: as cores não parecem clicáveis (sem cursor de mão e sem hover); na edição do gestor seguem clicáveis', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    const grupo = await screen.findByRole('radiogroup');
    const cores = Array.from(grupo.querySelectorAll('label'));
    expect(cores.length).toBeGreaterThan(0);
    for (const cor of cores) {
      expect(cor.className).not.toContain('cursor-pointer');
      expect(cor.className).not.toContain('hover:');
    }
  });

  it('edição com gestor: as cores seguem com cursor de mão (a mudança é só do modo leitura)', async () => {
    prepararEdicao();
    abrirEdicao('GESTOR_FROTA');

    const grupo = await screen.findByRole('radiogroup');
    const primeira = grupo.querySelector('label');
    expect(primeira?.className).toContain('cursor-pointer');
  });

  it('modo leitura: a aba do navegador mostra o título de consulta, não "Editar Veículo"', async () => {
    prepararEdicao();
    abrirEdicao('ATENDENTE');

    await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 });
    await waitFor(() => expect(document.title).toContain(MENSAGEM_VEICULO_TITULO_LEITURA));
    expect(document.title).not.toContain(MENSAGEM_VEICULO_TITULO_EDITAR);
  });

  it('modo leitura não faz nenhuma chamada de escrita (PUT, POST ou DELETE), nem ao voltar', async () => {
    prepararEdicao();
    const tela = abrirEdicao('ATENDENTE');
    const user = userEvent.setup();

    await screen.findByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA });
    await user.click(screen.getByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA }));

    expect(escritasFeitas()).toBe(0);
    expect(chamadasDe('GET', CAMINHO_VEICULO).length).toBeGreaterThan(0);
    expect(tela.caminhoAtual()).toBe(CAMINHOS.frota);
  });

  it.each(['VENDEDOR', 'FINANCEIRO', 'ADMINISTRATIVO'] as const)('%s também abre o veículo em modo leitura', async (cargo) => {
    prepararEdicao();
    abrirEdicao(cargo);

    expect(await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_LEITURA, level: 1 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO })).toBeNull();
  });
});

describe('CadastroVeiculoPagina na edição: quem cadastra e edita (GESTOR_FROTA e ADMINISTRADOR) vê tudo como antes', () => {
  it.each(['GESTOR_FROTA', 'ADMINISTRADOR'] as const)(
    '%s: título de edição, "Salvar Alterações", campos habilitados, adicionar e remover foto',
    async (cargo) => {
      prepararEdicao();
      abrirEdicao(cargo);

      expect(await screen.findByRole('heading', { name: MENSAGEM_VEICULO_TITULO_EDITAR, level: 1 })).toBeTruthy();
      // O título aparece antes dos dados (cabeçalho de carregamento): espera o botão de salvar, que só existe com os dados.
      expect(await screen.findByRole('button', { name: MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO })).toBeTruthy();
      expect(screen.queryByRole('button', { name: MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA })).toBeNull();
      // Quem cadastra e edita vê o status inicial de entrada, e não o status atual (que é só da leitura).
      expect(await screen.findByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_INICIAL)).toBeTruthy();
      expect(screen.queryByLabelText(MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL)).toBeNull();
      expect(await screen.findByRole('button', { name: mensagemFotoRemoverNumero(1) })).toBeTruthy();
      expect(await screen.findByRole('button', { name: MENSAGEM_FOTOS_ADICIONAR_MAIS })).toBeTruthy();
      const campos = await waitFor(() => {
        const lista = camposDoFormulario();
        expect(lista.length).toBeGreaterThan(0);
        return lista;
      });
      // "Status inicial" fica desabilitado na edição desde antes (o status muda só pelo menu da frota): não é o modo leitura.
      for (const campo of campos.filter((item) => item.getAttribute('name') !== 'statusInicial')) {
        expect(campo.matches(':disabled'), campo.outerHTML.slice(0, 80)).toBe(false);
      }
    },
  );
});
