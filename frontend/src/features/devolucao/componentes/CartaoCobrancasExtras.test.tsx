import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import { formatarMoeda } from '@/lib/formatters';
import { ErroApi } from '@/types/api';
import type { CalculoCobrancasExtras } from '@/types/cobrancasExtras';
import type { ContextoDevolucao } from '@/types/devolucao';
import { CartaoCobrancasExtras, type CartaoCobrancasExtrasProps } from './CartaoCobrancasExtras';

const calculo: CalculoCobrancasExtras = {
  idLocacao: 42, idVistoriaEntrada: 1, idVistoriaSaida: 2, simulacao: false, provisorio: false, aviso: 'Registrada',
  diariasPrevistas: 3,
  configuracao: {
    idConfiguracao: 3, versao: 1, idCategoria: 2, categoriaNome: 'Compacto', updatedAtStr: '01/12/2026',
    baseFranquia: 'POR_DIARIA', franquiaKm: 100, valorKmExcedente: 2, valorTanqueCompleto: 300,
    toleranciaAtrasoMinutos: 30, unidadeAtraso: 'HORA', fracionamentoAtraso: 'INICIADA', valorUnidadeAtraso: 10,
    baseAvarias: 'ESTIMATIVA_VISTORIA',
  },
  quilometragem: { kmEntrada: 1000, kmSaida: 1500, pacoteKmTotal: 300, kmExcedentes: 200, valorKmExcedente: 2, valor: 400 },
  combustivel: { nivelEntrada: 1, nivelSaida: 0.99, fracaoFaltante: 0.01, valorTanqueCompleto: 300, valor: 3 },
  atraso: {
    dataPrevistaStr: '01/12/2026 09:00', dataSaidaStr: '01/12/2026 09:00', toleranciaAtrasoMinutos: 30,
    unidadeAtraso: 'HORA', fracionamentoAtraso: 'INICIADA', unidadesAposTolerancia: 0, unidadesCobradas: 0, valorUnidadeAtraso: 10, valor: 0,
  },
  avarias: { valoresEstimados: true, itens: [], valor: 0 }, total: 403,
};
const contexto = {
  locacao: { idLocacao: 42, valorCaucao: 0 }, totalExtras: 403, totalExtrasStr: 'R$ 403,00',
} as ContextoDevolucao;

interface EstadoConsulta {
  data?: CalculoCobrancasExtras;
  isPending?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: Error;
}
function renderizar(estado: EstadoConsulta = { data: calculo }) {
  return renderToStaticMarkup(<CartaoCobrancasExtras
    contexto={contexto}
    simulacao={{ isPending: false, isError: false, isFetching: false, refetch: vi.fn(), ...estado } as unknown as CartaoCobrancasExtrasProps['simulacao']}
    encerramento={{ isPending: false, isSuccess: false, error: null } as CartaoCobrancasExtrasProps['encerramento']}
    desfecho={null}
  />);
}

describe('memórias no cartão de cobranças extras', () => {
  it('mostra o pacote total de 300 km para três diárias com franquia de 100 km', () => {
    const html = renderizar();
    expect(html).toContain('500 km rodados (franquia 300 km)');
    expect(html).not.toContain('franquia 100 km');
    expect(html).toContain(M.calculoRegistrado);
  });

  it('falta de 0,01 de tanque (menos de um oitavo) mostra "abaixo de 1/8" junto da cobrança de três reais', () => {
    const html = renderizar();
    expect(html).toContain(`abaixo de 1/8 de tanque faltando x tanque completo ${formatarMoeda(300)}`);
    expect(html).not.toContain('0,01 de tanque');
    expect(html).not.toContain('0/8 de tanque faltando');
    expect(html).toContain(formatarMoeda(3));
  });

  it('falta de 0,33 de tanque mostra os oitavos da coluna da tela 06 (3/8)', () => {
    const html = renderizar({ data: { ...calculo, combustivel: { ...calculo.combustivel, fracaoFaltante: 0.33, valor: 99 } } });
    expect(html).toContain(`3/8 de tanque faltando x tanque completo ${formatarMoeda(300)}`);
    expect(html).not.toContain('abaixo de 1/8');
  });

  it('falta menor que um oitavo nunca mostra a fração decimal', () => {
    const html = renderizar({ data: { ...calculo, combustivel: { ...calculo.combustivel, fracaoFaltante: 0.0001, valor: 0.03 } } });
    expect(html).toContain(`abaixo de 1/8 de tanque faltando x tanque completo ${formatarMoeda(300)}`);
    expect(html).not.toContain('0,0001');
  });

  it('identifica a prévia e mostra total zero sem perder suas quatro memórias', () => {
    const html = renderizar({ data: { ...calculo, total: 0, simulacao: true, provisorio: true } });
    expect(html).toContain(M.calculoAutomatico);
    for (const titulo of [M.kmExcedenteTitulo, M.combustivelItem, M.atrasoTitulo, M.avariasTitulo]) expect(html).toContain(titulo);
  });

  it('exibe carregamento sem apresentar memória de cálculo', () => {
    const html = renderizar({ isPending: true });
    expect(html).toContain(M.calculando);
    expect(html).not.toContain(M.combustivelItem);
  });

  it('exibe erro com tentativa de consulta sem apresentar memória inventada', () => {
    const html = renderizar({ isError: true, error: new ErroApi({ status: 500, mensagem: 'Falha ao consultar cobranças' }) });
    expect(html).toContain('Falha ao consultar cobranças');
    expect(html).toContain('button');
    expect(html).not.toContain(M.combustivelItem);
  });

  it('oculta as linhas antigas enquanto busca a memória atualizada', () => {
    const html = renderizar({ data: calculo, isFetching: true });
    expect(html).toContain(M.calculando);
    expect(html).toContain(contexto.totalExtrasStr);
    for (const titulo of [M.kmExcedenteTitulo, M.combustivelItem, M.atrasoTitulo, M.avariasTitulo]) expect(html).not.toContain(titulo);
    expect(html).not.toContain(M.calculoRegistrado);
  });

  it('oculta as linhas antigas quando a atualização da memória falha', () => {
    const html = renderizar({ data: calculo, isError: true, error: new ErroApi({ status: 500, mensagem: 'Falha ao atualizar cobranças' }) });
    expect(html).toContain('Falha ao atualizar cobranças');
    expect(html).toContain(contexto.totalExtrasStr);
    for (const titulo of [M.kmExcedenteTitulo, M.combustivelItem, M.atrasoTitulo, M.avariasTitulo]) expect(html).not.toContain(titulo);
    expect(html).not.toContain(M.calculoRegistrado);
  });
});
