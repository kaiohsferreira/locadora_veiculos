import { describe, expect, it } from 'vitest';
import { CARGOS_CONTRATO_LOCACAO, podeEmitirContratoLocacao } from '@/features/locacoes/contrato/permissoesContrato';
import { MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE, MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA } from '@/lib/mensagens';
import type { CargoFuncionario } from '@/types/enums';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import {
  acoesDaRetirada,
  avisoDaVistoria,
  chaveDoItem,
  devolucoesDeLocacao,
  dadosLinhaDoCartao,
  idLocacaoParaRegistrarDevolucao,
  progressoDevolucoes,
  progressoVistorias,
  resumirPainelReservas,
  retiradasOrdenadas,
  rotuloCodigoDoItem,
} from './regrasPainelReservas';

function item(sobrescritas: Partial<ItemPainelOperacional> & Pick<ItemPainelOperacional, 'origem'>): ItemPainelOperacional {
  return {
    idReserva: null,
    idLocacao: null,
    codigoReserva: null,
    dataHora: '30/11/2026 00:00',
    status: 'CONFIRMADA',
    idCliente: 1,
    nomeCliente: 'Cliente',
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Fiat',
    modelo: 'Argo',
    cpfMascarado: null,
    categoriaVeiculo: 'Grupo B',
    vistoriaPendente: null,
    ...sobrescritas,
  };
}

const RESERVA_1 = item({ origem: 'RESERVA', idReserva: 1, codigoReserva: 'AV-00001', nomeCliente: 'Reserva 1' });
const RESERVA_2 = item({ origem: 'RESERVA', idReserva: 2, codigoReserva: 'AV-00002', nomeCliente: 'Reserva 2' });
const LOCACAO_9 = item({ origem: 'LOCACAO', idLocacao: 9, idReserva: 8, codigoReserva: 'AV-00008', status: 'EM_ANDAMENTO', nomeCliente: 'Locação 9' });
const LOCACAO_ATRASADA = item({ origem: 'LOCACAO', idLocacao: 10, codigoReserva: 'AV-00010', status: 'ATRASADA', nomeCliente: 'Atrasada 10' });
const DEVOLUCAO_RESERVA = item({ origem: 'RESERVA', idReserva: 7, nomeCliente: 'Só reserva 7' });

function resposta(parcial: Partial<RespostaPainelOperacionalHoje>): RespostaPainelOperacionalHoje {
  return { data: '2026-11-30', dataStr: '30/11/2026', retiradas: [], devolucoes: [], taxaOcupacaoPercentual: 0, veiculosLocados: 0, totalVeiculos: 0, devolucoesConcluidasHoje: 0, vistoriasPendentes: 0, ...parcial };
}

const TODOS_OS_CARGOS: readonly (CargoFuncionario | null)[] = [
  'ATENDENTE',
  'ADMINISTRADOR',
  'ADMINISTRATIVO',
  'GESTOR_FROTA',
  'VENDEDOR',
  'FINANCEIRO',
  null,
];

describe('retiradasOrdenadas (pendentes antes de entregues)', () => {
  it('põe as reservas (pendentes) antes das locações (entregues), mantendo a ordem do servidor em cada grupo', () => {
    const ordenadas = retiradasOrdenadas([LOCACAO_9, RESERVA_1, RESERVA_2]);

    expect(ordenadas.map((i) => i.nomeCliente)).toEqual(['Reserva 1', 'Reserva 2', 'Locação 9']);
  });
});

describe('devolucoesDeLocacao (reserva sem locação fica de fora)', () => {
  it('mantém só as devoluções de origem LOCACAO', () => {
    expect(devolucoesDeLocacao([LOCACAO_ATRASADA, DEVOLUCAO_RESERVA]).map((i) => i.nomeCliente)).toEqual(['Atrasada 10']);
  });
});

describe('barras do lote 4 (denominador zero, arredondamento e limite de 0 a 100)', () => {
  it('barra de devoluções = concluídas ÷ (concluídas + previstas em aberto); zero quando a soma é zero', () => {
    expect(progressoDevolucoes(0, 0)).toBe(0);
    expect(progressoDevolucoes(18, 32)).toBe(36);
    expect(progressoDevolucoes(2, 1)).toBe(67);
    expect(progressoDevolucoes(5, 0)).toBe(100);
    expect(progressoDevolucoes(0, 4)).toBe(0);
  });

  it('barra de vistorias = pendentes ÷ entregues hoje; zero sem entregue; nunca passa de 100', () => {
    expect(progressoVistorias(0, 0)).toBe(0);
    expect(progressoVistorias(2, 0)).toBe(0);
    expect(progressoVistorias(1, 3)).toBe(33);
    expect(progressoVistorias(5, 2)).toBe(100);
  });
});

