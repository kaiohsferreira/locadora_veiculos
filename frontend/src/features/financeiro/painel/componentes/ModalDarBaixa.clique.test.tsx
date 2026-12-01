// @vitest-environment jsdom
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useIndicadoresFinanceiros, useTitulosFinanceiros } from '@/features/financeiro/hooks/usePainelFinanceiro';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostasEmSequencia,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_FINANCEIRO_BOTAO_CANCELAR,
  MENSAGEM_FINANCEIRO_CAIXA_PIX,
  MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR,
  MENSAGEM_FINANCEIRO_DIALOGO_FORMA,
  MENSAGEM_FINANCEIRO_DIALOGO_TITULO,
  MENSAGEM_FINANCEIRO_SUCESSO_BAIXA,
  MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO,
  MENSAGEM_REGISTRO_NAO_ENCONTRADO,
} from '@/lib/mensagens';
import type { FiltroTitulosFinanceiros, TituloFinanceiro } from '@/types/painelFinanceiro';
import { ModalDarBaixa } from './ModalDarBaixa';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** Erro do cancelamento do PIX no servidor (502): não é a recusa de 409, então a caixa não é pedida de novo. */
/** Texto do contrato pagamento (ErroPagamentoBaixaCancelarPixFalhou). O projeto não tem constante para ele. */
const MENSAGEM_PIX_NAO_CANCELADO = 'Não foi possível cancelar o PIX desta cobrança no provedor. A baixa não foi feita. Tente novamente em instantes.';
const ROTULO_REABRIR = 'Reabrir diálogo';

const ID_PAGAMENTO = 77;
const CAMINHO_BAIXA = `/api/pagamentos/${ID_PAGAMENTO}/baixa`;
const CAMINHO_INDICADORES = '/api/painel/financeiro';
const CAMINHO_TITULOS = '/api/painel/financeiro/titulos';
const FILTRO_TITULOS: FiltroTitulosFinanceiros = { aba: 'TODOS', pagina: 1, tamanhoPagina: 20 };

const titulo: TituloFinanceiro = {
  idPagamento: ID_PAGAMENTO,
  origem: 'LOCACAO',
  origemStr: 'Locação nº 12',
  tipo: 'DIARIA',
  tipoStr: 'Diária',
  clienteNome: 'Ana Souza',
  clienteCpfMascarado: '123.***.***-09',
  valor: 350,
  valorStr: 'R$ 350,00',
  dataVencimentoStr: '20/11/2026',
  diasParaVencer: -10,
  situacao: 'ATRASADO',
  dataPagamentoStr: null,
  forma: null,
  podeDarBaixa: true,
};

/** Mantém a lista de títulos e os indicadores ativos: a baixa precisa recarregar o que está na tela. */
function PainelNaTela(): ReactNode {
  useIndicadoresFinanceiros();
  useTitulosFinanceiros(FILTRO_TITULOS);
  return null;
}

/** O pai desmonta o diálogo ao fechar (como a tela 09) e o monta de novo ao reabrir. */
function PaiComDialogo(): ReactNode {
  const [aberto, setAberto] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)}>
        {ROTULO_REABRIR}
      </button>
      {aberto && <ModalDarBaixa titulo={titulo} aoFechar={() => setAberto(false)} />}
    </>
  );
}

