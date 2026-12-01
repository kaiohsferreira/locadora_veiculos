// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE,
  MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
const CPF_MASCARADO = '184.***.***-09';
/** Padrão de CPF inteiro (11 dígitos com pontuação). O CPF inteiro nunca pode aparecer na tela. */
const PADRAO_CPF_INTEIRO = /\d{3}\.\d{3}\.\d{3}-\d{2}/;

function item(sobrescritas: Partial<ItemPainelOperacional> & Pick<ItemPainelOperacional, 'origem'>): ItemPainelOperacional {
  return {
    idReserva: null,
    idLocacao: null,
    codigoReserva: null,
    dataHora: '30/11/2026 00:00',
    status: 'CONFIRMADA',
    idCliente: 1,
    nomeCliente: 'Cliente',
    cpfMascarado: null,
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Fiat',
    modelo: 'Argo',
    categoriaVeiculo: 'Grupo B',
    vistoriaPendente: null,
    ...sobrescritas,
  };
}

/** Reserva de hoje com código e CPF mascarado (linha completa). */
const RESERVA_COM_CPF = item({
  origem: 'RESERVA',
  idReserva: 12,
  codigoReserva: 'AV-00042',
  nomeCliente: 'Ana Pereira',
  cpfMascarado: CPF_MASCARADO,
  categoriaVeiculo: 'SUV Médio',
  marca: 'Jeep',
  modelo: 'Renegade',
});
/** Reserva sem CPF (o servidor manda nulo quando o CPF não tem 11 dígitos). */
const RESERVA_SEM_CPF = item({ origem: 'RESERVA', idReserva: 13, codigoReserva: 'AV-00043', nomeCliente: 'Bia Sem Documento' });
/** Reserva sem código e com CPF: a linha tem só o CPF, sem separador. */
const RESERVA_SO_CPF = item({ origem: 'RESERVA', idReserva: 14, codigoReserva: null, nomeCliente: 'Caio Só CPF', cpfMascarado: CPF_MASCARADO });
/** Locação com vistoria de entrada pendente. */
const LOCACAO_PENDENTE = item({
  origem: 'LOCACAO',
  idLocacao: 55,
  idReserva: 54,
  codigoReserva: 'AV-00077',
  nomeCliente: 'Bruno Lima',
  status: 'EM_ANDAMENTO',
  dataHora: '30/11/2026 10:00',
  vistoriaPendente: true,
  marca: 'Fiat',
  modelo: 'Toro',
});
/** Locação com vistoria de entrada registrada. */
const LOCACAO_REGISTRADA = item({
  origem: 'LOCACAO',
  idLocacao: 56,
  idReserva: 50,
  codigoReserva: 'AV-00078',
  nomeCliente: 'Dora Registrada',
  status: 'EM_ANDAMENTO',
  dataHora: '30/11/2026 11:00',
  vistoriaPendente: false,
});

function resposta(parcial: Partial<RespostaPainelOperacionalHoje> = {}): RespostaPainelOperacionalHoje {
  return {
    data: '2026-11-30',
    dataStr: '30/11/2026',
    retiradas: [],
    devolucoes: [],
    taxaOcupacaoPercentual: 0,
    veiculosLocados: 0,
    totalVeiculos: 0,
    devolucoesConcluidasHoje: 0,
    vistoriasPendentes: 0,
    ...parcial,
  };
}

function abrirPainel(resp: RespostaPainelOperacionalHoje): void {
  definirRota('GET', CAMINHO_HOJE, respondeCom(resp));
  renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
}

/** Cartão de resumo pelo nome acessível (a seção tem o rótulo como nome). */
function cartao(rotulo: string): HTMLElement {
  return screen.getByRole('region', { name: rotulo });
}

/** Linha (item) da fila pelo nome do cliente. */
function linhaDoCliente(nome: string): HTMLElement {
  return screen.getByText(nome).closest('li') as HTMLElement;
}

/** Barra decorativa (o primeiro bloco escondido do cartão) e a largura que ela pinta. */
function larguraDaBarra(rotulo: string): string {
  const barra = cartao(rotulo).querySelector<HTMLElement>('[aria-hidden="true"] > div');
  return barra?.style.width ?? '';
}

