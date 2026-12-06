import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import {
  MENSAGEM_AVARIA_ADICIONAR,
  MENSAGEM_AVARIA_ENVIAR_FOTO,
  MENSAGEM_VISTORIA_AVANCAR,
  MENSAGEM_VISTORIA_ODOMETRO_TITULO,
  MENSAGEM_VISTORIA_REGISTRAR,
  MENSAGEM_VISTORIA_TITULO,
  MENSAGEM_VISTORIA_VISTORIADOR,
  MENSAGEM_VISTORIA_VOLTAR,
  mensagemAvariasMapeadas,
} from '@/lib/mensagensVistoriaAvarias';
import type { AvariaRegistrada } from '@/types/avarias';
import type { ContextoVistoriaEntrada, VistoriaEntrada } from '@/types/vistorias';
import { useRegistrarVistoriaEntrada, useVistoriaEntrada } from '../hooks/useVistoriaEntrada';
import { useAvariasPaginadasVistoria, useAvariasVistoria, useEnvioAvarias, useVeiculoDaVistoria } from '../vistoria/useAvariasVistoria';
import VistoriaAvariasPagina from './VistoriaAvariasPagina';

/** Sessão do dublê: a equipe da plataforma por padrão, ATENDENTE (o cargo que avança ao contrato); `false` para a locadora. */
const sessao = vi.hoisted(() => ({ equipe: true as boolean }));

