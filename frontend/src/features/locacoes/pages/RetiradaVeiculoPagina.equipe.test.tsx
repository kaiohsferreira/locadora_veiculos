// Isolate HTTP/session browser globals: this suite renders the page on the server.
vi.mock('@/api/locacoes', () => ({ buscarConfiguracaoCartaoRetirada: vi.fn() }));
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useAbrirLocacao, useRetirada } from '../hooks/useRetirada';
import { contextoRetiradaComCaucaoTeste as comCaucao, contextoRetiradaTeste as contexto } from '../retirada/contextoRetirada.fixture';
import RetiradaVeiculoPagina from './RetiradaVeiculoPagina';

/** Sessão do dublê: a equipe da plataforma por padrão; `false` para a locadora (prova contrária). */
const sessao = vi.hoisted(() => ({ equipe: true as boolean }));

vi.mock('../hooks/useRetirada', () => ({ useRetirada: vi.fn(), useAbrirLocacao: vi.fn() }));
vi.mock('@/routes/autenticacao/useAutenticacao', () => ({
  useAutenticacao: () => ({
    usuario: { nome: 'Ana Souza', perfil: 'funcionario', cargo: 'ATENDENTE', equipeSuporteAutovia: sessao.equipe },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  sessao.equipe = true;
});

type Consulta = ReturnType<typeof useRetirada>;
type Registro = ReturnType<typeof useAbrirLocacao>;

const TEXTO_BOTAO = 'Iniciar locação e ir para vistoria';
const TEXTO_CONFERENCIA = 'Checklist de verificação documental e presencial';
const LINK_VER_DETALHE = 'Ver detalhe';
const TEXTO_CONTINUAR = 'Continuar para vistoria';

function renderizar(parcial: Partial<Consulta> = {}, id = '8'): string {
  vi.mocked(useRetirada).mockReturnValue({
    isPending: false, isError: false, isFetching: false, refetch: vi.fn(), data: contexto, ...parcial,
  } as unknown as Consulta);
  vi.mocked(useAbrirLocacao).mockReturnValue({ isPending: false, isError: false, mutateAsync: vi.fn() } as unknown as Registro);
  return renderToStaticMarkup(
    <AvisoProvider>
      <MemoryRouter initialEntries={[`/retirada/${id}`]}>
        <Routes><Route path="/retirada/:reservaId" element={<RetiradaVeiculoPagina memoriaInicial={null} />} /></Routes>
      </MemoryRouter>
    </AvisoProvider>,
  );
}

/** Controles de gravação da retirada (conferência, caução, barra): a equipe da plataforma não vê nenhum deles. */
const CONTROLES_DE_GRAVACAO = [
  'type="checkbox"', 'type="radio"', TEXTO_BOTAO, TEXTO_CONFERENCIA, 'Simulação do cartão', 'Checklist completo: a retirada pode ser iniciada.',
  'Titularidade do cartão de crédito',
];

describe('tela 16 para a equipe da plataforma (só consulta)', () => {
  it('sem locação: o passo a passo e o resumo ficam, sem conferência, caução nem barra de ação', () => {
    const html = renderizar();
    for (const texto of ['Retirada do veículo', 'Grupo SUV Médio', 'Cliente de teste', 'Atualizar dados']) expect(html).toContain(texto);
    for (const proibido of CONTROLES_DE_GRAVACAO) expect(html).not.toContain(proibido);
  });

  it('sem locação: o resumo ocupa a largura toda, sem a grade de duas colunas', () => {
    const html = renderizar();
    expect(html).not.toContain('xl:grid-cols-12');
    expect(html).not.toContain('xl:col-span-5');
  });

  it('com caução exigida: nada da caução, do painel de atestados nem da barra aparece', () => {
    const html = renderizar({ data: comCaucao });
    for (const proibido of CONTROLES_DE_GRAVACAO) expect(html).not.toContain(proibido);
    expect(html).toContain('Grupo SUV Médio');
  });

  it('retirada indisponível: continua só a leitura, sem botão de iniciar', () => {
    const html = renderizar({ data: { ...contexto, statusVeiculo: 'DISPONIVEL' } });
    expect(html).toContain('Grupo SUV Médio');
    expect(html).not.toContain(TEXTO_BOTAO);
  });

  it('locação já iniciada: o cartão mostra o link "Ver detalhe" para a vistoria, sem "Continuar para vistoria"', () => {
    const html = renderizar({ data: { ...contexto, idLocacaoExistente: 42, statusVeiculo: 'LOCADO' } });
    expect(html).toContain('Locação já iniciada');
    expect(html).toContain(LINK_VER_DETALHE);
    expect(html).toContain('href="/back-office/locacoes/42/vistoria"');
    expect(html).not.toContain(TEXTO_CONTINUAR);
    for (const proibido of CONTROLES_DE_GRAVACAO) expect(html).not.toContain(proibido);
  });

  it('locação já iniciada: "Ver detalhe" é um link (a), não um botão, e a conferência e a barra não aparecem', () => {
    const html = renderizar({ data: { ...contexto, idLocacaoExistente: 42, statusVeiculo: 'LOCADO' } });
    const posicao = html.indexOf(LINK_VER_DETALHE);
    const inicioDoLink = html.lastIndexOf('<a ', posicao);
    expect(inicioDoLink).toBeGreaterThanOrEqual(0);
    expect(html.lastIndexOf('</a>', posicao)).toBeLessThan(inicioDoLink);
    expect(html).not.toMatch(/<button[^>]*>[^<]*Ver detalhe/);
    expect(html).not.toContain('Iniciar locação e ir para vistoria');
    expect(html).not.toContain('type="checkbox"');
  });

  it('o botão de atualizar a leitura continua disponível', () => {
    expect(renderizar()).toContain('Atualizar dados');
  });
});

describe('tela 16 para a locadora (prova contrária: a tela de hoje não muda)', () => {
  beforeEach(() => { sessao.equipe = false; });

  it('sem locação: a conferência, a barra e o botão de iniciar aparecem', () => {
    const html = renderizar();
    expect(html).toContain(TEXTO_CONFERENCIA);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(TEXTO_BOTAO);
    expect(html).toContain('flex-[999_1_520px]');
  });

  it('locação já iniciada: "Continuar para vistoria", sem "Ver detalhe"', () => {
    const html = renderizar({ data: { ...contexto, idLocacaoExistente: 42, statusVeiculo: 'LOCADO' } });
    expect(html).toContain(TEXTO_CONTINUAR);
    expect(html).not.toContain(LINK_VER_DETALHE);
  });
});