describe('aviso de vistoria de entrada (só em locação)', () => {
  it('locação sem vistoria de entrada: alerta com o texto de pendente', () => {
    expect(avisoDaVistoria(item({ origem: 'LOCACAO', idLocacao: 9, vistoriaPendente: true }))).toEqual({
      alerta: true,
      icone: 'warning',
      texto: MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE,
    });
  });

  it('locação com vistoria de entrada: sem alerta, com o texto de registrada', () => {
    expect(avisoDaVistoria(item({ origem: 'LOCACAO', idLocacao: 9, vistoriaPendente: false }))).toEqual({
      alerta: false,
      icone: 'verified',
      texto: MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA,
    });
  });

  it('reserva não mostra aviso, nem com vistoriaPendente preenchido (o aviso é só de locação)', () => {
    expect(avisoDaVistoria(RESERVA_1)).toBeNull();
    expect(avisoDaVistoria(item({ origem: 'RESERVA', idReserva: 3, vistoriaPendente: true }))).toBeNull();
    expect(avisoDaVistoria(item({ origem: 'LOCACAO', idLocacao: 9, vistoriaPendente: null }))).toBeNull();
  });
});

describe('linha do código com o CPF mascarado', () => {
  it('código e CPF: os dois, com o separador entre eles', () => {
    expect(dadosLinhaDoCartao(item({ origem: 'RESERVA', idReserva: 1, codigoReserva: 'AV-00042', cpfMascarado: '184.***.***-09' }))).toEqual({
      codigo: '#AV-00042',
      cpf: '184.***.***-09',
      separador: true,
    });
  });

  it('sem CPF: só o código, sem separador', () => {
    expect(dadosLinhaDoCartao(item({ origem: 'RESERVA', idReserva: 1, codigoReserva: 'AV-00042', cpfMascarado: null }))).toEqual({
      codigo: '#AV-00042',
      cpf: null,
      separador: false,
    });
  });

  it('sem código e com CPF: só o CPF, sem separador', () => {
    expect(dadosLinhaDoCartao(item({ origem: 'RESERVA', idReserva: 1, codigoReserva: null, cpfMascarado: '184.***.***-09' }))).toEqual({
      codigo: '',
      cpf: '184.***.***-09',
      separador: false,
    });
  });
});

describe('resumirPainelReservas do lote 4 (ocupação, concluídas e vistorias)', () => {
  it('leva a ocupação (com vírgula), a base, as concluídas hoje e as vistorias pendentes', () => {
    const resumo = resumirPainelReservas(
      resposta({
        retiradas: [LOCACAO_9],
        devolucoes: [LOCACAO_ATRASADA],
        taxaOcupacaoPercentual: 81.8,
        veiculosLocados: 9,
        totalVeiculos: 11,
        devolucoesConcluidasHoje: 18,
        vistoriasPendentes: 1,
      }),
    );

    expect(resumo.taxaOcupacaoTexto).toBe('81,8%');
    expect(resumo.anelOcupacao).toBe(81.8);
    expect(resumo.veiculosLocados).toBe(9);
    expect(resumo.totalVeiculos).toBe(11);
    expect(resumo.devolucoesConcluidas).toBe(18);
    expect(resumo.progressoDevolucoes).toBe(95);
    expect(resumo.vistoriasPendentes).toBe(1);
    expect(resumo.progressoVistorias).toBe(100);
  });

  it('sem nada no dia: zeros e barras em zero, sem divisão por zero', () => {
    const resumo = resumirPainelReservas(resposta({}));

    expect(resumo.progressoDevolucoes).toBe(0);
    expect(resumo.progressoVistorias).toBe(0);
    expect(resumo.anelOcupacao).toBe(0);
  });
});

describe('resumirPainelReservas (contagens do cartão e da faixa)', () => {
  it('conta entregues (LOCACAO), pendentes (RESERVA), o total de retiradas e a barra de entregues', () => {
    const resumo = resumirPainelReservas(resposta({ retiradas: [RESERVA_1, RESERVA_2, LOCACAO_9] }));

    expect(resumo.retiradasTotal).toBe(3);
    expect(resumo.entregues).toBe(1);
    expect(resumo.pendentes).toBe(2);
    expect(resumo.progressoRetiradas).toBe(33);
  });

  it('a barra fica em zero quando não há retirada (sem divisão por zero)', () => {
    expect(resumirPainelReservas(resposta({})).progressoRetiradas).toBe(0);
  });

  it('o total de devoluções e o com atraso não contam a reserva fora de locação', () => {
    const resumo = resumirPainelReservas(resposta({ devolucoes: [LOCACAO_ATRASADA, DEVOLUCAO_RESERVA] }));

    expect(resumo.devolucoesTotal).toBe(1);
    expect(resumo.devolucoesComAtraso).toBe(1);
  });

  it('com atraso são só as devoluções com status ATRASADA', () => {
    const resumo = resumirPainelReservas(resposta({ devolucoes: [LOCACAO_9, LOCACAO_ATRASADA] }));

    expect(resumo.devolucoesTotal).toBe(2);
    expect(resumo.devolucoesComAtraso).toBe(1);
  });
});