describe('tela 15, lote 4: ocupação da frota (faixa, lado direito)', () => {
  it('mostra o percentual com vírgula e o texto acessível com a base, e o anel fica escondido', async () => {
    abrirPainel(resposta({ taxaOcupacaoPercentual: 81.8, veiculosLocados: 9, totalVeiculos: 11, retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const ocupacao = cartao('Ocupação da Frota');
    expect(ocupacao.textContent).toContain('81,8%');
    expect(ocupacao.textContent).toContain('9 de 11 veículos locados');
    expect(ocupacao.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('o anel tem 40 px (w-10) dentro de um quadro de 48 px (w-12), como o desenho', async () => {
    abrirPainel(resposta({ taxaOcupacaoPercentual: 50, veiculosLocados: 5, totalVeiculos: 10, retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const anel = cartao('Ocupação da Frota').querySelector('svg');
    expect(anel?.getAttribute('class')).toContain('h-10 w-10');
    expect(anel?.parentElement?.className).toContain('h-12 w-12');
  });

  it('não usa o rótulo "Ocupação do Pátio", que não existe no sistema', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    expect(screen.queryByText(/Ocupação do Pátio/)).toBeNull();
  });
});

describe('tela 15, lote 4: frase da faixa com vistorias', () => {
  it('com zero vistorias, a frase diz "0 vistorias pendentes" (o pedaço aparece sempre)', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF], vistoriasPendentes: 0 }));
    await screen.findByText('Ana Pereira');

    const paragrafo = screen.getByText(/programad/).closest('p');
    expect(paragrafo?.textContent).toContain('e 0 vistorias pendentes.');
  });

  it('a palavra "vistoria" sai na cor do laranja escuro da faixa (token frota.oficina)', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF], vistoriasPendentes: 2 }));
    await screen.findByText('Ana Pereira');

    const destaque = screen.getByText('2 vistorias');
    expect(destaque.className).toContain('text-frota-oficina');
  });
});

describe('tela 15, lote 4: cartão de devoluções concluídas e barra', () => {
  it('zero concluídas: o texto exato é "0 concluídas" (plural no zero)', async () => {
    abrirPainel(resposta({ devolucoesConcluidasHoje: 0 }));
    await screen.findByText('Devoluções de Hoje');
    expect(screen.getByText('0 concluídas')).toBeTruthy();
  });

  it('uma concluída: o texto exato é "1 concluída" (singular, sem o s)', async () => {
    abrirPainel(resposta({ devolucoesConcluidasHoje: 1 }));
    await screen.findByText('Devoluções de Hoje');
    expect(screen.getByText('1 concluída')).toBeTruthy();
    expect(screen.queryByText('1 concluídas')).toBeNull();
  });

  it('duas ou mais concluídas: o texto exato é "18 concluídas" (plural)', async () => {
    abrirPainel(resposta({ devolucoesConcluidasHoje: 18 }));
    await screen.findByText('Devoluções de Hoje');
    expect(screen.getByText('18 concluídas')).toBeTruthy();
  });

  it('18 concluídas e 2 com atraso aparecem juntas no rodapé (duas locações atrasadas, como o rótulo diz)', async () => {
    abrirPainel(
      resposta({
        devolucoesConcluidasHoje: 18,
        devolucoes: [
          item({ origem: 'LOCACAO', idLocacao: 7, status: 'ATRASADA', nomeCliente: 'Atrasada Sete' }),
          item({ origem: 'LOCACAO', idLocacao: 8, status: 'ATRASADA', nomeCliente: 'Atrasada Oito' }),
        ],
      }),
    );
    await screen.findByText('Devoluções de Hoje');

    expect(screen.getByText('18 concluídas')).toBeTruthy();
    expect(screen.getByText('2 c/ atraso')).toBeTruthy();
  });

  it('o anel da ocupação é medido: o arco (stroke-dasharray) segue a taxa de 81,8%', async () => {
    abrirPainel(resposta({ taxaOcupacaoPercentual: 81.8, veiculosLocados: 9, totalVeiculos: 11, retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const arco = cartao('Ocupação da Frota').querySelectorAll('path')[1];
    expect(arco?.getAttribute('stroke-dasharray')).toBe('81.8, 100');
  });

  it('a barra é concluídas ÷ (concluídas + previstas em aberto): 2 concluídas e 1 prevista dá 67%', async () => {
    abrirPainel(resposta({ devolucoesConcluidasHoje: 2, devolucoes: [item({ origem: 'LOCACAO', idLocacao: 7 })] }));
    await screen.findByText('Devoluções de Hoje');

    expect(larguraDaBarra('Devoluções de Hoje')).toBe('67%');
  });

  it('sem nada no dia, a barra de devoluções fica em zero (sem divisão por zero)', async () => {
    abrirPainel(resposta({}));
    await screen.findByText('Devoluções de Hoje');

    expect(larguraDaBarra('Devoluções de Hoje')).toBe('0%');
  });
});

describe('tela 15, lote 4: cartão de vistorias pendentes', () => {
  it('mostra o número, "requerem ação" na cor de erro, "N entregues hoje" e a barra sobre as entregues', async () => {
    abrirPainel(resposta({ retiradas: [LOCACAO_PENDENTE, LOCACAO_REGISTRADA], vistoriasPendentes: 1 }));
    await screen.findByText('Vistorias Pendentes');

    const cartaoVistorias = cartao('Vistorias Pendentes');
    expect(cartaoVistorias.textContent).toContain('1');
    expect(cartaoVistorias.textContent).toContain('requer ação');
    expect(cartaoVistorias.textContent).toContain('2 entregues hoje');
    expect(screen.getByText('requer ação').className).toContain('text-status-perigo');
    expect(larguraDaBarra('Vistorias Pendentes')).toBe('50%');
  });

  it('no singular e no zero: "1 entregue hoje" e "requerem ação" com zero; barra em zero sem entregue', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF], vistoriasPendentes: 0 }));
    await screen.findByText('Ana Pereira');

    expect(cartao('Vistorias Pendentes').textContent).toContain('requerem ação');
    expect(cartao('Vistorias Pendentes').textContent).toContain('0 entregues hoje');
    expect(larguraDaBarra('Vistorias Pendentes')).toBe('0%');
  });

  it('um entregue hoje sai no singular', async () => {
    abrirPainel(resposta({ retiradas: [LOCACAO_PENDENTE], vistoriasPendentes: 1 }));
    await screen.findByText('Vistorias Pendentes');

    expect(cartao('Vistorias Pendentes').textContent).toContain('1 entregue hoje');
  });

  it('não traz "Assinatura digital" nem "Pátio Box": o desenho tem esses textos, o sistema não', async () => {
    abrirPainel(resposta({ retiradas: [LOCACAO_PENDENTE], vistoriasPendentes: 1 }));
    await screen.findByText('Vistorias Pendentes');

    expect(document.body.textContent).not.toContain('Assinatura digital');
    expect(document.body.textContent).not.toContain('Pátio Box');
  });
});

