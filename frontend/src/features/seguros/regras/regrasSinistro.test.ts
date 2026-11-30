import { describe, expect, it } from 'vitest';
import type { RegistroHistoricoSinistro } from '@/types/sinistros';
import {
  codigoSinistro,
  deveAvisarErroForaDaJanela,
  historicoMaisRecentePrimeiro,
  iniciaisAutor,
  janelaEtapaVisivel,
  lerIdSinistro,
  montarEtapas,
  proximosStatus,
} from './regrasSinistro';

function registro(id: number, anterior: RegistroHistoricoSinistro['statusAnterior'], novo: RegistroHistoricoSinistro['statusNovo'], parcial: Partial<RegistroHistoricoSinistro> = {}): RegistroHistoricoSinistro {
  return {
    idSinistroHistorico: id,
    statusAnterior: anterior,
    statusNovo: novo,
    origem: 'FUNCIONARIO',
    autor: 'Carlos Mendes',
    observacao: null,
    dataAlteracao: `2026-11-1${5 + id}T10:00:00`,
    dataAlteracaoStr: `1${5 + id}/11/2026 10:00`,
    ...parcial,
  };
}

const ABERTURA = registro(1, null, 'ABERTO', { observacao: 'Boletim registrado' });
const ANALISE = registro(2, 'ABERTO', 'EM_ANALISE', { origem: 'SEGURADORA', autor: 'Seguradora', observacao: 'Vistoria pericial agendada' });
const APROVACAO = registro(3, 'EM_ANALISE', 'APROVADO', { autor: 'Ana Souza' });
const NEGATIVA = registro(3, 'EM_ANALISE', 'NEGADO', { autor: 'Ana Souza', observacao: 'Fora da cobertura' });
const ENCERRAMENTO = registro(4, 'APROVADO', 'ENCERRADO');

describe('próximos status e etapas do progresso', () => {
  it('próximos status pelos caminhos permitidos', () => {
    expect(proximosStatus('ABERTO')).toEqual(['EM_ANALISE']);
    expect(proximosStatus('EM_ANALISE')).toEqual(['APROVADO', 'NEGADO']);
    expect(proximosStatus('APROVADO')).toEqual(['ENCERRADO']);
    expect(proximosStatus('NEGADO')).toEqual(['ENCERRADO']);
    expect(proximosStatus('ENCERRADO')).toEqual([]);
  });

  it('ABERTO: a primeira etapa é a atual, com a data, o autor e a observação da abertura; as demais ficam pendentes, sem data, autor nem observação', () => {
    const etapas = montarEtapas('ABERTO', [ABERTURA]);

    expect(etapas.map((e) => e.situacao)).toEqual(['atual', 'pendente', 'pendente', 'pendente']);
    expect(etapas[0]).toMatchObject({
      titulo: 'Registro da Ocorrência',
      dataStr: '16/11/2026 10:00',
      autor: 'Carlos Mendes',
      observacao: 'Boletim registrado',
    });
    expect(etapas[1]).toMatchObject({ dataStr: null, autor: null, observacao: null });
  });

  it('EM_ANALISE: a etapa 1 concluída com autor, observação e data; a 2 atual sem autor no texto; as demais pendentes', () => {
    const etapas = montarEtapas('EM_ANALISE', [ABERTURA, ANALISE]);

    expect(etapas.map((e) => e.situacao)).toEqual(['concluida', 'atual', 'pendente', 'pendente']);
    expect(etapas[0]).toMatchObject({ autor: 'Carlos Mendes', observacao: 'Boletim registrado', dataStr: '16/11/2026 10:00' });
    expect(etapas[1]).toMatchObject({ autor: 'Seguradora', observacao: 'Vistoria pericial agendada', dataStr: '17/11/2026 10:00' });
    expect(etapas[2].dataStr).toBeNull();
    expect(etapas[2].negado).toBe(false);
  });

  it('APROVADO: a etapa 3 é a atual com o título de aprovação e a data da aprovação; o encerramento fica pendente', () => {
    const etapas = montarEtapas('APROVADO', [ABERTURA, ANALISE, APROVACAO]);

    expect(etapas.map((e) => e.situacao)).toEqual(['concluida', 'concluida', 'atual', 'pendente']);
    expect(etapas[2]).toMatchObject({ titulo: 'Aprovação & Reparo', autor: 'Ana Souza', dataStr: '18/11/2026 10:00', negado: false });
    expect(etapas[3].titulo).toBe('Encerramento');
  });

  it('NEGADO: a etapa 3 é a atual, com o título de negativa e marcada como negado', () => {
    const etapas = montarEtapas('NEGADO', [ABERTURA, ANALISE, NEGATIVA]);

    expect(etapas.map((e) => e.situacao)).toEqual(['concluida', 'concluida', 'atual', 'pendente']);
    expect(etapas[2]).toMatchObject({ titulo: 'Negativa da Seguradora', autor: 'Ana Souza', observacao: 'Fora da cobertura', negado: true });
  });

  it('ENCERRADO pela aprovação: todas concluídas, com o autor do encerramento na última', () => {
    const etapas = montarEtapas('ENCERRADO', [ABERTURA, ANALISE, APROVACAO, ENCERRAMENTO]);

    expect(etapas.map((e) => e.situacao)).toEqual(['concluida', 'concluida', 'concluida', 'concluida']);
    expect(etapas[3]).toMatchObject({ titulo: 'Encerramento', autor: 'Carlos Mendes', dataStr: '19/11/2026 10:00' });
    expect(etapas[2].titulo).toBe('Aprovação & Reparo');
  });

  it('ENCERRADO depois da negativa: o título da terceira continua sendo o de negativa', () => {
    const etapas = montarEtapas('ENCERRADO', [ABERTURA, ANALISE, NEGATIVA, registro(4, 'NEGADO', 'ENCERRADO')]);

    expect(etapas[2].titulo).toBe('Negativa da Seguradora');
    expect(etapas[2].negado).toBe(true);
  });
});

