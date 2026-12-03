import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO,
  MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO,
  MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA,
  MENSAGEM_COMPRAS_TENTAR_NOVAMENTE,
  MENSAGEM_COMPRAS_PERIODO_APLICAR,
  MENSAGEM_COMPRAS_LIMPAR_FILTROS,
  MENSAGEM_COMPRAS_ERRO_FILTRO_LOCADORAS,
  MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO,
  MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
  mensagemComprasLocacaoOriginada,
  mensagemComprasPeriodoLimite,
  mensagemComprasNomeItens,
  mensagemComprasRodapeItens,
  mensagemComprasParcelas,
  mensagemComprasPeriodoAplicado,
  mensagemComprasGavetaReserva,
  mensagemComprasGavetaLocacao,
  mensagemComprasGavetaVenda,
  mensagemComprasGavetaProposta,
  MENSAGEM_COMPRAS_MENU_VISAO,
  MENSAGEM_COMPRAS_SUBTITULO,
  MENSAGEM_COMPRAS_SEM_PERIODO,
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  MENSAGEM_COMPRAS_CODIGO_ERRO_RESERVA,
  MENSAGEM_COMPRAS_CODIGO_ERRO_NUMERO,
  mensagemComprasAvisoCorteLocadoras,
  MENSAGEM_COMPRAS_VISAO_ERRO,
} from '@/lib/mensagensPlataformaCompras';
import * as mensagens from '@/lib/mensagens';
// Código-fonte do back-end lido como texto (Vite, ?raw): se a frase mudar lá, este teste falha.
import codigoServidorReserva from '../../../backend/AutoVia.Helpers/ConstantsMessage.Reserva.cs?raw';
import codigoServidorLocacao from '../../../backend/AutoVia.Helpers/ConstantsMessage.Locacao.cs?raw';
import codigoServidorVenda from '../../../backend/AutoVia.Helpers/ConstantsMessage.Venda.cs?raw';
import codigoServidorProposta from '../../../backend/AutoVia.Helpers/ConstantsMessage.PropostaCompra.cs?raw';
import codigoServidorPainel from '../../../backend/AutoVia.Helpers/ConstantsMessage.Painel.cs?raw';
import codigoServidorPlataformaCompras from '../../../backend/AutoVia.Helpers/ConstantsMessage.PlataformaCompras.cs?raw';

describe('textos do servidor espelhados (origem: ConstantsMessage)', () => {
  it('404 da reserva, da locação, da venda e da proposta continuam iguais no servidor', () => {
    expect(codigoServidorReserva).toContain(`"${MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA}"`);
    expect(codigoServidorLocacao).toContain(`"${MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA}"`);
    expect(codigoServidorVenda).toContain(`"${MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA}"`);
    expect(codigoServidorProposta).toContain(`"${MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA}"`);
  });

  it('período incompleto e intervalo continuam iguais no servidor', () => {
    expect(codigoServidorPainel).toContain(`"${MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO}"`);
    expect(codigoServidorPainel).toContain(`"${MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO}"`);
  });
});

describe('textos reaproveitados e erros de período (contrato plataforma-alugueis)', () => {
  it('404 com a frase exata do contrato', () => {
    expect([
      MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
      MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA,
      MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA,
      MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA,
    ]).toEqual([
      'A reserva não foi encontrada.',
      'A locação informada não foi encontrada.',
      'Venda não encontrada.',
      'Proposta de compra não encontrada.',
    ]);
  });

  it('período: incompleto e intervalo com a frase exata', () => {
    expect(MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO).toBe(
      'Informe a data inicial e a final do período, ou deixe as duas em branco.',
    );
    expect(MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO).toBe('A data inicial do período não pode ser maior que a final.');
  });

  it('período: passar de 12 meses é igual ao modelo do servidor (ErroPlataformaPeriodoLimite, com {0} = 12)', () => {
    const modelo = /ErroPlataformaPeriodoLimite = "([^"]+)"/.exec(codigoServidorPlataformaCompras)?.[1];
    expect(modelo).toBe('O período não pode passar de {0} meses.');
    expect(mensagemComprasPeriodoLimite(12)).toBe(modelo?.replace('{0}', '12'));
  });

  it('reaproveitados apontam para o texto já existente (aplicar, limpar, tentar de novo, locadoras, etiqueta)', () => {
    expect([
      MENSAGEM_COMPRAS_PERIODO_APLICAR,
      MENSAGEM_COMPRAS_LIMPAR_FILTROS,
      MENSAGEM_COMPRAS_TENTAR_NOVAMENTE,
      MENSAGEM_COMPRAS_ERRO_FILTRO_LOCADORAS,
      MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA,
    ]).toEqual([
      'Aplicar',
      'Limpar filtros',
      'Tentar novamente',
      'Não foi possível carregar as locadoras.',
      'Locadora desativada',
    ]);
  });
});

