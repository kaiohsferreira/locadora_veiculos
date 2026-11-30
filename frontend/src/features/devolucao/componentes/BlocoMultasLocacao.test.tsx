import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';
import { formatarMoeda } from '@/lib/formatters';
import { ErroApi } from '@/types/api';
import type { ContextoDevolucao } from '@/types/devolucao';
import type { CargoFuncionario, StatusLocacao } from '@/types/enums';
import type { MultaLocacao, ResultadoConsultaMultasLocacao } from '@/types/multasLocacao';
import { useMultasLocacao } from '../hooks/useMultasLocacao';
import { BlocoMultasLocacao } from './BlocoMultasLocacao';

vi.mock('@/routes/autenticacao/usePermissoes', () => ({ usePermissoes: vi.fn() }));
vi.mock('../hooks/useMultasLocacao', () => ({ useMultasLocacao: vi.fn() }));
const multa: MultaLocacao = {
  idCobranca: 1, idLocacao: 42, tipo: 'MULTA_TRANSITO', identificadorProvedor: 'FAKE-1', provedor: 'FAKE', ambiente: 'SANDBOX', simulacao: true,
  codigoInfracao: 'FAKE-001', dataHoraInfracaoStr: '21/11/2026 10:00:00', descricao: 'Excesso de velocidade', valor: 195.23, valorStr: 'R$ 195,23', dataLancamentoStr: '23/11/2026',
};
const resultado: ResultadoConsultaMultasLocacao = {
  idLocacao: 42, placa: 'ABC1D23', inicioStr: '20/11/2026 10:00:00', fimStr: '23/11/2026 10:00:00', provedor: 'FAKE', ambiente: 'SANDBOX', simulacao: true,
  quantidadeConsultada: 1, quantidadeLancada: 0, quantidadeJaLancada: 1, totalLancado: 0, totalLancadoStr: 'R$ 0,00',
};
interface Opcoes {
  cargo?: CargoFuncionario | null;
  status?: StatusLocacao;
  saida?: boolean;
  atualizando?: boolean;
  itens?: MultaLocacao[];
  total?: number;
  pendente?: boolean;
  carregando?: boolean;
  erroHistorico?: boolean;
  erroConsulta?: boolean;
  resultado?: ResultadoConsultaMultasLocacao;
}
function renderizar(opcoes: Opcoes = {}) {
  vi.mocked(usePermissoes).mockReturnValue({ cargo: opcoes.cargo === undefined ? 'ATENDENTE' : opcoes.cargo } as ReturnType<typeof usePermissoes>);
  vi.mocked(useMultasLocacao).mockReturnValue({
    historico: { data: { itens: opcoes.itens ?? [], total: opcoes.total ?? 0, pagina: 1, tamanhoPagina: 20 }, isPending: opcoes.pendente ?? false, isFetching: opcoes.pendente ?? false, isError: opcoes.erroHistorico ?? false, error: new ErroApi({ status: 403, mensagem: 'Acesso negado.' }), refetch: vi.fn() },
    consulta: { isPending: opcoes.carregando ?? false, isError: opcoes.erroConsulta ?? false, error: new ErroApi({ status: 502, mensagem: 'Provedor indisponível.' }), data: opcoes.resultado }, consultar: vi.fn(),
  } as unknown as ReturnType<typeof useMultasLocacao>);
  const contexto = {
    locacao: { idLocacao: 42, status: opcoes.status ?? 'EM_ANDAMENTO' },
    comparacao: opcoes.saida === false ? null : { saida: { tipo: 'SAIDA' } },
  } as ContextoDevolucao;
  return renderToStaticMarkup(<BlocoMultasLocacao contexto={contexto} atualizando={opcoes.atualizando ?? false} />);
}