describe('frase das etapas que ainda não aconteceram (N6, aprovada em 30/11/2026)', () => {
  const FRASE_ANALISE = 'Aguardando a análise da seguradora.';
  const FRASE_APROVACAO = 'Aguardando autorização de reparo e liberação de ordem de fornecimento de peças originais.';
  const FRASE_ENCERRAMENTO = 'Reparo finalizado na concessionária credenciada, franquia apurada e liberação para frota ativa.';

  it.each([
    ['ABERTO', [ABERTURA], [null, FRASE_ANALISE, FRASE_APROVACAO, FRASE_ENCERRAMENTO]],
    ['EM_ANALISE', [ABERTURA, ANALISE], [null, null, FRASE_APROVACAO, FRASE_ENCERRAMENTO]],
    ['APROVADO', [ABERTURA, ANALISE, APROVACAO], [null, null, null, FRASE_ENCERRAMENTO]],
    ['NEGADO', [ABERTURA, ANALISE, NEGATIVA], [null, null, null, null]],
    ['ENCERRADO', [ABERTURA, ANALISE, APROVACAO, ENCERRAMENTO], [null, null, null, null]],
  ] as const)('%s: a frase aparece só na etapa pendente (a negativa deixa a etapa 4 sem frase)', (status, historico, frases) => {
    const etapas = montarEtapas(status, [...historico]);

    expect(etapas.map((e) => e.fraseAguardando)).toEqual([...frases]);
  });

  it('a frase nunca aparece na etapa atual nem na concluída, mesmo quando o texto existe para a etapa', () => {
    const emAnalise = montarEtapas('EM_ANALISE', [ABERTURA, ANALISE]);

    expect(emAnalise[1].situacao).toBe('atual');
    expect(emAnalise[1].fraseAguardando).toBeNull();
    expect(emAnalise[0].fraseAguardando).toBeNull();
  });
});

describe('janela "Atualizar etapa" visível (L1: erro que chega com a janela fechada vai para o aviso)', () => {
  it('visível só quando foi aberta e há próximo status para oferecer', () => {
    expect(janelaEtapaVisivel(true, ['EM_ANALISE'])).toBe(true);
    expect(janelaEtapaVisivel(false, ['EM_ANALISE'])).toBe(false);
  });

  it('sem opções (encerrado ou mudado por outra pessoa), a janela não aparece mesmo aberta', () => {
    expect(janelaEtapaVisivel(true, proximosStatus('ENCERRADO'))).toBe(false);
    expect(janelaEtapaVisivel(true, [])).toBe(false);
  });
});

describe('erro de atualização fora da janela (F1: deriva do estado, não da ordem dos callbacks)', () => {
  it('avisa só quando há erro e a janela não está visível', () => {
    const erro = new Error('Sinistro já encerrado.');

    expect(deveAvisarErroForaDaJanela(erro, false)).toBe(true);
    expect(deveAvisarErroForaDaJanela(erro, true)).toBe(false);
  });

  it('sem erro, nunca avisa (com a janela visível ou não)', () => {
    expect(deveAvisarErroForaDaJanela(null, false)).toBe(false);
    expect(deveAvisarErroForaDaJanela(undefined, false)).toBe(false);
    expect(deveAvisarErroForaDaJanela(null, true)).toBe(false);
  });
});

describe('código, iniciais, id e ordem', () => {
  it('código "SIN-{ano da abertura}-{id com 4 dígitos}", id maior que 4 dígitos aparece inteiro', () => {
    expect(codigoSinistro({ idSinistro: 892, dataAbertura: '2026-11-16T14:35:00' })).toBe('SIN-2026-0892');
    expect(codigoSinistro({ idSinistro: 7, dataAbertura: '2025-03-02T08:00:00' })).toBe('SIN-2025-0007');
    expect(codigoSinistro({ idSinistro: 12345, dataAbertura: '2026-11-16T14:35:00' })).toBe('SIN-2026-12345');
  });

  it('iniciais, id da rota e ordem do histórico', () => {
    expect(iniciaisAutor('Carlos Mendes')).toBe('CM');
    expect(iniciaisAutor('Ana Maria Souza')).toBe('AS');
    expect(iniciaisAutor('Seguradora')).toBe('SE');
    expect(lerIdSinistro('892')).toBe(892);
    expect(lerIdSinistro('0')).toBeNull();
    expect(lerIdSinistro('x')).toBeNull();
    expect(historicoMaisRecentePrimeiro([ABERTURA, ANALISE]).map((r) => r.idSinistroHistorico)).toEqual([2, 1]);
  });
});