describe('textos de tela da área de compras', () => {
  it('menu, subtítulo e sem período', () => {
    expect([MENSAGEM_COMPRAS_MENU_VISAO, MENSAGEM_COMPRAS_SUBTITULO, MENSAGEM_COMPRAS_SEM_PERIODO]).toEqual([
      'Visão da plataforma',
      'Consulta de todas as locadoras. Nenhum dado de cliente é exibido.',
      'Sem período: todos os registros.',
    ]);
    expect(mensagemComprasPeriodoAplicado('01/11/2026', '30/11/2026')).toBe('Período de 01/11/2026 até 30/11/2026.');
  });

  it('aviso de limite, códigos e corte das locadoras', () => {
    expect([MENSAGEM_COMPRAS_AVISO_LIMITE, MENSAGEM_COMPRAS_CODIGO_ERRO_RESERVA, MENSAGEM_COMPRAS_CODIGO_ERRO_NUMERO]).toEqual([
      'Mostrando as 100 mais recentes. Use as datas ou os filtros para refinar.',
      'Informe o código no formato AV-00123 ou apenas o número.',
      'Informe apenas o número.',
    ]);
    expect(mensagemComprasAvisoCorteLocadoras(200)).toBe('O filtro mostra só as 200 primeiras locadoras, por nome.');
    expect(mensagemComprasAvisoCorteLocadoras(50)).toBe('O filtro mostra só as 50 primeiras locadoras, por nome.');
  });

  it('os quatro títulos de erro da gaveta, com o texto escrito por extenso', () => {
    expect([
      MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA,
      MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO,
      MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
      MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
    ]).toEqual([
      'Não foi possível carregar a reserva.',
      'Não foi possível carregar a locação.',
      'Não foi possível carregar a venda.',
      'Não foi possível carregar a proposta.',
    ]);
  });

  it('erro da visão geral e de cada erro de listagem', () => {
    expect(MENSAGEM_COMPRAS_VISAO_ERRO).toBe('Não foi possível carregar a visão da plataforma.');
    expect(mensagens.MENSAGEM_COMPRAS_ERRO_RESERVAS).toBe('Não foi possível carregar as reservas.');
    expect(mensagens.MENSAGEM_COMPRAS_ERRO_LOCACOES).toBe('Não foi possível carregar as locações.');
    expect(mensagens.MENSAGEM_COMPRAS_ERRO_VENDAS).toBe('Não foi possível carregar as vendas.');
    expect(mensagens.MENSAGEM_COMPRAS_ERRO_PROPOSTAS).toBe('Não foi possível carregar as propostas.');
  });

  it('rodapé: singular para um e plural nos demais, inclusive zero', () => {
    expect([
      mensagemComprasRodapeItens('reserva', 1),
      mensagemComprasRodapeItens('reserva', 2),
      mensagemComprasRodapeItens('locacao', 1),
      mensagemComprasRodapeItens('locacao', 0),
      mensagemComprasRodapeItens('venda', 1),
      mensagemComprasRodapeItens('proposta', 3),
    ]).toEqual(['1 reserva', '2 reservas', '1 locação', '0 locações', '1 venda', '3 propostas']);
  });

  it('nome dos itens: singular para um, plural nos demais, as quatro palavras (sem fatiar o rodapé)', () => {
    expect([
      mensagemComprasNomeItens('reserva', 1),
      mensagemComprasNomeItens('reserva', 0),
      mensagemComprasNomeItens('reserva', 2),
      mensagemComprasNomeItens('locacao', 1),
      mensagemComprasNomeItens('locacao', 137),
      mensagemComprasNomeItens('venda', 1),
      mensagemComprasNomeItens('venda', 2),
      mensagemComprasNomeItens('proposta', 1),
      mensagemComprasNomeItens('proposta', 3),
    ]).toEqual(['reserva', 'reservas', 'reservas', 'locação', 'locações', 'venda', 'vendas', 'proposta', 'propostas']);
  });

  it('parcelas e títulos da gaveta', () => {
    expect(mensagemComprasParcelas(48, 'R$ 890,00')).toBe('48x de R$ 890,00');
    expect([
      mensagemComprasGavetaReserva('AV-00123'),
      mensagemComprasGavetaLocacao(7),
      mensagemComprasGavetaVenda(8),
      mensagemComprasGavetaProposta(11),
    ]).toEqual(['Reserva AV-00123', 'Locação nº 7', 'Venda nº 8', 'Proposta nº 11']);
  });

  it('situações de reserva, locação e veículo não têm rótulo próprio aqui (vêm de ROTULO_STATUS_* em @/types/enums)', () => {
    const removidos = [
      'MENSAGEM_COMPRAS_SITUACAO_CONFIRMADA',
      'MENSAGEM_COMPRAS_SITUACAO_FINALIZADA',
      'MENSAGEM_COMPRAS_SITUACAO_VEICULO_VENDIDO',
      'MENSAGEM_COMPRAS_SITUACAO_VEICULO_BAIXADO',
      'ROTULO_COMPRAS_SITUACAO_RESERVA',
      'ROTULO_COMPRAS_SITUACAO_LOCACAO',
      'ROTULO_COMPRAS_SITUACAO_VEICULO',
    ];
    expect(removidos.filter((nome) => nome in mensagens)).toEqual([]);
  });

  it('linha da locação originada: número e situação do mapa de locação', () => {
    expect(mensagemComprasLocacaoOriginada(12, 'Em andamento')).toBe('Nº 12 (Em andamento)');
  });
});

describe('reexportação por @/lib/mensagens', () => {
  it('os textos novos chegam por mensagens.ts', () => {
    expect(mensagens.MENSAGEM_COMPRAS_MENU_VISAO).toBe('Visão da plataforma');
    expect(mensagens.mensagemComprasPeriodoLimite(12)).toBe('O período não pode passar de 12 meses.');
  });
});
