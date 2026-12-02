import { describe, expect, it } from 'vitest';
import {
  idLocadoraDaUrl,
  montarFiltroLocadoras,
  OPCOES_SITUACAO_LOCADORAS,
  TAMANHO_MAXIMO_BUSCA_LOCADORAS,
  TAMANHO_PAGINA_LOCADORAS,
  temFiltroLocadoras,
} from './parametros';
import { linhaSecundariaLocadora, montarEnderecoLocadora, rotuloCidadeUf } from './apresentacao';
import { dataSemHora, juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { VALOR_AUSENTE } from '@/lib/formatters';
import { mensagemLocadoraConfirmarTexto } from '@/lib/mensagens';
import type { LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';

describe('montarFiltroLocadoras', () => {
  it('leva página, tamanho fixo e situação; sem busca, não manda o parâmetro', () => {
    expect(montarFiltroLocadoras(2, '   ', 'ATIVAS')).toEqual({ pagina: 2, tamanhoPagina: TAMANHO_PAGINA_LOCADORAS, situacao: 'ATIVAS' });
  });

  it('apara a busca e corta em 60 caracteres', () => {
    const longa = `  ${'a'.repeat(80)}  `;
    const filtro = montarFiltroLocadoras(1, longa, 'TODAS');
    expect(filtro.busca).toBe('a'.repeat(TAMANHO_MAXIMO_BUSCA_LOCADORAS));
  });
});

describe('temFiltroLocadoras', () => {
  it('sem busca e em Todas, não há filtro; com qualquer um dos dois, há', () => {
    expect(temFiltroLocadoras('', 'TODAS')).toBe(false);
    expect(temFiltroLocadoras('Atlas', 'TODAS')).toBe(true);
    expect(temFiltroLocadoras('', 'DESATIVADAS')).toBe(true);
  });
});

describe('idLocadoraDaUrl', () => {
  it('aceita só inteiro positivo na forma decimal', () => {
    expect(idLocadoraDaUrl('12')).toBe(12);
    expect(idLocadoraDaUrl('0')).toBeNull();
    expect(idLocadoraDaUrl('-3')).toBeNull();
    expect(idLocadoraDaUrl('1.5')).toBeNull();
    expect(idLocadoraDaUrl('abc')).toBeNull();
    expect(idLocadoraDaUrl('')).toBeNull();
    expect(idLocadoraDaUrl(null)).toBeNull();
    expect(idLocadoraDaUrl('99999999999999')).toBeNull();
  });
});

describe('opções e situação inicial', () => {
  it('as três opções na ordem da tela', () => {
    expect(OPCOES_SITUACAO_LOCADORAS.map((opcao) => opcao.valor)).toEqual(['TODAS', 'ATIVAS', 'DESATIVADAS']);
    expect(OPCOES_SITUACAO_LOCADORAS.map((opcao) => opcao.rotulo)).toEqual(['Todas', 'Ativas', 'Desativadas']);
  });
});

describe('apresentação da locadora', () => {
  it('cidade e UF na mesma célula; sem dado, o valor ausente', () => {
    expect(rotuloCidadeUf('Campinas', 'SP')).toBe('Campinas/SP');
    expect(rotuloCidadeUf('', '')).toBe(VALOR_AUSENTE);
    expect(rotuloCidadeUf('Campinas', '')).toBe('Campinas');
  });

  it('texto que vem vazio vira o valor ausente', () => {
    expect(textoOuAusente(null)).toBe(VALOR_AUSENTE);
    expect(textoOuAusente('   ')).toBe(VALOR_AUSENTE);
    expect(textoOuAusente('contato@x.example')).toBe('contato@x.example');
  });

  const base: LocadoraPlataformaDetalhe = {
    idEmpresa: 1,
    nomeFantasia: 'A',
    razaoSocial: 'B',
    cnpj: '',
    cidade: '',
    uf: '',
    ativo: true,
    dataCadastro: '',
    totalVeiculos: 0,
    totalFuncionariosAtivos: 0,
    email: null,
    telefone: null,
    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    totalFuncionariosInativos: 0,
    totalClientesAprovados: 0,
    totalReservasAbertas: 0,
    totalLocacoesAbertas: 0,
  };

  it('endereço numa linha, com o CEP formatado; sem dado, o valor ausente', () => {
    expect(montarEnderecoLocadora({ ...base, logradouro: 'Rua A', numero: '100', bairro: 'Centro', cep: '13010000' })).toBe(
      'Rua A, 100 - Centro - 13010-000',
    );
    expect(montarEnderecoLocadora(base)).toBe(VALOR_AUSENTE);
  });
});

describe('segunda linha das células juntas', () => {
  it('Locadora: "{razão social} · {cidade/UF}"; o que faltar some sem separador', () => {
    expect(linhaSecundariaLocadora('Atlas Veículos Ltda', 'Campinas', 'SP')).toBe('Atlas Veículos Ltda · Campinas/SP');
    expect(linhaSecundariaLocadora('Atlas Veículos Ltda', '', '')).toBe('Atlas Veículos Ltda');
    expect(linhaSecundariaLocadora('', 'Campinas', 'SP')).toBe('Campinas/SP');
  });

  it('juntarPartes ignora partes vazias ou ausentes', () => {
    expect(juntarPartes(['a', null, undefined, ' ', 'b'])).toBe('a · b');
  });
});

describe('data de cadastro na tabela', () => {
  it('"dd/MM/yyyy HH:mm" vira só a data; outro texto aparece como veio', () => {
    expect(dataSemHora('01/11/2026 14:32')).toBe('01/11/2026');
    expect(dataSemHora('01/11/2026')).toBe('01/11/2026');
    expect(dataSemHora('ontem às 14h')).toBe('ontem às 14h');
  });
});

describe('texto da confirmação de desativar', () => {
  it('leva o nome e os dois números formatados, e a frase inteira', () => {
    expect(mensagemLocadoraConfirmarTexto('Atlas Locadora', 3, 1200)).toBe(
      'Desativar Atlas Locadora? A equipe perde o acesso em até 1 minuto e os veículos saem da busca. ' +
        'Há 3 reservas e 1.200 locações em andamento. Elas não são canceladas, mas ninguém da locadora poderá atendê-las até você reativar. ' +
        'Você pode reativar depois.',
    );
  });
});
