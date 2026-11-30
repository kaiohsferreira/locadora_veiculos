import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useAlterarStatusSinistro, useHistoricoSinistro, useSincronizarSinistro, useSinistro } from '@/features/seguros/hooks/useSinistro';
import {
  codigoSinistro,
  historicoMaisRecentePrimeiro,
  iniciaisAutor,
  lerIdSinistro,
  montarEtapas,
  proximosStatus,
} from '@/features/seguros/regras/regrasSinistro';
import { JanelaAtualizarEtapa } from '@/features/seguros/sinistro/JanelaAtualizarEtapa';
import { ErroApi } from '@/types/api';
import type { RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';
import DetalheSinistroPagina from './DetalheSinistroPagina';

// Nenhum teste chama a API: o cliente HTTP vira dublê e os hooks devolvem consultas prontas.
vi.mock('@/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/features/seguros/hooks/useSinistro', () => ({
  useSinistro: vi.fn(),
  useHistoricoSinistro: vi.fn(),
  useAlterarStatusSinistro: vi.fn(),
  useSincronizarSinistro: vi.fn(),
}));

// Textos como o servidor manda.
const SINISTRO: Sinistro = {
  idSinistro: 892,
  idVeiculo: 4,
  placaVeiculo: 'BRA2E19',
  marcaVeiculo: 'Jeep',
  modeloVeiculo: 'Renegade Longitude',
  nomeClienteLocacao: 'João Pereira',
  idSeguro: 3,
  numeroApolice: '0531.02.894120',
  seguradora: 'Porto Seguro Auto',
  idLocacao: 89,
  dataOcorrencia: '2026-11-16',
  dataOcorrenciaStr: '16/11/2026',
  tipo: 'COLISAO',
  descricao: 'Colisão dianteira na Marginal Pinheiros.',
  valorPrejuizo: 14850,
  valorPrejuizoStr: 'R$ 14.850,00',
  status: 'EM_ANALISE',
  protocoloSeguradora: 'PROT-SIN-892',
  dataAbertura: '2026-11-16T14:35:00',
  dataAberturaStr: '16/11/2026 14:35',
  avisoSeguradora: null,
};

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

const HISTORICO: RegistroHistoricoSinistro[] = [
  registro(1, null, 'ABERTO'),
  registro(2, 'ABERTO', 'EM_ANALISE', { origem: 'SEGURADORA', autor: 'Seguradora', observacao: 'Vistoria pericial agendada' }),
];

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

function renderizar(detalhe: Record<string, unknown>, historico: Record<string, unknown> = { data: HISTORICO }, rota = '/back-office/seguros/sinistros/892'): string {
  vi.mocked(useSinistro).mockReturnValue(consulta(detalhe));
  vi.mocked(useHistoricoSinistro).mockReturnValue(consulta(historico));
  vi.mocked(useAlterarStatusSinistro).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useAlterarStatusSinistro>);
  vi.mocked(useSincronizarSinistro).mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ReturnType<typeof useSincronizarSinistro>);
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[rota]}>
      <AvisoProvider>
        <Routes>
          <Route path="/back-office/seguros/sinistros/:sinistroId" element={<DetalheSinistroPagina />} />
        </Routes>
      </AvisoProvider>
    </MemoryRouter>,
  );
}

