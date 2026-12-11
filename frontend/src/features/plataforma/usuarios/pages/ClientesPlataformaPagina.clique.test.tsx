// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import type { ClientePlataforma, RespostaBuscaClientes } from '@/types/plataformaUsuarios';
import {
  MENSAGEM_CLIENTES_CONFIRMAR_TITULO,
  MENSAGEM_CLIENTES_DICA_BUSCA,
  MENSAGEM_CLIENTES_ERRO_BUSCA,
  MENSAGEM_CLIENTES_NENHUMA_LOCADORA,
  MENSAGEM_CLIENTES_ORIENTACAO,
  MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO,
  MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO,
  MENSAGEM_CLIENTES_TITULO,
  MENSAGEM_CLIENTES_VAZIO,
  MENSAGEM_FALHA_CONEXAO,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import ClientesPlataformaPagina from './ClientesPlataformaPagina';
import LayoutUsuariosPlataforma from './LayoutUsuariosPlataforma';
import { CHAVE_PLATAFORMA_CLIENTES } from '../hooks/useUsuariosPlataforma';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** A página de clientes dentro do layout das abas, na rota da aba de clientes. */
function TelaClientes() {
  return (
    <Routes>
      <Route element={<LayoutUsuariosPlataforma />}>
        <Route path={CAMINHOS.plataformaUsuariosClientes} element={<ClientesPlataformaPagina />} />
      </Route>
    </Routes>
  );
}

const CAMINHO_BUSCA = '/api/plataforma/clientes/busca';
const CAMINHO_SITUACAO_ANA = '/api/plataforma/clientes/1/situacao';
const CAMINHO_SITUACAO_BRUNO = '/api/plataforma/clientes/2/situacao';
const EMAIL_ANA = 'ana@cliente.example';
const TEXTO_CONFIRMACAO_ANA =
  'Bloquear Ana Lima? A pessoa não consegue mais entrar nem recuperar a senha, em até 1 minuto. Reservas e locações já existentes não são canceladas. Você pode desbloquear depois.';
const TEXTO_CAMPO_BUSCA = 'Buscar por CPF completo ou e-mail completo';
const TEXTO_BOTAO_BUSCAR = 'Buscar';

const ANA: ClientePlataforma = {
  idCliente: 1,
  nome: 'Ana Lima',
  cpfMascarado: '111.***.***-44',
  email: EMAIL_ANA,
  emailMascarado: false,
  dataCadastro: '02/11/2026',
  vinculosAprovados: 1,
  vinculosPendentes: 0,
  vinculosRecusados: 2,
  ativo: true,
};

const BRUNO: ClientePlataforma = {
  idCliente: 2,
  nome: 'Bruno Alves',
  cpfMascarado: '222.***.***-33',
  email: null,
  emailMascarado: false,
  dataCadastro: '05/11/2026',
  vinculosAprovados: 0,
  vinculosPendentes: 0,
  vinculosRecusados: 0,
  ativo: false,
};

const RESPOSTA_EMAIL: RespostaBuscaClientes = { itens: [ANA], tipoBusca: 'EMAIL' };

const chamadasBusca = () => chamadasDe('POST', CAMINHO_BUSCA);

function titulo(): HTMLElement {
  return screen.getByRole('heading', { level: 1, name: MENSAGEM_CLIENTES_TITULO });
}

function campoBusca(): HTMLElement {
  return screen.getByRole('searchbox', { name: TEXTO_CAMPO_BUSCA });
}

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('clientes da plataforma em clique: busca só por CPF completo ou e-mail completo', () => {
  it('sem busca: só a orientação, nenhuma chamada e nenhuma tabela', async () => {
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });

    expect(await screen.findByText(MENSAGEM_CLIENTES_ORIENTACAO)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    await esperar(150);
    expect(chamadasBusca()).toHaveLength(0);
  });

  it('textos da aba: rótulo do campo, orientação e dica com a frase exata', () => {
    expect(TEXTO_CAMPO_BUSCA).toBe('Buscar por CPF completo ou e-mail completo');
    expect(MENSAGEM_CLIENTES_ORIENTACAO).toBe(
      'Busque um cliente pelo CPF completo ou pelo e-mail completo. Os dados aparecem só depois da busca.',
    );
    expect(MENSAGEM_CLIENTES_DICA_BUSCA).toBe('Digite o CPF completo ou o e-mail completo.');
  });

  it('e-mail completo sai no Enter; o corpo leva só o termo; mostra os dados, o vínculo por situação e a situação', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    expect(await screen.findByText('Ana Lima')).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
    expect(chamadasBusca()[0].corpo).toEqual({ termo: EMAIL_ANA });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('111.***.***-44')).toBeTruthy();
    expect(within(tabela).getByText(EMAIL_ANA)).toBeTruthy();
    expect(within(tabela).getByText('1 aprovada, 2 recusadas')).toBeTruthy();
    expect(within(tabela).getByText('Ativo')).toBeTruthy();
  });

  it.each(['111.222.333-44', '111 222 333 44', '11122233344'])(
    'CPF "%s" (com ou sem máscara) chama o servidor com o termo só no corpo',
    async (digitado) => {
      definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA], tipoBusca: 'CPF' }));
      renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
      const user = userEvent.setup();

      await user.type(campoBusca(), `${digitado}{Enter}`);

      await screen.findByText('Ana Lima');
      expect(chamadasBusca()).toHaveLength(1);
      expect(chamadasBusca()[0].corpo).toEqual({ termo: digitado });
    },
  );

  it('o botão Buscar também envia a busca', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), EMAIL_ANA);
    await user.click(screen.getByRole('button', { name: TEXTO_BOTAO_BUSCAR }));

    expect(await screen.findByText('Ana Lima')).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
  });

  it.each(['Ana', 'Ana Lima', 'José'])(
    'nome "%s" (3 letras ou mais) mostra a dica e NÃO chama o servidor',
    async (nome) => {
      definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
      renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
      const user = userEvent.setup();

      await user.type(campoBusca(), `${nome}{Enter}`);

      expect(await screen.findByText(MENSAGEM_CLIENTES_DICA_BUSCA)).toBeTruthy();
      await esperar(120);
      expect(chamadasBusca()).toHaveLength(0);
    },
  );

  it.each(['ana@', 'ana@cliente', '1234567890', '123/456/789/09'])(
    'termo "%s" (e-mail ou CPF incompleto) mostra a dica e não chama o servidor',
    async (termo) => {
      definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
      renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
      const user = userEvent.setup();

      await user.type(campoBusca(), `${termo}{Enter}`);

      expect(await screen.findByText(MENSAGEM_CLIENTES_DICA_BUSCA)).toBeTruthy();
      await esperar(120);
      expect(chamadasBusca()).toHaveLength(0);
    },
  );

  it('o termo não vai para o endereço, o armazenamento do navegador nem a chave de cache; o resultado some ao sair da tela', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    const tela = renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await screen.findByText('Ana Lima');

    expect(tela.caminhoAtual()).not.toContain(EMAIL_ANA);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    const chaves = JSON.stringify(tela.cliente.getQueryCache().getAll().map((consulta) => consulta.queryKey));
    expect(chaves).not.toContain(EMAIL_ANA);

    tela.unmount();
    await waitFor(() =>
      expect(tela.cliente.getQueryCache().findAll({ queryKey: [CHAVE_PLATAFORMA_CLIENTES] })).toHaveLength(0),
    );
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    expect(await screen.findByText(MENSAGEM_CLIENTES_ORIENTACAO)).toBeTruthy();
    expect(screen.queryByText('Ana Lima')).toBeNull();
  });

  it('busca sem resultado mostra a frase de vazio', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [], tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `inexistente@cliente.example{Enter}`);

    expect(await screen.findByText(MENSAGEM_CLIENTES_VAZIO)).toBeTruthy();
  });

  it('erro da busca mostra a mensagem pronta e Tentar novamente, que refaz a consulta', async () => {
    definirRota('POST', CAMINHO_BUSCA, respostasEmSequencia(falhaCom(0, MENSAGEM_FALHA_CONEXAO), respondeCom(RESPOSTA_EMAIL)));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    expect(await screen.findByText('Não foi possível buscar os clientes.')).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FALHA_CONEXAO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Ana Lima')).toBeTruthy();
    expect(chamadasBusca().length).toBeGreaterThanOrEqual(2);
  });
});