vi.mock('../hooks/useVistoriaEntrada', () => ({ useVistoriaEntrada: vi.fn(), useRegistrarVistoriaEntrada: vi.fn() }));
vi.mock('../vistoria/useAvariasVistoria', () => ({
  useAvariasVistoria: vi.fn(),
  useAvariasPaginadasVistoria: vi.fn(),
  useVeiculoDaVistoria: vi.fn(),
  useEnvioAvarias: vi.fn(),
}));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({
  useAutenticacao: () => ({
    usuario: { nome: 'Carlos Mendes', perfil: 'funcionario', cargo: 'ATENDENTE', equipeSuporteAutovia: sessao.equipe },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  sessao.equipe = true;
});

const CONTEXTO_SEM_VISTORIA: ContextoVistoriaEntrada = {
  locacao: {
    idLocacao: 42, idReserva: 8, idCliente: 9, idVeiculo: 3, status: 'EM_ANDAMENTO',
    dataRetiradaStr: '17/11/2026 09:00', dataDevolucaoPrevistaStr: '19/11/2026 09:00', kmSaida: 12000,
  },
  vistoria: null,
};

const VISTORIA: VistoriaEntrada = {
  idVistoria: 2, idLocacao: 42, kmRegistrado: 12000, nivelCombustivel: 1, observacoes: null, operadorStr: 'Marina Operadora',
  dataHoraStr: '17/11/2026 09:10',
} as unknown as VistoriaEntrada;

const AVARIA_SEM_FOTO: AvariaRegistrada = {
  idAvaria: 5, idVistoria: 2, descricao: 'Risco superficial', gravidade: 'LEVE', valorEstimado: 180,
  angulo: 'LATERAL_DIREITA', posX: 80, posY: 40, foto: null, erroFoto: 'texto do servidor',
};

interface Cenario {
  contexto?: ContextoVistoriaEntrada;
  avarias?: AvariaRegistrada[];
}

function renderizar({ contexto = CONTEXTO_SEM_VISTORIA, avarias = [] }: Cenario = {}): string {
  vi.mocked(useVistoriaEntrada).mockReturnValue({
    isPending: false, isError: false, isFetching: false, refetch: vi.fn(), data: contexto,
  } as unknown as ReturnType<typeof useVistoriaEntrada>);
  vi.mocked(useRegistrarVistoriaEntrada).mockReturnValue({
    isPending: false, isError: false, mutateAsync: vi.fn(),
  } as unknown as ReturnType<typeof useRegistrarVistoriaEntrada>);
  vi.mocked(useAvariasVistoria).mockReturnValue({
    data: avarias, isPending: false, isError: false, isFetching: false, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useAvariasVistoria>);
  vi.mocked(useAvariasPaginadasVistoria).mockReturnValue({
    data: { itens: avarias, total: avarias.length, pagina: 1, tamanhoPagina: 20 }, pagina: 1, tamanhoPagina: 20,
    aoMudarPagina: vi.fn(), dataUpdatedAt: 1, isPending: false, isError: false, isFetching: false, refetch: vi.fn(),
  } as unknown as ReturnType<typeof useAvariasPaginadasVistoria>);
  vi.mocked(useVeiculoDaVistoria).mockReturnValue({
    data: { marca: 'Jeep', modelo: 'Renegade', placa: 'BRA2E19' }, isPending: false, isError: false,
  } as unknown as ReturnType<typeof useVeiculoDaVistoria>);
  vi.mocked(useEnvioAvarias).mockReturnValue({
    locais: [], enviando: false, progresso: null, falhou: false,
    adicionar: vi.fn(), redefinir: vi.fn(), marcarNaoEnviadas: vi.fn(), enviarPendentes: vi.fn(),
    tentarDeNovo: vi.fn(), substituirFotoGravada: vi.fn(),
  } as unknown as ReturnType<typeof useEnvioAvarias>);
  return renderToStaticMarkup(
    <AvisoProvider>
      <MemoryRouter initialEntries={['/back-office/locacoes/42/vistoria']}>
        <Routes>
          <Route path="/back-office/locacoes/:locacaoId/vistoria" element={<VistoriaAvariasPagina />} />
        </Routes>
      </MemoryRouter>
    </AvisoProvider>,
  );
}

/** Controles de gravação da vistoria, que a equipe não vê. */
const CONTROLES_DE_GRAVACAO_SEM_VISTORIA = [
  MENSAGEM_VISTORIA_REGISTRAR, MENSAGEM_AVARIA_ADICIONAR, MENSAGEM_VISTORIA_ODOMETRO_TITULO, 'type="file"', 'type="submit"',
];

describe('caixa "Vistoriador" (ajuste A12)', () => {
  it('equipe sem vistoria: a caixa não aparece e o nome do usuário logado não aparece', () => {
    const html = renderizar();
    expect(html).not.toContain(MENSAGEM_VISTORIA_VISTORIADOR);
    expect(html).not.toContain('Carlos Mendes');
  });

  it('equipe com vistoria: a caixa mostra quem registrou a vistoria (operadorStr)', () => {
    const html = renderizar({ contexto: { ...CONTEXTO_SEM_VISTORIA, vistoria: VISTORIA } });
    expect(html).toContain(MENSAGEM_VISTORIA_VISTORIADOR);
    expect(html).toContain('Marina Operadora');
    expect(html).not.toContain('Carlos Mendes');
  });
});

describe('tela 19 para a equipe da plataforma (só consulta)', () => {
  it('sem vistoria: a área de registro (mapa, avarias, odômetro e fotos) não aparece; cabeçalho e voltar ficam', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_VISTORIA_TITULO);
    expect(html).toContain(MENSAGEM_VISTORIA_VOLTAR);
    expect(html).not.toContain(mensagemAvariasMapeadas(0));
    for (const proibido of CONTROLES_DE_GRAVACAO_SEM_VISTORIA) expect(html).not.toContain(proibido);
  });

  it('com vistoria: a leitura mostra o odômetro e as avarias, sem adicionar, sem registrar e sem enviar foto', () => {
    const html = renderizar({ contexto: { ...CONTEXTO_SEM_VISTORIA, vistoria: VISTORIA }, avarias: [AVARIA_SEM_FOTO] });
    expect(html).toContain(mensagemAvariasMapeadas(1));
    expect(html).toContain(MENSAGEM_VISTORIA_ODOMETRO_TITULO);
    expect(html).not.toContain(MENSAGEM_AVARIA_ADICIONAR);
    expect(html).not.toContain(MENSAGEM_VISTORIA_REGISTRAR);
    expect(html).not.toContain(MENSAGEM_AVARIA_ENVIAR_FOTO);
    expect(html).not.toContain('type="file"');
  });

  it('com vistoria e cargo que emite contrato: o link para o contrato continua (navegação, não gravação)', () => {
    const html = renderizar({ contexto: { ...CONTEXTO_SEM_VISTORIA, vistoria: VISTORIA } });
    expect(html).toContain(MENSAGEM_VISTORIA_AVANCAR);
    expect(html).toContain('href="/back-office/locacoes/42/contrato"');
  });
});

describe('tela 19 para a locadora (prova contrária: a tela de hoje não muda)', () => {
  beforeEach(() => { sessao.equipe = false; });

  it('sem vistoria: a caixa "Vistoriador" mostra o usuário logado, como hoje', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_VISTORIA_VISTORIADOR);
    expect(html).toContain('Carlos Mendes');
  });

  it('sem vistoria: o registro aparece com o botão de registrar e o de adicionar avaria', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_VISTORIA_REGISTRAR);
    expect(html).toContain(MENSAGEM_AVARIA_ADICIONAR);
    expect(html).toContain(MENSAGEM_VISTORIA_ODOMETRO_TITULO);
  });

  it('com vistoria e avaria sem foto: o envio de foto aparece', () => {
    const html = renderizar({ contexto: { ...CONTEXTO_SEM_VISTORIA, vistoria: VISTORIA }, avarias: [AVARIA_SEM_FOTO] });
    expect(html).toContain(MENSAGEM_AVARIA_ENVIAR_FOTO);
  });
});