describe('bloco de multas no checkout', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each(['FINANCEIRO', 'VENDEDOR', null] as const)('não monta histórico nem provedor para cargo %s', cargo => {
    expect(renderizar({ cargo })).toBe('');
    expect(useMultasLocacao).not.toHaveBeenCalled();
  });
  it.each(['ATENDENTE', 'ADMINISTRADOR'] as const)('mostra consulta explícita e histórico vazio para %s', cargo => {
    const html = renderizar({ cargo });
    expect(html).toContain(M.consultar);
    expect(html).toContain(M.vazio);
    expect(html).not.toContain('<input');
    expect(html).not.toContain('<form');
    expect(useMultasLocacao).toHaveBeenCalledWith(42, 1, true);
  });
  it.each(['FINALIZADA', 'CANCELADA'] as const)('preserva histórico em %s sem botão de consulta', status => {
    const html = renderizar({ status, itens: [multa], total: 1 });
    expect(html).toContain(multa.descricao);
    expect(html).toContain(M.somenteHistorico);
    expect(html).not.toContain(`>${M.consultar}<`);
    expect(useMultasLocacao).toHaveBeenCalledWith(42, 1, false);
  });
  it('saída ausente bloqueia POST; atraso com saída permite consulta', () => {
    expect(renderizar({ saida: false })).toContain(M.semSaida);
    expect(useMultasLocacao).toHaveBeenLastCalledWith(42, 1, false);
    renderizar({ status: 'ATRASADA' });
    expect(useMultasLocacao).toHaveBeenLastCalledWith(42, 1, true);
  });
  it('mostra simulação, datas/valores do servidor e subtotal restrito à página com paginação', () => {
    const html = renderizar({ itens: [multa], total: 21, resultado });
    expect(html).toContain(M.simulacao);
    expect(html).toContain(M.consultaTransito);
    expect(html).not.toContain('SANDBOX');
    expect(html).toContain(resultado.inicioStr);
    expect(html).toContain(resultado.fimStr);
    expect(html).toContain(multa.dataHoraInfracaoStr);
    expect(html).toContain(M.subtotal);
    expect(html).toContain(formatarMoeda(195.23));
    expect(html).toContain(M.totalLancado('R$ 0,00'));
    expect(html).toContain(M.resumo(1, 0, 1));
    expect(html).toContain('Próxima página');
    expect(html).toContain('scope="col"');
    expect(html).toContain(M.notaSubtotal);
  });
  it('legado não infere simulação nem origem pelo identificador FAKE', () => {
    const html = renderizar({ itens: [{ ...multa, simulacao: null, provedor: null, ambiente: null, codigoInfracao: null, dataHoraInfracaoStr: null }], total: 1 });
    expect(html).toContain(M.legado);
    expect(html).not.toContain(M.simulacao);
  });
  it('marca carregamento acessível e desabilita consulta enquanto pendente', () => {
    const html = renderizar({ pendente: true, carregando: true });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled=""');
    expect(html).toContain(M.carregando);
    expect(html).toContain(M.consultando);
  });
  it('atualização do contexto bloqueia operação', () => {
    expect(renderizar({ atualizando: true })).toContain('disabled=""');
    expect(useMultasLocacao).toHaveBeenCalledWith(42, 1, false);
  });
  it('erro no provedor permanece isolado e conserva histórico, sem confirmação de pagamento', () => {
    const html = renderizar({ erroConsulta: true, itens: [multa], total: 1 });
    expect(html).toContain('role="alert"');
    expect(html).toContain(M.falhaConsulta);
    expect(html).toContain('Provedor indisponível.');
    expect(html).toContain(multa.descricao);
    expect(html).not.toContain('Encerrar locação');
  });
  it('erro no histórico não é apresentado como vazio nem subtotal confiável', () => {
    const html = renderizar({ erroHistorico: true });
    expect(html).toContain(M.falhaHistorico);
    expect(html).toContain(M.atualizar);
    expect(html).not.toContain(M.vazio);
    expect(html).not.toContain(M.subtotal);
  });
});