describe('ModalDarBaixa (tela 09) em clique', () => {
  it('forma diferente de PIX com PIX gerado: mostra a mensagem do servidor, a caixa de confirmação, e a janela segue aberta', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('reenviar sem marcar a caixa do PIX não envia a baixa de novo', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={vi.fn()} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    // Espera o efeito observável do bloqueio (foco na caixa) antes de contar: sem bloqueio, não há foco ali e o teste falha.
    await waitFor(() => expect(document.activeElement).toBe(caixa));
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);
  });

  it('depois do bloqueio, a mensagem do servidor segue na tela, a janela segue aberta e o foco vai para a caixa', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    await waitFor(() => expect(document.activeElement).toBe(caixa));
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);
    const alerta = screen.getByRole('alert');
    expect(alerta.id).not.toBe('');
    expect(within(alerta).getByText(MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO)).toBeTruthy();
    expect(caixa.getAttribute('aria-invalid')).toBe('true');
    expect(caixa.getAttribute('aria-describedby')).toBe(alerta.id);
    expect(screen.getByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('depois do 409, trocar a forma para PIX e confirmar envia sem a caixa e não é barrado', async () => {
    definirRota(
      'PATCH',
      CAMINHO_BAIXA,
      respostasEmSequencia(
        falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO),
        respondeCom({ idPagamento: ID_PAGAMENTO }),
      ),
    );
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'PIX');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const envios = chamadasDe('PATCH', CAMINHO_BAIXA);
    expect(envios).toHaveLength(2);
    expect(envios[1].corpo).toMatchObject({ forma: 'PIX', confirmarBaixaComPixGerado: false });
    expect(screen.queryByText(MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO)).toBeNull();
  });

  it('marcar a caixa e reenviar manda a confirmação, fecha, avisa e recarrega o painel e a lista de títulos', async () => {
    definirRota(
      'PATCH',
      CAMINHO_BAIXA,
      respostasEmSequencia(
        falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO),
        respondeCom({ idPagamento: ID_PAGAMENTO }),
      ),
    );
    definirRota('GET', CAMINHO_INDICADORES, respondeCom({}));
    definirRota('GET', CAMINHO_TITULOS, respondeCom({}));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(
      <>
        <PainelNaTela />
        <ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />
      </>,
    );
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await user.click(await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX }));
    const indicadoresAntes = chamadasDe('GET', CAMINHO_INDICADORES).length;
    const titulosAntes = chamadasDe('GET', CAMINHO_TITULOS).length;
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const envios = chamadasDe('PATCH', CAMINHO_BAIXA);
    expect(envios).toHaveLength(2);
    expect(envios[1].corpo).toMatchObject({ forma: 'DINHEIRO', confirmarBaixaComPixGerado: true });
    expect(await screen.findByText(MENSAGEM_FINANCEIRO_SUCESSO_BAIXA)).toBeTruthy();
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_INDICADORES).length).toBeGreaterThan(indicadoresAntes));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_TITULOS).length).toBeGreaterThan(titulosAntes));
  });

  it('forma PIX não pede confirmação: a baixa vai sem a confirmação e fecha', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, respondeCom({ idPagamento: ID_PAGAMENTO }));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'PIX');

    expect(screen.queryByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX })).toBeNull();
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const envios = chamadasDe('PATCH', CAMINHO_BAIXA);
    expect(envios).toHaveLength(1);
    expect(envios[0].corpo).toMatchObject({ forma: 'PIX', confirmarBaixaComPixGerado: false });
  });

  it('marcar a caixa depois do bloqueio faz o aria-invalid e o anel sumirem', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={vi.fn()} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));

    await user.click(caixa);

    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBeNull());
    expect(caixa.getAttribute('aria-describedby')).toBeNull();
    expect(caixa.className).not.toContain('ring-status-perigo');
  });

  it('depois do bloqueio, trocar a forma para PIX tira o inválido da caixa (e a baixa segue sem a caixa)', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, respostasEmSequencia(
      falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO),
      respondeCom({ idPagamento: ID_PAGAMENTO }),
    ));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'PIX');

    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBeNull());
    expect(caixa.getAttribute('aria-describedby')).toBeNull();
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)[1].corpo).toMatchObject({ forma: 'PIX', confirmarBaixaComPixGerado: false });
  });

  it('bloqueio, trocar para PIX e voltar a outra forma sem enviar: sem inválido; o próximo envio barrado volta a sinalizar e leva o foco à caixa', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={vi.fn()} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(document.activeElement).toBe(caixa));
    expect(caixa.getAttribute('aria-invalid')).toBe('true');

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'PIX');
    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');

    // Voltar à forma que exige a caixa, sem enviar: o inválido não volta sozinho.
    expect(caixa.getAttribute('aria-invalid')).toBeNull();
    expect(caixa.getAttribute('aria-describedby')).toBeNull();
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    // O próximo envio barrado sinaliza de novo e leva o foco à caixa.
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));
    await waitFor(() => expect(document.activeElement).toBe(caixa));
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);
  });

  it('depois de marcar e desmarcar a caixa, o inválido não volta sem novo envio barrado; o próximo envio barrado volta a sinalizar', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={vi.fn()} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));

    await user.click(caixa);
    await user.click(caixa);

    expect(caixa.getAttribute('aria-invalid')).toBeNull();
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);
  });

  it('depois do 409, um 502 troca a mensagem, a caixa segue na tela e o reenvio com a caixa marcada leva a confirmação', async () => {
    definirRota(
      'PATCH',
      CAMINHO_BAIXA,
      respostasEmSequencia(
        falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO),
        falhaCom(502, MENSAGEM_PIX_NAO_CANCELADO),
        respondeCom({ idPagamento: ID_PAGAMENTO }),
      ),
    );
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(caixa);
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_PIX_NAO_CANCELADO)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO)).toBeNull();
    expect(screen.getByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX })).toBe(caixa);
    expect((caixa as HTMLInputElement).checked).toBe(true);

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const envios = chamadasDe('PATCH', CAMINHO_BAIXA);
    expect(envios).toHaveLength(3);
    expect(envios[2].corpo).toMatchObject({ forma: 'DINHEIRO', confirmarBaixaComPixGerado: true });
  });

  it('fechar e reabrir o diálogo zera a caixa do PIX, o erro, o bloqueio e a forma', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(409, MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO));
    renderizarComoFuncionario(<PaiComDialogo />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    const caixa = await screen.findByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX });
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));
    await waitFor(() => expect(caixa.getAttribute('aria-invalid')).toBe('true'));

    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_BOTAO_CANCELAR }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeNull());

    await user.click(screen.getByRole('button', { name: ROTULO_REABRIR }));

    expect(await screen.findByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect((screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }) as HTMLSelectElement).value).toBe('');
    expect(chamadasDe('PATCH', CAMINHO_BAIXA)).toHaveLength(1);
  });

  it('outro erro (404) vai para o alerta, sem a caixa do PIX', async () => {
    definirRota('PATCH', CAMINHO_BAIXA, falhaCom(404, MENSAGEM_REGISTRO_NAO_ENCONTRADO));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalDarBaixa titulo={titulo} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_FINANCEIRO_DIALOGO_FORMA }), 'DINHEIRO');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR }));

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_REGISTRO_NAO_ENCONTRADO)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: MENSAGEM_FINANCEIRO_CAIXA_PIX })).toBeNull();
    expect(screen.getByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });
});
