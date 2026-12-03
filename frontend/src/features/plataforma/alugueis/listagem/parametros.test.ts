import { describe, expect, it } from 'vitest';
import {
  lerEstadoListagem,
  lerSituacaoListagem,
  montarFiltroLista,
  type EstadoListagem,
} from '@/features/plataforma/compartilhado/parametrosListagem';
import type { FiltroReservas, SituacaoLocacao, SituacaoReserva } from '@/types/plataformaCompras';
import { PARAMETRO_RESERVA, SITUACOES_LOCACAO, SITUACOES_RESERVA } from './parametros';

describe('situação de aluguéis: cada aba tem a sua lista', () => {
  it('situação: só os valores da lista da aba (locação não aceita ATIVA, reserva não aceita EM_ANDAMENTO)', () => {
    expect(lerSituacaoListagem('ATIVA', SITUACOES_RESERVA)).toBe('ATIVA');
    expect(lerSituacaoListagem('ATIVA', SITUACOES_LOCACAO)).toBeUndefined();
    expect(lerSituacaoListagem('EM_ANDAMENTO', SITUACOES_LOCACAO)).toBe('EM_ANDAMENTO');
    expect(lerSituacaoListagem('EM_ANDAMENTO', SITUACOES_RESERVA)).toBeUndefined();
  });
});

describe('filtros de aluguéis a partir do endereço', () => {
  it('sem parâmetros, o filtro de reservas não manda datas (o servidor decide)', () => {
    const estado = lerEstadoListagem(new URLSearchParams(''), SITUACOES_RESERVA, PARAMETRO_RESERVA);
    const filtro: FiltroReservas = montarFiltroLista<SituacaoReserva>(estado);
    expect(filtro).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect('de' in filtro || 'ate' in filtro).toBe(false);
  });

  it('com endereço completo, o filtro de locações leva locadora, situação, período e página', () => {
    const busca = new URLSearchParams('locadora=3&situacao=EM_ANDAMENTO&de=2026-11-01&ate=2026-11-30&pagina=2&locacao=9');
    const estado: EstadoListagem<SituacaoLocacao> = lerEstadoListagem(busca, SITUACOES_LOCACAO, 'locacao');
    expect(montarFiltroLista<SituacaoLocacao>(estado)).toEqual({
      idLocadora: 3,
      situacao: 'EM_ANDAMENTO',
      de: '2026-11-01',
      ate: '2026-11-30',
      pagina: 2,
      tamanhoPagina: 20,
    });
    expect(estado.idGaveta).toBe(9);
  });
});