describe('tela 15, lote 4: CPF mascarado na linha do código', () => {
  it('código, separador e CPF na mesma linha', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const linha = linhaDoCliente('Ana Pereira');
    const textoDaLinha = linha.textContent ?? '';
    expect(textoDaLinha).toContain('#AV-00042');
    expect(textoDaLinha).toContain(`CPF: ${CPF_MASCARADO}`);
    // O separador é um span escondido de leitor de tela: entre o código e o CPF, nesta ordem.
    const separador = screen.getByText('•', { selector: '[aria-hidden="true"]' });
    expect(separador.compareDocumentPosition(screen.getByText(`CPF: ${CPF_MASCARADO}`)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(linha.contains(separador)).toBe(true);
  });

  it('sem CPF, nem o CPF nem o separador aparecem', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_SEM_CPF] }));
    await screen.findByText('Bia Sem Documento');

    const linha = linhaDoCliente('Bia Sem Documento').textContent ?? '';
    expect(linha).toContain('#AV-00043');
    expect(linha).not.toContain('CPF');
    expect(linha).not.toContain('•');
  });

  it('sem código e com CPF: só o CPF, sem separador', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_SO_CPF] }));
    await screen.findByText('Caio Só CPF');

    const linha = linhaDoCliente('Caio Só CPF').textContent ?? '';
    expect(linha).toContain(`CPF: ${CPF_MASCARADO}`);
    expect(linha).not.toContain('•');
  });

  it('o CPF inteiro nunca aparece na tela, mesmo que a resposta traga um campo extra com ele', async () => {
    // Massa com o CPF inteiro num campo extra: se a tela o desenhasse, o teste pegaria. Só o mascarado sai.
    const comCpfInteiro = { ...RESERVA_COM_CPF, cpf: '184.123.456-09', cpfCompleto: '18412345609' };
    abrirPainel(resposta({ retiradas: [comCpfInteiro, RESERVA_SEM_CPF, RESERVA_SO_CPF], devolucoes: [] }));
    await screen.findByText('Ana Pereira');

    const texto = document.body.textContent ?? '';
    expect(texto).not.toContain('184.123.456-09');
    expect(texto).not.toContain('18412345609');
    expect(texto).not.toMatch(PADRAO_CPF_INTEIRO);
    expect(texto).toContain(`CPF: ${CPF_MASCARADO}`);
  });
});