describe('situação pelo campo ativo: só true é Ativo, só false é Bloqueado; sem o campo, traço e sem botão', () => {
  /** Busca um cliente cuja resposta traz o `ativo` dado (ou sem o campo) e devolve a linha dele. */
  async function linhaDoCliente(cliente: ClientePlataforma): Promise<HTMLElement> {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [cliente], tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    const nome = await screen.findByText(cliente.nome);
    return nome.closest('tr') as HTMLElement;
  }

  it('ativo true: "Ativo" e o botão Bloquear', async () => {
    const linha = await linhaDoCliente({ ...ANA, ativo: true });
    expect(within(linha).getByText('Ativo')).toBeTruthy();
    expect(within(linha).getByRole('button', { name: 'Bloquear cliente Ana Lima' })).toBeTruthy();
  });

  it('ativo false: "Bloqueado" e o botão Desbloquear', async () => {
    const linha = await linhaDoCliente({ ...ANA, ativo: false });
    expect(within(linha).getByText('Bloqueado')).toBeTruthy();
    expect(within(linha).getByRole('button', { name: 'Desbloquear cliente Ana Lima' })).toBeTruthy();
  });

  it('ativo ausente: traço na situação e nenhum botão de ação', async () => {
    const { ativo: _ativo, ...semAtivo } = ANA;
    const linha = await linhaDoCliente(semAtivo);
    expect(within(linha).getByText('—')).toBeTruthy();
    expect(within(linha).queryByText('Bloqueado')).toBeNull();
    expect(within(linha).queryByRole('button')).toBeNull();
  });

  it('ativo nulo: traço na situação e nenhum botão de ação', async () => {
    const linha = await linhaDoCliente({ ...ANA, ativo: null });
    expect(within(linha).getByText('—')).toBeTruthy();
    expect(within(linha).queryByRole('button')).toBeNull();
  });
});