describe('DetalheSinistroPagina (P9-FE-02, desenho 07)', () => {
  beforeEach(() => vi.mocked(useSinistro).mockReset());

  it('cabeçalho com a trilha, o código, o status e os botões', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Seguros e sinistros');
    expect(html).toMatch(/aria-current="page"[^>]*>Sinistro #SIN-892</);
    expect(html).toMatch(/<h1[^>]*>Sinistro #<!-- -->SIN-892<\/h1>|<h1[^>]*>Sinistro #SIN-892<\/h1>/);
    expect(html).toContain('Em análise');
    expect(html).toContain('Atualizar Etapa do Sinistro');
    expect(html).toContain('Atualizar com a seguradora');
  });

  it('a faixa mostra veículo, seguradora e apólice, protocolo e abertura, e a locação com o cliente', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('Placa: BRA2E19');
    expect(html).toContain('Porto Seguro Auto');
    expect(html).toContain('Apólice 0531.02.894120');
    expect(html).toContain('PROT-SIN-892');
    expect(html).toContain('Abertura: 16/11/2026 14:35');
    expect(html).toContain('Locação #89');
    expect(html).toContain('Cliente: João Pereira');
  });

  it('o progresso marca o registro como concluído e a análise como atual, com as datas da linha do tempo', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Progresso da Regulação');
    expect(html).toContain('Etapa 2 de 4');
    expect(html).toMatch(/aria-current="step"(?:(?!<\/li>).)*Análise da Seguradora/s);
    expect(html).toContain('16/11/2026 10:00');
    expect(html).toContain('17/11/2026 10:00');
  });

  it('os dados da ocorrência e o histórico com autor, origem, data, mudança e observação, do mais novo ao mais antigo', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('16/11/2026');
    expect(html).toContain('Colisão');
    expect(html).toContain('R$ 14.850,00');
    expect(html).toContain('Colisão dianteira na Marginal Pinheiros.');
    expect(html).toContain('Aberto → Em análise');
    expect(html).toContain('“Vistoria pericial agendada”');
    expect(html).toContain('Sinistro aberto: Aberto');
    expect(html.indexOf('Aberto → Em análise')).toBeLessThan(html.indexOf('Sinistro aberto: Aberto'));
    expect(html).toContain('Carlos Mendes');
    expect(html).toContain('Funcionário');
  });

  it('sem apólice não mostra "Atualizar com a seguradora"; encerrado desliga "Atualizar Etapa"', () => {
    const semApolice = renderizar({ data: { ...SINISTRO, idSeguro: null, seguradora: null, numeroApolice: null, protocoloSeguradora: null } });
    const encerrado = renderizar({ data: { ...SINISTRO, status: 'ENCERRADO' } });

    expect(semApolice).not.toContain('Atualizar com a seguradora');
    expect(semApolice).toContain('Sem apólice vinculada');
    expect(encerrado).toMatch(/<button[^>]*disabled=""[^>]*title="Sinistro encerrado: não há próxima etapa."/);
  });

  it('mostra o aviso da seguradora quando o protocolo não veio', () => {
    const html = renderizar({ data: { ...SINISTRO, protocoloSeguradora: null, avisoSeguradora: 'A seguradora não respondeu.' } });

    expect(html).toContain('A seguradora não respondeu.');
    expect(html).toContain('Aguardando a seguradora');
  });

  it('carregando, 404, id inválido e falha de conexão', () => {
    const carregando = renderizar({ isPending: true });
    const naoEncontrado = renderizar({ isError: true, error: new ErroApi({ status: 404, mensagem: 'Sinistro não encontrado.' }) });
    const idInvalido = renderizar({}, { data: [] }, '/back-office/seguros/sinistros/abc');
    const falha = renderizar({ isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) });

    expect(carregando).toContain('aria-busy="true"');
    expect(naoEncontrado).toContain('Sinistro não encontrado');
    expect(idInvalido).toContain('Sinistro não encontrado');
    expect(vi.mocked(useSinistro)).toHaveBeenCalledWith(null);
    expect(falha).toContain('Sem conexão.');
  });
});

describe('JanelaAtualizarEtapa', () => {
  it('oferece só os próximos status permitidos e mostra o erro do servidor', () => {
    const html = renderToStaticMarkup(
      <JanelaAtualizarEtapa
        aberta
        opcoes={['APROVADO', 'NEGADO']}
        enviando={false}
        erro={new ErroApi({ status: 409, mensagem: 'O sinistro foi alterado por outra pessoa ao mesmo tempo.' })}
        aoConfirmar={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(html).toMatch(/<option value="APROVADO" selected="">Aprovado<\/option>/);
    expect(html).toContain('<option value="NEGADO">Negado</option>');
    expect(html).not.toContain('value="ENCERRADO"');
    expect(html).toContain('Observação (opcional)');
    expect(html).toContain('role="alert"');
  });
});

describe('regras do detalhe do sinistro', () => {
  it('próximos status pelos caminhos permitidos', () => {
    expect(proximosStatus('ABERTO')).toEqual(['EM_ANALISE']);
    expect(proximosStatus('EM_ANALISE')).toEqual(['APROVADO', 'NEGADO']);
    expect(proximosStatus('NEGADO')).toEqual(['ENCERRADO']);
    expect(proximosStatus('ENCERRADO')).toEqual([]);
  });

  it('as etapas acompanham o status e a negativa troca o título da terceira', () => {
    const emAnalise = montarEtapas('EM_ANALISE', HISTORICO);
    expect(emAnalise.map((e) => e.situacao)).toEqual(['concluida', 'atual', 'pendente', 'pendente']);
    expect(emAnalise[0].dataStr).toBe('16/11/2026 10:00');
    expect(emAnalise[2].dataStr).toBeNull();

    const negado = montarEtapas('ENCERRADO', [...HISTORICO, registro(3, 'EM_ANALISE', 'NEGADO'), registro(4, 'NEGADO', 'ENCERRADO')]);
    expect(negado.map((e) => e.situacao)).toEqual(['concluida', 'concluida', 'concluida', 'concluida']);
    expect(negado[2].titulo).toBe('Negativa da Seguradora');
    expect(negado[2].negado).toBe(true);
  });

  it('iniciais, código, id da rota e ordem do histórico', () => {
    expect(iniciaisAutor('Carlos Mendes')).toBe('CM');
    expect(iniciaisAutor('Ana Maria Souza')).toBe('AS');
    expect(iniciaisAutor('Seguradora')).toBe('SE');
    expect(codigoSinistro(892)).toBe('SIN-892');
    expect(lerIdSinistro('892')).toBe(892);
    expect(lerIdSinistro('0')).toBeNull();
    expect(lerIdSinistro('x')).toBeNull();
    expect(historicoMaisRecentePrimeiro(HISTORICO).map((r) => r.idSinistroHistorico)).toEqual([2, 1]);
  });
});
