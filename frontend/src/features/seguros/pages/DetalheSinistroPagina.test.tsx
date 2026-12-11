import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useApolice } from '@/features/seguros/hooks/useApolices';
import { useAlterarStatusSinistro, useHistoricoSinistro, useSincronizarSinistro, useSinistro } from '@/features/seguros/hooks/useSinistro';
import { montarEtapas } from '@/features/seguros/regras/regrasSinistro';
import { JanelaAtualizarEtapa } from '@/features/seguros/sinistro/JanelaAtualizarEtapa';
import { ProgressoRegulacao } from '@/features/seguros/sinistro/PainelSinistro';
import { ErroApi } from '@/types/api';
import type { TipoSinistro } from '@/types/enums';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { Apolice } from '@/types/seguros';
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
vi.mock('@/features/seguros/hooks/useApolices', () => ({ useApolice: vi.fn() }));

// Textos como o servidor manda. O código sai do ano da abertura (2026) e do id (892): SIN-2026-0892.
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

const APOLICE: Apolice = {
  idSeguro: 3,
  idVeiculo: 4,
  placaVeiculo: 'BRA2E19',
  seguradora: 'Porto Seguro Auto',
  numeroApolice: '0531.02.894120',
  dataInicio: '2026-01-01',
  dataInicioStr: '01/01/2026',
  dataFim: '2026-12-31',
  dataFimStr: '31/12/2026',
  valorPremio: 2450,
  valorPremioStr: 'R$ 2.450,00',
  cobertura: 'Compreensiva Total',
  diasParaVencer: 31,
  venceEm60Dias: true,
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
  registro(1, null, 'ABERTO', { observacao: 'Boletim registrado na abertura' }),
  registro(2, 'ABERTO', 'EM_ANALISE', { origem: 'SEGURADORA', autor: 'Seguradora', observacao: 'Vistoria pericial agendada' }),
];

/** Sessão de um gestor de locadora (não é da equipe da plataforma). */
const SESSAO_GESTOR: AutenticacaoContextoValor = {
  usuario: { nome: 'Teste', perfil: 'funcionario', cargo: 'GESTOR_FROTA' },
  autenticado: true,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: (perfis) => perfis.includes('funcionario'),
};

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