describe('clientes da plataforma em clique: bloquear e desbloquear', () => {
  it('bloquear pede confirmação com o nome; confirmar manda ativo false, avisa, muda a linha sem nova busca e o foco vai para o título', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));

    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO });
    expect(within(confirmacao).getByText(TEXTO_CONFIRMACAO_ANA)).toBeTruthy();
    await user.click(within(confirmacao).getByRole('button', { name: 'Bloquear' }));

    expect(await screen.findByText(MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_ANA)[0].corpo).toEqual({ ativo: false });
    expect(await screen.findByRole('button', { name: 'Desbloquear cliente Ana Lima' })).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });

  it('bloquear e depois desbloquear: a linha muda de situação e de botão nos dois sentidos, e a busca foi feita uma vez só', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    const desbloquear = await screen.findByRole('button', { name: 'Desbloquear cliente Ana Lima' });
    expect(within(desbloquear.closest('tr') as HTMLElement).getByText('Bloqueado')).toBeTruthy();
    await user.click(desbloquear);

    const bloquear = await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' });
    expect(within(bloquear.closest('tr') as HTMLElement).getByText('Ativo')).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_ANA).map((chamada) => chamada.corpo)).toEqual([{ ativo: false }, { ativo: true }]);
  });

  it('prova do cache: a linha guardada de outro cliente não muda quando um cliente é bloqueado', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, BRUNO], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    await screen.findByRole('button', { name: 'Desbloquear cliente Ana Lima' });
    expect(screen.getByRole('button', { name: 'Desbloquear cliente Bruno Alves' })).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
  });

  it('dois clientes ativos na lista: bloquear um deixa o outro Ativo, com o botão Bloquear, e a busca foi feita uma vez só', async () => {
    const CARLA: ClientePlataforma = { ...ANA, idCliente: 3, nome: 'Carla Souza', email: 'carla@cliente.example', ativo: true };
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, CARLA], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    expect(await screen.findByRole('button', { name: 'Desbloquear cliente Ana Lima' })).toBeTruthy();
    const linhaCarla = screen.getByText('Carla Souza').closest('tr') as HTMLElement;
    expect(within(linhaCarla).getByText('Ativo')).toBeTruthy();
    expect(within(linhaCarla).getByRole('button', { name: 'Bloquear cliente Carla Souza' })).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
  });

  it('dois clientes bloqueados na lista: desbloquear um deixa o outro Bloqueado, com o botão Desbloquear, e a busca foi feita uma vez só', async () => {
    const CLARA: ClientePlataforma = { ...BRUNO, idCliente: 4, nome: 'Clara Nunes', email: 'clara@cliente.example', ativo: false };
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [BRUNO, CLARA], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_BRUNO, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `bruno@cliente.example{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Desbloquear cliente Bruno Alves' }));

    expect(await screen.findByRole('button', { name: 'Bloquear cliente Bruno Alves' })).toBeTruthy();
    const linhaClara = screen.getByText('Clara Nunes').closest('tr') as HTMLElement;
    expect(within(linhaClara).getByText('Bloqueado')).toBeTruthy();
    expect(within(linhaClara).getByRole('button', { name: 'Desbloquear cliente Clara Nunes' })).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
  });

  it('cliente sem nenhum vínculo: a coluna Locadoras mostra "Nenhuma locadora" e nenhum zero', async () => {
    definirRota(
      'POST',
      CAMINHO_BUSCA,
      respondeCom({
        itens: [{ ...ANA, vinculosAprovados: 0, vinculosPendentes: 0, vinculosRecusados: 0 }],
        tipoBusca: 'EMAIL',
      }),
    );
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    const linha = (await screen.findByText('Ana Lima')).closest('tr') as HTMLElement;
    expect(within(linha).getByText(MENSAGEM_CLIENTES_NENHUMA_LOCADORA)).toBeTruthy();
    expect(within(linha).queryByText(/0 aprovada|0 pendente|0 recusada/)).toBeNull();
  });

  it('aba Clientes sem aviso de mais resultados: com 20 linhas (o máximo da busca) a tela não pede para refinar', async () => {
    const vinte: ClientePlataforma[] = Array.from({ length: 20 }, (_, indice) => ({
      ...ANA,
      idCliente: indice + 1,
      nome: `Cliente ${indice + 1}`,
      email: `cliente${indice + 1}@cliente.example`,
    }));
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: vinte, tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    expect(await screen.findByText('Cliente 20')).toBeTruthy();
    expect(document.querySelector('output')).toBeNull();
    expect(screen.queryByText(/refin|mais resultados|mais de 20|20 resultados/i)).toBeNull();
  });

  it('Cancelar na confirmação de bloqueio não manda nada e devolve o foco ao botão da linha', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    const botaoLinha = await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' });
    await user.click(botaoLinha);
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO });

    await user.click(within(confirmacao).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).toBeNull());
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_ANA)).toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toBe(botaoLinha));
  });

  it('desbloquear é direto: manda ativo true e avisa', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [BRUNO], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_BRUNO, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `bruno@cliente.example{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Desbloquear cliente Bruno Alves' }));

    expect(await screen.findByText(MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_BRUNO)[0].corpo).toEqual({ ativo: true });
    expect(screen.queryByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).toBeNull();
  });

  it('acessibilidade: com a ação em andamento, aria-disabled sem disabled; o segundo clique não repete', async () => {
    const adiada = respostaAdiada();
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [BRUNO], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_BRUNO, adiada.resposta);
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `bruno@cliente.example{Enter}`);
    const botao = await screen.findByRole('button', { name: 'Desbloquear cliente Bruno Alves' });

    await user.click(botao);
    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    await user.click(botao);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_BRUNO)).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO)).toBeTruthy();
  });

  it('falha ao bloquear (404) vira aviso e a linha fica como estava', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, falhaCom(404, 'O cliente informado não foi encontrado.'));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    expect(await screen.findByText('O cliente informado não foi encontrado.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bloquear cliente Ana Lima' })).toBeTruthy();
  });

  it('409 ao bloquear vira aviso e a linha fica como estava', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, falhaCom(409, 'Não é possível bloquear este cliente agora.'));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    expect(await screen.findByText('Não é possível bloquear este cliente agora.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bloquear cliente Ana Lima' })).toBeTruthy();
  });

  it('429 ao bloquear vira aviso e a linha fica como estava', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    definirRota(
      'PATCH',
      CAMINHO_SITUACAO_ANA,
      falhaCom(429, 'Muitas tentativas. Aguarde alguns instantes e tente novamente.'),
    );
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));

    expect(await screen.findByText('Muitas tentativas. Aguarde alguns instantes e tente novamente.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bloquear cliente Ana Lima' })).toBeTruthy();
  });
});

