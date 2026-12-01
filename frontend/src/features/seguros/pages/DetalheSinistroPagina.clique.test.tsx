// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostaAdiada,
  respostasEmSequencia,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_CONFLITO } from '@/lib/mensagens';
import {
  SINISTRO_BOTAO_ATUALIZAR_ETAPA,
  SINISTRO_ENCERRADO,
  SINISTRO_JANELA_CONFIRMAR,
  SINISTRO_JANELA_OBSERVACAO,
  SINISTRO_JANELA_TITULO,
  SINISTRO_SUCESSO_ETAPA,
} from '@/lib/mensagensSinistro';
import type { RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';
import type { StatusSinistro } from '@/types/enums';
import DetalheSinistroPagina from './DetalheSinistroPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const ID_SINISTRO = 7;
const CAMINHO_SINISTRO = `/api/sinistros/${ID_SINISTRO}`;
const CAMINHO_HISTORICO = `${CAMINHO_SINISTRO}/historico`;
const CAMINHO_STATUS = `${CAMINHO_SINISTRO}/status`;
const ROTA = `/back-office/seguros/sinistros/${ID_SINISTRO}`;
const PADRAO_ROTA = '/back-office/seguros/sinistros/:sinistroId';

function sinistroEm(status: StatusSinistro): Sinistro {
  return {
    idSinistro: ID_SINISTRO,
    idVeiculo: 3,
    placaVeiculo: 'ABC1D23',
    marcaVeiculo: 'Fiat',
    modeloVeiculo: 'Argo',
    nomeClienteLocacao: null,
    idSeguro: null,
    numeroApolice: null,
    seguradora: null,
    idLocacao: null,
    dataOcorrencia: '2026-11-10',
    dataOcorrenciaStr: '10/11/2026',
    tipo: 'COLISAO',
    descricao: null,
    valorPrejuizo: null,
    valorPrejuizoStr: '',
    status,
    protocoloSeguradora: null,
    dataAbertura: '2026-11-11T10:00:00',
    dataAberturaStr: '11/11/2026',
    avisoSeguradora: null,
  };
}

const historicoVazio: RegistroHistoricoSinistro[] = [];

/** Abre a janela pelo botão da página e digita a observação. */
async function abrirJanelaComObservacao(texto: string): Promise<UserEvent> {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA }));
  await user.type(screen.getByLabelText(SINISTRO_JANELA_OBSERVACAO), texto);
  return user;
}

function janela(): HTMLElement {
  return screen.getByRole('dialog', { name: SINISTRO_JANELA_TITULO });
}