describe('tela 15, lote 4: largura e quebra de linha (conferidas por classe; o navegador prova o resto)', () => {
  it('a divisão em duas colunas (fila e devoluções) só começa em xl (1280 px), não em lg', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const grade = document.querySelector('.grid.gap-6');
    expect(grade?.className).toContain('xl:grid-cols-12');
    expect(grade?.className).not.toContain('lg:grid-cols-12');
  });

  it('abaixo de sm o código e o CPF ficam em linhas separadas e sem o ponto; o CPF não quebra no meio', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    const separador = screen.getByText('•', { selector: '[aria-hidden="true"]' });
    expect(separador.className).toContain('hidden');
    expect(separador.className).toContain('sm:inline');
    const cpf = screen.getByText(`CPF: ${CPF_MASCARADO}`);
    expect(cpf.className).toContain('whitespace-nowrap');
    expect(cpf.parentElement?.className).toContain('flex-col');
    expect(cpf.parentElement?.className).toContain('sm:flex-row');
  });
});

describe('tela 15, lote 4: categoria do veículo no cartão da fila', () => {
  it('a categoria entra como terceira linha da coluna Veículo', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    expect(linhaDoCliente('Ana Pereira').textContent).toContain('SUV Médio');
  });
});

describe('tela 15, lote 4: servidor anterior à v4', () => {
  it('sem os campos novos, a tela não escreve "undefined", "NaN" nem "CPF:" vazio; mostra zeros e texto vazio', async () => {
    const anterior = {
      data: '2026-11-30',
      dataStr: '30/11/2026',
      retiradas: [
        {
          origem: 'LOCACAO', idReserva: null, idLocacao: 55, codigoReserva: 'AV-00077', dataHora: '30/11/2026 10:00',
          status: 'EM_ANDAMENTO', idCliente: 1, nomeCliente: 'Bruno Antigo', idVeiculo: 3, placa: 'ONX9A11', marca: 'Fiat', modelo: 'Toro',
        },
      ],
      devolucoes: [],
    };
    definirRota('GET', CAMINHO_HOJE, respondeCom(anterior));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Bruno Antigo');

    const texto = document.body.textContent ?? '';
    expect(texto).not.toContain('undefined');
    expect(texto).not.toContain('NaN');
    expect(texto).not.toContain('CPF:');
    expect(texto).toContain('0 concluídas');
    expect(texto).toContain('0 vistorias pendentes');
    expect(cartao('Ocupação da Frota').textContent).toContain('0,0%');
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE)).toBeNull();
  });
});

describe('tela 15, lote 4: aviso de vistoria de entrada (só locação)', () => {
  it('locação sem vistoria de entrada: aviso de pendente com o ícone de alerta', async () => {
    abrirPainel(resposta({ retiradas: [LOCACAO_PENDENTE] }));
    await screen.findByText('Bruno Lima');

    const aviso = screen.getByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE).parentElement;
    const icone = aviso?.querySelector('.material-symbols-outlined');
    expect(icone?.textContent).toBe('warning');
    // Alerta usa o laranja escuro do desenho (frota.oficina), não a cor de erro.
    expect(icone?.className).toContain('text-frota-oficina');
    expect(icone?.className).not.toContain('text-orange');
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA)).toBeNull();
  });

  it('locação com vistoria de entrada: aviso de registrada com o ícone de confirmação', async () => {
    abrirPainel(resposta({ retiradas: [LOCACAO_REGISTRADA] }));
    await screen.findByText('Dora Registrada');

    const aviso = screen.getByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA).parentElement;
    const icone = aviso?.querySelector('.material-symbols-outlined');
    expect(icone?.textContent).toBe('verified');
    // Confirmação segue laranja (text-orange), diferente do alerta: a cor distingue os dois estados.
    expect(icone?.className).toContain('text-orange');
    expect(icone?.className).not.toContain('text-frota-oficina');
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE)).toBeNull();
  });

  it('reserva com vistoriaPendente preenchido na massa: não mostra aviso (o aviso é só de locação)', async () => {
    abrirPainel(
      resposta({
        retiradas: [item({ origem: 'RESERVA', idReserva: 9, codigoReserva: 'AV-00009', nomeCliente: 'Reserva Com Sinal', vistoriaPendente: true })],
      }),
    );
    await screen.findByText('Reserva Com Sinal');

    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE)).toBeNull();
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA)).toBeNull();
  });

  it('reserva não mostra aviso nenhum', async () => {
    abrirPainel(resposta({ retiradas: [RESERVA_COM_CPF] }));
    await screen.findByText('Ana Pereira');

    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE)).toBeNull();
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA)).toBeNull();
  });
});