describe('acoesDaRetirada (botões por origem e cargo)', () => {
  it('reserva pendente: só "Entregar Veículo", para o id da reserva, com qualquer cargo', () => {
    for (const cargo of TODOS_OS_CARGOS) {
      expect(acoesDaRetirada(RESERVA_1, cargo)).toEqual([{ tipo: 'entregar', id: 1 }]);
    }
  });

  it('locação: "Termo Vistoria" para qualquer cargo, e "Emitir Contrato" só para quem emite o contrato', () => {
    expect(acoesDaRetirada(LOCACAO_9, 'ATENDENTE')).toEqual([
      { tipo: 'vistoria', id: 9 },
      { tipo: 'contrato', id: 9 },
    ]);
    expect(acoesDaRetirada(LOCACAO_9, 'ADMINISTRADOR')).toEqual([
      { tipo: 'vistoria', id: 9 },
      { tipo: 'contrato', id: 9 },
    ]);
    for (const cargo of ['VENDEDOR', 'FINANCEIRO', 'GESTOR_FROTA', 'ADMINISTRATIVO', null] as const) {
      expect(acoesDaRetirada(LOCACAO_9, cargo)).toEqual([{ tipo: 'vistoria', id: 9 }]);
    }
  });

  it('item sem o id da própria origem não tem botão', () => {
    expect(acoesDaRetirada(item({ origem: 'RESERVA', idReserva: null }), 'ADMINISTRADOR')).toEqual([]);
    expect(acoesDaRetirada(item({ origem: 'LOCACAO', idLocacao: null }), 'ADMINISTRADOR')).toEqual([]);
  });
});

describe('idLocacaoParaRegistrarDevolucao (quem pode encerrar a locação)', () => {
  it('ATENDENTE e ADMINISTRADOR recebem o id da locação para "Registrar devolução"', () => {
    expect(idLocacaoParaRegistrarDevolucao(LOCACAO_ATRASADA, 'ATENDENTE')).toBe(10);
    expect(idLocacaoParaRegistrarDevolucao(LOCACAO_ATRASADA, 'ADMINISTRADOR')).toBe(10);
  });

  it('os demais cargos e a sessão sem cargo não recebem o botão', () => {
    for (const cargo of ['VENDEDOR', 'FINANCEIRO', 'GESTOR_FROTA', 'ADMINISTRATIVO', null] as const) {
      expect(idLocacaoParaRegistrarDevolucao(LOCACAO_ATRASADA, cargo)).toBeNull();
    }
  });

  it('devolução de origem RESERVA nunca tem o botão, mesmo para quem encerra', () => {
    expect(idLocacaoParaRegistrarDevolucao(DEVOLUCAO_RESERVA, 'ADMINISTRADOR')).toBeNull();
  });
});

describe('idLocacaoParaRegistrarDevolucao: origem LOCACAO sem id', () => {
  it('locação sem id da locação não recebe o botão, mesmo para quem encerra', () => {
    expect(idLocacaoParaRegistrarDevolucao(item({ origem: 'LOCACAO', idLocacao: null }), 'ADMINISTRADOR')).toBeNull();
    expect(idLocacaoParaRegistrarDevolucao(item({ origem: 'LOCACAO', idLocacao: null }), 'ATENDENTE')).toBeNull();
  });
});

describe('chaveDoItem e rotuloCodigoDoItem (linhas e código como aparecem na tela)', () => {
  it('a chave usa o id da locação antes do da reserva, nas duas listas', () => {
    expect(chaveDoItem(item({ origem: 'LOCACAO', idLocacao: 9, idReserva: 8 }))).toBe('LOCACAO-9');
    expect(chaveDoItem(item({ origem: 'RESERVA', idReserva: 1 }))).toBe('RESERVA-1');
  });

  it('o código com "#" só quando a reserva tem código do servidor; sem código, o texto de antes (ou vazio)', () => {
    expect(rotuloCodigoDoItem(item({ origem: 'RESERVA', idReserva: 1, codigoReserva: 'AV-00001' }))).toBe('#AV-00001');
    expect(rotuloCodigoDoItem(item({ origem: 'RESERVA', idReserva: 1, codigoReserva: null }))).toBe('');
    expect(rotuloCodigoDoItem(item({ origem: 'LOCACAO', idLocacao: 5, codigoReserva: null }))).toMatch(/5/);
  });
});

describe('cargos do contrato de locação (tela 08, D6)', () => {
  it('só ATENDENTE e ADMINISTRADOR emitem o contrato, e a lista é a mesma usada pela rota', () => {
    expect([...CARGOS_CONTRATO_LOCACAO].sort()).toEqual(['ADMINISTRADOR', 'ATENDENTE']);
    expect(podeEmitirContratoLocacao('ATENDENTE')).toBe(true);
    expect(podeEmitirContratoLocacao('ADMINISTRADOR')).toBe(true);
    for (const cargo of ['ADMINISTRATIVO', 'GESTOR_FROTA', 'VENDEDOR', 'FINANCEIRO', null] as const) {
      expect(podeEmitirContratoLocacao(cargo)).toBe(false);
    }
  });
});