describe('DetalheSinistroPagina (tela 07) em clique', () => {
  it('409 com etapas restantes: o erro aparece dentro da janela, que segue aberta com a observação', async () => {
    definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm('EM_ANALISE')));
    definirRota('GET', CAMINHO_HISTORICO, respondeCom(historicoVazio));
    definirRota('PATCH', CAMINHO_STATUS, falhaCom(409, MENSAGEM_CONFLITO));
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });
    const user = await abrirJanelaComObservacao('Vistoria concluída');

    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CONFIRMAR }));

    await waitFor(() => expect(within(janela()).getByRole('alert')).toBeTruthy());
    expect(within(within(janela()).getByRole('alert')).getByText(MENSAGEM_CONFLITO)).toBeTruthy();
    expect(janela()).toBeTruthy();
    expect((screen.getByLabelText(SINISTRO_JANELA_OBSERVACAO) as HTMLTextAreaElement).value).toBe('Vistoria concluída');
    expect(screen.queryAllByText(MENSAGEM_CONFLITO)).toHaveLength(1);
  });

  it('outra pessoa encerrou o sinistro: a janela some e o erro vira aviso uma vez só', async () => {
    definirRota(
      'GET',
      CAMINHO_SINISTRO,
      respostasEmSequencia(respondeCom(sinistroEm('EM_ANALISE')), respondeCom(sinistroEm('ENCERRADO'))),
    );
    definirRota('GET', CAMINHO_HISTORICO, respondeCom(historicoVazio));
    definirRota('PATCH', CAMINHO_STATUS, falhaCom(409, MENSAGEM_CONFLITO));
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });
    const user = await abrirJanelaComObservacao('Aprovado pelo perito');

    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CONFIRMAR }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: SINISTRO_JANELA_TITULO })).toBeNull());
    expect(await screen.findByText(SINISTRO_ENCERRADO)).toBeTruthy();
    expect(screen.queryAllByText(MENSAGEM_CONFLITO)).toHaveLength(1);
    expect(screen.getAllByRole('alert').some((alerta) => alerta.textContent?.includes(MENSAGEM_CONFLITO) === true)).toBe(true);
  });

  it('fechar e abrir de novo não traz o erro antigo nem gera aviso', async () => {
    definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm('EM_ANALISE')));
    definirRota('GET', CAMINHO_HISTORICO, respondeCom(historicoVazio));
    definirRota('PATCH', CAMINHO_STATUS, falhaCom(409, MENSAGEM_CONFLITO));
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });
    const user = await abrirJanelaComObservacao('Teste de reabertura');
    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CONFIRMAR }));
    await waitFor(() => expect(within(janela()).getByRole('alert')).toBeTruthy());

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog', { name: SINISTRO_JANELA_TITULO })).toBeNull();
    await user.click(await screen.findByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA }));

    expect(janela()).toBeTruthy();
    expect(within(janela()).queryByRole('alert')).toBeNull();
    expect(screen.queryAllByText(MENSAGEM_CONFLITO)).toHaveLength(0);
  });

  it('no sucesso, a janela fecha só depois que a linha do tempo atualizada chega', async () => {
    const historicoAtualizado = respostaAdiada();
    definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm('EM_ANALISE')));
    definirRota('GET', CAMINHO_HISTORICO, respostasEmSequencia(respondeCom(historicoVazio), historicoAtualizado.resposta));
    definirRota('PATCH', CAMINHO_STATUS, respondeCom(sinistroEm('APROVADO')));
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });
    const user = await abrirJanelaComObservacao('Aprovado');

    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CONFIRMAR }));

    await waitFor(() => expect(chamadasDe('GET', CAMINHO_HISTORICO)).toHaveLength(2));
    expect(janela()).toBeTruthy();
    historicoAtualizado.liberar([]);

    await waitFor(() => expect(screen.queryByRole('dialog', { name: SINISTRO_JANELA_TITULO })).toBeNull());
    expect(await screen.findByText(SINISTRO_SUCESSO_ETAPA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_STATUS)).toHaveLength(1);
  });

  it.each<{ status: StatusSinistro; aparece: boolean }>([
    { status: 'EM_ANALISE', aparece: false },
    { status: 'ENCERRADO', aparece: true },
  ])('a frase de encerrado aparece só no status ENCERRADO (status $status)', async ({ status, aparece }) => {
    definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm(status)));
    definirRota('GET', CAMINHO_HISTORICO, respondeCom(historicoVazio));
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });

    await screen.findByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA });
    // Encerrado não tem próxima etapa: o botão de atualizar fica desligado e a frase aparece.
    const botao = screen.getByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA });
    expect(botao.hasAttribute('disabled')).toBe(aparece);
    expect(screen.queryByText(SINISTRO_ENCERRADO) !== null).toBe(aparece);
  });

  it('durante o envio, X, Esc e clique no fundo não fecham a janela da página', async () => {
    const pendente = respostaAdiada();
    definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm('EM_ANALISE')));
    definirRota('GET', CAMINHO_HISTORICO, respondeCom(historicoVazio));
    definirRota('PATCH', CAMINHO_STATUS, pendente.resposta);
    renderizarComoFuncionario(<DetalheSinistroPagina />, { rota: ROTA, padraoRota: PADRAO_ROTA });
    const user = await abrirJanelaComObservacao('Em envio');

    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CONFIRMAR }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fechar' }).hasAttribute('disabled')).toBe(true));
    fireEvent(janela(), new Event('cancel', { cancelable: true }));
    fireEvent.click(janela());

    expect(janela()).toBeTruthy();
    pendente.liberar(sinistroEm('APROVADO'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: SINISTRO_JANELA_TITULO })).toBeNull());
  });
});