/** Linha do total: "N clientes" ou "1 cliente". Qualquer outro texto com número não casa com esta expressão. */
const LINHA_DO_TOTAL = /^\d+ clientes?$/;

describe('clientes da plataforma em clique: total acima da tabela (PlClientes, linha do total)', () => {
  it('1 cliente: a linha diz "1 cliente", no singular, com aria-live polite', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom(RESPOSTA_EMAIL));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    const linha = await screen.findByText('1 cliente');
    expect(linha.getAttribute('aria-live')).toBe('polite');
    expect(screen.queryByText('1 clientes')).toBeNull();
  });

  it('vários clientes: a linha diz "2 clientes" com o número recebido, sem paginação', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, BRUNO], tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    const linha = await screen.findByText('2 clientes');
    expect(linha.getAttribute('aria-live')).toBe('polite');
    expect(screen.queryByRole('button', { name: 'Anterior' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
  });

  it('zero resultados: sem a linha do total (o estado vazio continua igual)', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [], tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    expect(await screen.findByText(MENSAGEM_CLIENTES_VAZIO)).toBeTruthy();
    expect(screen.queryByText(LINHA_DO_TOTAL)).toBeNull();
    expect(screen.queryByText('0 clientes')).toBeNull();
  });

  it('antes de buscar: só a orientação, sem a linha do total', async () => {
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });

    expect(await screen.findByText(MENSAGEM_CLIENTES_ORIENTACAO)).toBeTruthy();
    expect(screen.queryByText(LINHA_DO_TOTAL)).toBeNull();
  });

  it('carregando: sem a linha enquanto a busca não chegou; a linha aparece depois da resposta', async () => {
    const adiada = respostaAdiada();
    definirRota('POST', CAMINHO_BUSCA, adiada.resposta);
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    await esperar(50);
    expect(screen.queryByText(LINHA_DO_TOTAL)).toBeNull();

    adiada.liberar({ itens: [ANA], tipoBusca: 'EMAIL' });
    expect(await screen.findByText('1 cliente')).toBeTruthy();
  });

  it('a linha do total vem depois da tabela, na ordem do documento', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, BRUNO], tipoBusca: 'EMAIL' }));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    const linha = await screen.findByText('2 clientes');
    const tabela = screen.getByRole('table');
    // DOCUMENT_POSITION_PRECEDING: a tabela vem antes da linha do total.
    expect(tabela.compareDocumentPosition(linha) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(linha.compareDocumentPosition(tabela) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('bloquear um cliente: o total continua, sem sumir nem voltar, e a nota segue depois dele', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, BRUNO], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_ANA, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    const linha = await screen.findByText('2 clientes');

    await user.click(await screen.findByRole('button', { name: 'Bloquear cliente Ana Lima' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_CLIENTES_CONFIRMAR_TITULO })).getByRole('button', { name: 'Bloquear' }));
    await screen.findByRole('button', { name: 'Desbloquear cliente Ana Lima' });

    expect(screen.getByText('2 clientes')).toBe(linha);
    expect(linha.textContent).toBe('2 clientes');
    expect(linha.getAttribute('aria-live')).toBe('polite');
    expect(chamadasDe('POST', CAMINHO_BUSCA)).toHaveLength(1);
  });

  it('desbloquear um cliente: o total continua, sem sumir nem voltar', async () => {
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [ANA, BRUNO], tipoBusca: 'EMAIL' }));
    definirRota('PATCH', CAMINHO_SITUACAO_BRUNO, respondeCom(undefined));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();
    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);
    const linha = await screen.findByText('2 clientes');

    await user.click(await screen.findByRole('button', { name: 'Desbloquear cliente Bruno Alves' }));
    await screen.findByRole('button', { name: 'Bloquear cliente Bruno Alves' });

    expect(screen.getByText('2 clientes')).toBe(linha);
    expect(linha.textContent).toBe('2 clientes');
    expect(chamadasDe('POST', CAMINHO_BUSCA)).toHaveLength(1);
  });

  it('com erro da busca: sem a linha do total, e o estado de erro aparece', async () => {
    definirRota('POST', CAMINHO_BUSCA, falhaCom(500, MENSAGEM_FALHA_CONEXAO));
    renderizarComoFuncionario(<TelaClientes />, { rota: CAMINHOS.plataformaUsuariosClientes });
    const user = userEvent.setup();

    await user.type(campoBusca(), `${EMAIL_ANA}{Enter}`);

    expect(await screen.findByText(MENSAGEM_CLIENTES_ERRO_BUSCA)).toBeTruthy();
    expect(screen.queryByText(LINHA_DO_TOTAL)).toBeNull();
  });
});