function renderizar(
  detalhe: Record<string, unknown>,
  historico: Record<string, unknown> = { data: HISTORICO },
  rota = '/back-office/seguros/sinistros/892',
  apolice: Record<string, unknown> = { data: APOLICE },
): string {
  vi.mocked(useSinistro).mockReturnValue(consulta(detalhe));
  vi.mocked(useHistoricoSinistro).mockReturnValue(consulta(historico));
  vi.mocked(useApolice).mockReturnValue(consulta(apolice));
  vi.mocked(useAlterarStatusSinistro).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useAlterarStatusSinistro>);
  vi.mocked(useSincronizarSinistro).mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ReturnType<typeof useSincronizarSinistro>);
  // A tela lê a sessão (usePermissoes, para a equipe da plataforma). Sessão de gestor de locadora, como hoje.
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={SESSAO_GESTOR}>
      <MemoryRouter initialEntries={[rota]}>
        <AvisoProvider>
          <Routes>
            <Route path="/back-office/seguros/sinistros/:sinistroId" element={<DetalheSinistroPagina />} />
          </Routes>
        </AvisoProvider>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('DetalheSinistroPagina (P9-FE-02, desenho 07)', () => {
  beforeEach(() => {
    vi.mocked(useSinistro).mockReset();
    vi.mocked(useApolice).mockReset();
  });

  it('cabeçalho com a trilha, o código no formato novo, o status ao lado do título e os botões', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Seguros e sinistros');
    expect(html).toMatch(/aria-current="page"[^>]*>Sinistro #SIN-2026-0892</);
    expect(html).toMatch(/<span aria-current="page" class="font-semibold text-branco">Sinistro #SIN-2026-0892<\/span>/);
    expect(html).toContain('<span aria-hidden="true">/</span>');
    expect(html).toMatch(/<h1[^>]*>Sinistro #SIN-2026-0892<\/h1>/);
    expect(html).toContain('Em análise');
    expect(html).toContain('Atualizar etapa do sinistro');
    expect(html).toContain('>sync<');
    expect(html).toContain('Atualizar com a seguradora');
  });

  it('a faixa mostra veículo, seguradora e apólice (com #), protocolo e abertura com "às", e a locação com o cliente', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('Placa BRA2E19');
    expect(html).toContain('Porto Seguro Auto');
    expect(html).toContain('Apólice #0531.02.894120');
    expect(html).toContain('PROT-SIN-892');
    expect(html).toContain('Abertura: 16/11/2026 às 14:35');
    expect(html).toContain('Locação #89');
    expect(html).toContain('Cliente: João Pereira');
    expect(html).toContain('Protocolo do sinistro');
    expect(html).toContain('Locação de origem');
  });

  it('a placa sai formatada por formatarPlaca (placa antiga ganha o hífen)', () => {
    const html = renderizar({ data: { ...SINISTRO, placaVeiculo: 'abc1234' } });

    expect(html).toContain('Placa ABC-1234');
    expect(html).not.toContain('abc1234');
  });

  it('o progresso mostra autor, observação e data da etapa cumprida, e "Em andamento desde" na etapa atual', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Progresso da regulação, Etapa 2 de 4');
    expect(html).toMatch(/aria-current="step"(?:(?!<\/li>).)*Análise da seguradora/s);
    expect(html).toContain('Em andamento desde 17/11/2026 10:00');
    expect(html).toContain('Por Carlos Mendes');
    expect(html).toContain('Boletim registrado na abertura');
    expect(html).toContain('16/11/2026 10:00');
    expect(html).toContain('3. Aprovação e reparo');
    expect(html).toContain('4. Encerramento');
  });

  it('os dados da ocorrência, o valor total do prejuízo e o histórico com autor, origem, data, mudança e observação', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Dados detalhados da ocorrência');
    expect(html).toContain('Colisão dianteira na Marginal Pinheiros.');
    expect(html).toContain('Valor total do prejuízo');
    expect(html).toContain('R$ 14.850,00');
    expect(html).toContain('De Aberto para Em análise');
    expect(html).toContain('“Vistoria pericial agendada”');
    expect(html).toContain('Sinistro aberto');
    expect(html.indexOf('De Aberto para Em análise')).toBeLessThan(html.indexOf('Sinistro aberto'));
    expect(html).toContain('Carlos Mendes');
    expect(html).toContain('funcionário');
    // O autor da linha da seguradora aparece em negrito (não o texto "Análise da seguradora" da etapa).
    expect(html).toMatch(/<span class="font-bold text-preto">Seguradora<\/span>/);
  });

  it('a data e o tipo da ocorrência ficam lado a lado na mesma grade (D4)', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('16/11/2026');
    expect(html).toContain('Tipo');
    expect(html).toContain('Colisão');
  });

  it('a pílula do cabeçalho da ocorrência mostra "Sinistro: Colisão"; "Sinistro Parcial com Remoção" nunca aparece (o servidor não tem esse dado)', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toMatch(/<span class="[^"]*rounded-pilula[^"]*">Sinistro: Colisão<\/span>/);
    expect(html).not.toContain('Sinistro Parcial com Remoção');
  });

  it.each<[TipoSinistro, string]>([
    ['COLISAO', 'Colisão'],
    ['ROUBO', 'Roubo'],
    ['FURTO', 'Furto'],
    ['INCENDIO', 'Incêndio'],
    ['FENOMENO_NATURAL', 'Fenômeno natural'],
    ['TERCEIROS', 'Terceiros'],
  ])('a pílula mostra o tipo %s como "Sinistro: %s"', (tipo, rotulo) => {
    const html = renderizar({ data: { ...SINISTRO, tipo } });

    expect(html).toMatch(new RegExp(`<span class="[^"]*rounded-pilula[^"]*">Sinistro: ${rotulo}</span>`));
  });

  it('o texto "Valor estimado informado na abertura do sinistro" fica embaixo do valor quando há valor', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Valor estimado informado na abertura do sinistro');
    expect(html.indexOf('Valor estimado informado na abertura do sinistro')).toBeGreaterThan(html.indexOf('R$ 14.850,00'));
  });

  it('sem valor, o texto do valor estimado não aparece (só "Não informado")', () => {
    const html = renderizar({ data: { ...SINISTRO, valorPrejuizo: null, valorPrejuizoStr: '' } });

    expect(html).not.toContain('Valor estimado informado na abertura do sinistro');
    expect(html).toContain('Não informado');
  });

  it('título da faixa preta e subtítulo do desenho (D1)', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toMatch(/<h1[^>]*>Sinistro #SIN-2026-0892<\/h1>/);
    expect(html).toContain('Acompanhamento da regulação do sinistro junto à seguradora');
  });

  it('sem valor do prejuízo mostra "Não informado" no bloco do total', () => {
    const html = renderizar({ data: { ...SINISTRO, valorPrejuizo: null, valorPrejuizoStr: '' } });

    expect(html).toContain('Valor total do prejuízo');
    expect(html).toContain('Não informado');
  });

  it('o cartão de cobertura mostra a cobertura e a vigência da apólice', () => {
    const html = renderizar({ data: SINISTRO });

    expect(html).toContain('Dados da cobertura contratada');
    expect(html).toContain('Compreensiva Total');
    expect(html).toContain('Início da vigência');
    expect(html).toContain('01/01/2026');
    expect(html).toContain('Fim da vigência');
    expect(html).toContain('31/12/2026');
    expect(vi.mocked(useApolice)).toHaveBeenCalledWith(3);
  });

  it('falha ao carregar a apólice aparece dentro do cartão e a página segue', () => {
    const html = renderizar({ data: SINISTRO }, { data: HISTORICO }, undefined, {
      isError: true,
      error: new ErroApi({ status: 404, mensagem: 'Apólice não encontrada.' }),
    });

    expect(html).toContain('Não foi possível carregar a cobertura da apólice agora.');
    expect(html).toMatch(/<h1[^>]*>Sinistro #SIN-2026-0892<\/h1>/);
    expect(html).toContain('Progresso da regulação');
  });

  it('sem apólice não mostra "Atualizar com a seguradora" nem a cobertura; encerrado desliga "Atualizar Etapa"', () => {
    const semApolice = renderizar({ data: { ...SINISTRO, idSeguro: null, seguradora: null, numeroApolice: null, protocoloSeguradora: null } }, { data: HISTORICO }, undefined, {
      data: undefined,
    });
    const encerrado = renderizar({ data: { ...SINISTRO, status: 'ENCERRADO' } });

    expect(semApolice).not.toContain('Atualizar com a seguradora');
    expect(semApolice).toContain('Sem apólice vinculada');
    expect(vi.mocked(useApolice)).toHaveBeenCalledWith(null);
    expect(encerrado).toMatch(/<button[^>]*disabled=""[^>]*aria-describedby="sinistro-encerrado-aviso"/);
    expect(encerrado).not.toMatch(/<button[^>]*title=/);
    expect(encerrado).toMatch(/<p id="sinistro-encerrado-aviso"[^>]*>Sinistro encerrado: não há próxima etapa\.<\/p>/);
    // O parágrafo fica FORA do grupo de botões (F3): o último botão fecha o grupo (</div>) e só então vem o parágrafo.
    // Com o parágrafo dentro do grupo, o trecho "</button><p" apareceria e esta asserção falharia.
    expect(encerrado).toMatch(/<\/button><\/div><p id="sinistro-encerrado-aviso"[^>]*>Sinistro encerrado: não há próxima etapa\.<\/p>/);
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

  it('falha de atualização em segundo plano não troca a tela quando já há dados', () => {
    const html = renderizar({ data: SINISTRO, isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) });

    expect(html).toMatch(/<h1[^>]*>Sinistro #SIN-2026-0892<\/h1>/);
    expect(html).not.toContain('Sem conexão.');
  });
});

/** O item <li> da barra de progresso que contém o texto (a etapa), para olhar só ele. */
function liDaEtapa(html: string, texto: string): string {
  return html.match(new RegExp(`<li[^>]*>(?:(?!</li>).)*${texto}(?:(?!</li>).)*</li>`, 's'))?.[0] ?? '';
}

describe('ProgressoRegulacao: etapa atual negada (L4) e pendentes (D5)', () => {
  it('a negativa atual mostra o ícone cancel na cor de perigo, sem girar', () => {
    const negado = [...HISTORICO, registro(3, 'EM_ANALISE', 'NEGADO', { autor: 'Ana Souza', observacao: 'Fora da cobertura' })];
    const html = renderToStaticMarkup(<ProgressoRegulacao etapas={montarEtapas('NEGADO', negado)} />);

    expect(html).toMatch(/aria-current="step"(?:(?!<\/li>).)*border-erro/s);
    expect(html).not.toMatch(/aria-current="step"(?:(?!<\/li>).)*animate-spin/s);
    expect(html).toContain('3. Negativa da seguradora');
  });

  it('a etapa pendente usa o texto apagado do desenho, sem o cinza suave', () => {
    const html = renderToStaticMarkup(<ProgressoRegulacao etapas={montarEtapas('EM_ANALISE', HISTORICO)} />);
    const pendente = liDaEtapa(html, 'Aprovação e reparo');

    expect(pendente).toMatch(/text-sobre-preto-apagado/);
    expect(pendente).not.toContain('text-texto-suave');
  });
});

describe('ProgressoRegulacao: a etapa atual também mostra autor e observação (desenho 07)', () => {
  it('a etapa atual mostra "Por <autor>" e a observação, junto de "Em andamento desde"; a pendente mostra a frase, sem autor nem data', () => {
    const html = renderToStaticMarkup(<ProgressoRegulacao etapas={montarEtapas('EM_ANALISE', HISTORICO)} />);

    expect(html).toMatch(/aria-current="step"(?:(?!<\/li>).)*Em andamento desde 17\/11\/2026 10:00(?:(?!<\/li>).)*Por Seguradora(?:(?!<\/li>).)*Vistoria pericial agendada/s);
    const pendente = liDaEtapa(html, 'Aprovação e reparo');
    expect(pendente).toContain('Aprovação e reparo');
    expect(pendente).toContain('Aguardando autorização de reparo e liberação de ordem de fornecimento de peças originais.');
    expect(pendente).not.toContain('Por ');
    expect(pendente).not.toContain('Em andamento desde');
  });
});

describe('frase das etapas que ainda não aconteceram (N6, aprovada em 30/11/2026)', () => {
  const FRASE_ANALISE = 'Aguardando a análise da seguradora.';
  const FRASE_APROVACAO = 'Aguardando autorização de reparo e liberação de ordem de fornecimento de peças originais.';
  const FRASE_ENCERRAMENTO = 'Reparo finalizado na concessionária credenciada, franquia apurada e liberação para frota ativa.';
  const SO_ABERTURA = [registro(1, null, 'ABERTO', { observacao: 'Boletim registrado na abertura' })];
  const ATE_APROVACAO = [...HISTORICO, registro(3, 'EM_ANALISE', 'APROVADO', { autor: 'Ana Souza' })];
  const ATE_NEGATIVA = [...HISTORICO, registro(3, 'EM_ANALISE', 'NEGADO', { autor: 'Ana Souza', observacao: 'Fora da cobertura' })];

  it('ABERTO mostra as frases das etapas 2, 3 e 4', () => {
    const html = renderizar({ data: { ...SINISTRO, status: 'ABERTO' } }, { data: SO_ABERTURA });

    expect(html).toContain(FRASE_ANALISE);
    expect(html).toContain(FRASE_APROVACAO);
    expect(html).toContain(FRASE_ENCERRAMENTO);
  });

  it('EM_ANALISE mostra só as frases das etapas 3 e 4', () => {
    const html = renderizar({ data: { ...SINISTRO, status: 'EM_ANALISE' } }, { data: HISTORICO });

    expect(html).not.toContain(FRASE_ANALISE);
    expect(html).toContain(FRASE_APROVACAO);
    expect(html).toContain(FRASE_ENCERRAMENTO);
  });

  it('APROVADO mostra só a frase da etapa 4', () => {
    const html = renderizar({ data: { ...SINISTRO, status: 'APROVADO' } }, { data: ATE_APROVACAO });

    expect(html).not.toContain(FRASE_ANALISE);
    expect(html).not.toContain(FRASE_APROVACAO);
    expect(html).toContain(FRASE_ENCERRAMENTO);
  });

  it('NEGADO não mostra frase nenhuma: a etapa 4 fica sem "reparo finalizado"', () => {
    const html = renderizar({ data: { ...SINISTRO, status: 'NEGADO' } }, { data: ATE_NEGATIVA });

    expect(html).not.toContain(FRASE_ANALISE);
    expect(html).not.toContain(FRASE_APROVACAO);
    expect(html).not.toContain(FRASE_ENCERRAMENTO);
    expect(html).toContain('4. Encerramento');
  });

  it('ENCERRADO não mostra frase nenhuma', () => {
    const html = renderizar({ data: { ...SINISTRO, status: 'ENCERRADO' } });

    expect(html).not.toContain(FRASE_ANALISE);
    expect(html).not.toContain(FRASE_APROVACAO);
    expect(html).not.toContain(FRASE_ENCERRAMENTO);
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

    expect(html).toMatch(/<option value="APROVADO"[^>]*>Aprovado<\/option>/);
    expect(html).toMatch(/<option value="NEGADO"[^>]*>Negado<\/option>/);
    expect(html).not.toContain('value="ENCERRADO"');
    expect(html).toContain('Observação (opcional)');
    expect(html).toContain('role="alert"');
  });

  it('o primeiro próximo status vem marcado e o campo de etapa é obrigatório (T5, L6)', () => {
    const html = renderToStaticMarkup(
      <JanelaAtualizarEtapa aberta opcoes={['APROVADO', 'NEGADO']} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );

    expect(html).toMatch(/<option value="APROVADO" selected="">Aprovado<\/option>/);
    expect(html).toMatch(/<select[^>]*aria-required="true"/);
  });

  it('enquanto envia, o X fica desligado (o Esc e o fundo são cobertos pela função de decisão do Modal)', () => {
    const enviando = renderToStaticMarkup(
      <JanelaAtualizarEtapa aberta opcoes={['EM_ANALISE']} enviando erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );
    const parado = renderToStaticMarkup(
      <JanelaAtualizarEtapa aberta opcoes={['EM_ANALISE']} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );

    expect(enviando).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
    expect(parado).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
  });
});
