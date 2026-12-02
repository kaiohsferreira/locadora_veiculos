import { describe, expect, it } from 'vitest';
import {
  mensagemLocadorasRodapeItens,
  mensagemLocadoraAcao,
  mensagemLocadoraAcaoDetalhes,
  mensagemLocadoraConfirmarTexto,
  MENSAGEM_LOCADORAS_BUSCA,
  MENSAGEM_LOCADORAS_CONFIRMAR_TITULO,
  MENSAGEM_LOCADORAS_ERRO_DETALHE,
  MENSAGEM_LOCADORAS_ERRO_LISTA,
  MENSAGEM_LOCADORAS_FILTRO_GRUPO,
  MENSAGEM_LOCADORAS_GAVETA_TITULO,
  MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA,
  MENSAGEM_LOCADORAS_SUCESSO_REATIVADA,
  MENSAGEM_LOCADORAS_VAZIO,
  MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO,
  MENSAGEM_PLATAFORMA_DESCRICAO_LOCADORAS,
  MENSAGEM_PLATAFORMA_LOCADORAS,
  MENSAGEM_PLATAFORMA_TITULO_LOCADORAS,
  TEXTO_SERVIDOR_LOCADORA_NAO_ENCONTRADA,
  TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA,
} from '@/lib/mensagensPlataformaLocadoras';
// Código-fonte do back-end lido como texto (Vite, ?raw): se a frase mudar lá, este teste falha.
import codigoServidorLocadoraCliente from '../../../backend/AutoVia.Helpers/ConstantsMessage.ClienteLocadora.cs?raw';
import codigoServidorPlataformaLocadora from '../../../backend/AutoVia.Helpers/ConstantsMessage.PlataformaLocadora.cs?raw';

describe('textos do servidor espelhados (origem: ConstantsMessage)', () => {
  it('a frase de locadora não encontrada continua igual no servidor', () => {
    expect(codigoServidorLocadoraCliente).toContain(`"${TEXTO_SERVIDOR_LOCADORA_NAO_ENCONTRADA}"`);
  });

  it('a frase do 409 de desativar a operadora continua igual no servidor (ErroPlataformaOperadoraNaoDesativa)', () => {
    expect(codigoServidorPlataformaLocadora).toContain(`"${TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA}"`);
  });
});

describe('textos de tela da locadora (contrato plataforma-locadoras)', () => {
  it('título, descrição e menu', () => {
    expect([MENSAGEM_PLATAFORMA_LOCADORAS, MENSAGEM_PLATAFORMA_TITULO_LOCADORAS, MENSAGEM_PLATAFORMA_DESCRICAO_LOCADORAS]).toEqual([
      'Locadoras',
      'Locadoras da plataforma',
      'Todas as locadoras cadastradas, com a situação e os números de cada uma.',
    ]);
  });

  it('busca e grupo do filtro', () => {
    expect([MENSAGEM_LOCADORAS_BUSCA, MENSAGEM_LOCADORAS_FILTRO_GRUPO]).toEqual([
      'Buscar por nome ou CNPJ',
      'Situação das locadoras',
    ]);
  });

  it('rodapé: "locadora" só para exatamente uma; "locadoras" nos demais', () => {
    expect([mensagemLocadorasRodapeItens(0), mensagemLocadorasRodapeItens(1), mensagemLocadorasRodapeItens(2)]).toEqual([
      'locadoras',
      'locadora',
      'locadoras',
    ]);
  });

  it('gaveta, confirmação, avisos, vazio e erro', () => {
    expect([MENSAGEM_LOCADORAS_GAVETA_TITULO, MENSAGEM_LOCADORAS_CONFIRMAR_TITULO]).toEqual(['Detalhes da locadora', 'Desativar locadora']);
    expect([MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA, MENSAGEM_LOCADORAS_SUCESSO_REATIVADA]).toEqual([
      'Locadora desativada.',
      'Locadora reativada.',
    ]);
    expect([MENSAGEM_LOCADORAS_VAZIO, MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO]).toEqual([
      'Nenhuma locadora encontrada.',
      'Nenhuma locadora encontrada com esses filtros.',
    ]);
    expect([MENSAGEM_LOCADORAS_ERRO_LISTA, MENSAGEM_LOCADORAS_ERRO_DETALHE]).toEqual([
      'Não foi possível carregar as locadoras.',
      'Não foi possível carregar os dados da locadora.',
    ]);
  });

  it('nomes acessíveis dos botões da linha', () => {
    expect(mensagemLocadoraAcaoDetalhes('Atlas')).toBe('Detalhes da locadora Atlas');
    expect(mensagemLocadoraAcao('Desativar', 'Atlas')).toBe('Desativar locadora Atlas');
    expect(mensagemLocadoraAcao('Reativar', 'Orion')).toBe('Reativar locadora Orion');
  });
});

const ABERTURA = 'Desativar Atlas? A equipe perde o acesso em até 1 minuto e os veículos saem da busca.';
const FECHAMENTO = 'Você pode reativar depois.';
const CONSEQUENCIA_PLURAL =
  'Elas não são canceladas, mas ninguém da locadora poderá atendê-las até você reativar.';
const CONSEQUENCIA_SINGULAR = 'Ela não é cancelada, mas ninguém da locadora poderá atendê-la até você reativar.';

describe('mensagemLocadoraConfirmarTexto (concordância da contagem)', () => {
  it('0 e 0: sem a consequência; a frase "Não há..." no lugar dos números', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 0, 0)).toBe(
      `${ABERTURA} Não há reservas nem locações em andamento. ${FECHAMENTO}`,
    );
  });

  it('1 e 0: a locação zerada some; "1 reserva", consequência singular', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 1, 0)).toBe(
      `${ABERTURA} Há 1 reserva em andamento. ${CONSEQUENCIA_SINGULAR} ${FECHAMENTO}`,
    );
  });

  it('0 e 1: a reserva zerada some; "1 locação", consequência singular', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 0, 1)).toBe(
      `${ABERTURA} Há 1 locação em andamento. ${CONSEQUENCIA_SINGULAR} ${FECHAMENTO}`,
    );
  });

  it('2 e 0: "2 reservas em andamento", consequência plural', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 2, 0)).toBe(
      `${ABERTURA} Há 2 reservas em andamento. ${CONSEQUENCIA_PLURAL} ${FECHAMENTO}`,
    );
  });

  it('2 e 1: "2 reservas e 1 locação", consequência plural', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 2, 1)).toBe(
      `${ABERTURA} Há 2 reservas e 1 locação em andamento. ${CONSEQUENCIA_PLURAL} ${FECHAMENTO}`,
    );
  });

  it('1 e 1: singular nas duas, mas a consequência fica no plural (soma 2)', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 1, 1)).toBe(
      `${ABERTURA} Há 1 reserva e 1 locação em andamento. ${CONSEQUENCIA_PLURAL} ${FECHAMENTO}`,
    );
  });

  it('2 e 5: plural nas duas e consequência plural', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas', 2, 5)).toBe(
      `${ABERTURA} Há 2 reservas e 5 locações em andamento. ${CONSEQUENCIA_PLURAL} ${FECHAMENTO}`,
    );
  });
});
