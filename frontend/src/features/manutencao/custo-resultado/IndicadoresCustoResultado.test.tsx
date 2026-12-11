import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndicadoresCustoResultado } from './IndicadoresCustoResultado';
import { RESULTADO_ADMIN, RESULTADO_GESTOR } from './fixturasCustoResultado';

describe('IndicadoresCustoResultado: veículos parados na oficina agora', () => {
  const marcado = renderToStaticMarkup(<IndicadoresCustoResultado dados={RESULTADO_ADMIN} />);

  it('mostra o título, o número em destaque e o percentual da frota', () => {
    expect(marcado).toContain('Veículos parados na oficina agora');
    expect(marcado).toContain('>38<');
    expect(marcado).toContain('veículos (2,8% da frota total)');
  });

  it('a barra acessível diz quantas preventivas e corretivas estão abertas', () => {
    expect(marcado).toContain('aria-label="22 em manutenção preventiva e 16 em corretiva."');
    expect(marcado).toContain('22</strong> preventivas');
    expect(marcado).toContain('16</strong> corretivas');
  });

  it('tempo médio na oficina com o número pronto do servidor', () => {
    expect(marcado).toContain('Tempo médio na oficina');
    expect(marcado).toContain('3,4 dias');
  });

  it('painel escuro: fundo preto e número em tamanho de painel', () => {
    expect(marcado).toContain('bg-preto');
    expect(marcado).toContain('text-numero-painel');
  });
});

describe('IndicadoresCustoResultado: ticket e duração (só com valores)', () => {
  const marcado = renderToStaticMarkup(<IndicadoresCustoResultado dados={RESULTADO_ADMIN} />);

  it('mostra o ticket médio e a duração média do contrato, com os textos do servidor', () => {
    expect(marcado).toContain('Ticket médio por locação');
    expect(marcado).toContain('R$ 1.146,16');
    expect(marcado).toContain('Duração média de contrato');
    expect(marcado).toContain('4,2 diárias');
  });

  it('exatamente 1,0 dia mostra o singular "1,0 diária"', () => {
    const umDia = renderToStaticMarkup(
      <IndicadoresCustoResultado dados={{ ...RESULTADO_ADMIN, duracaoMediaDiarias: 1, duracaoMediaDiariasStr: '1,0' }} />,
    );
    expect(umDia).toContain('1,0 diária<');
    expect(umDia).not.toContain('1,0 diárias');
  });

  it('sem locação faturada (duração nula), o traço no lugar do número e o rótulo continua', () => {
    const semLocacao = renderToStaticMarkup(
      <IndicadoresCustoResultado dados={{ ...RESULTADO_ADMIN, duracaoMediaDiarias: null, duracaoMediaDiariasStr: '' }} />,
    );
    expect(semLocacao).toContain('Duração média de contrato');
    expect(semLocacao).not.toContain('diária');
    expect(semLocacao).toContain('—');
  });

  it('resposta de API antiga, sem os campos de duração: traço e nenhum "undefined"', () => {
    const semCampos = {
      ...RESULTADO_ADMIN,
      duracaoMediaDiarias: undefined,
      duracaoMediaDiariasStr: undefined,
    } as unknown as typeof RESULTADO_ADMIN;
    const antigo = renderToStaticMarkup(<IndicadoresCustoResultado dados={semCampos} />);
    expect(antigo).toContain('Duração média de contrato');
    expect(antigo).not.toContain('diária');
    expect(antigo).not.toContain('undefined');
  });

  it('gestor de frota (sem valores): não mostra ticket nem duração, mas mostra os veículos parados', () => {
    const gestor = renderToStaticMarkup(<IndicadoresCustoResultado dados={RESULTADO_GESTOR} />);
    expect(gestor).not.toContain('Ticket médio por locação');
    expect(gestor).not.toContain('Duração média de contrato');
    expect(gestor).not.toContain('diárias');
    expect(gestor).toContain('Veículos parados na oficina agora');
  });
});

describe('IndicadoresCustoResultado: sem dados', () => {
  it('sem resposta ainda, não renderiza nada (o bloco principal mostra o estado)', () => {
    expect(renderToStaticMarkup(<IndicadoresCustoResultado dados={undefined} />)).toBe('');
  });
});
