import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enviarFotoAvaria, listarAvarias, registrarAvaria } from '@/api/avarias';
import { MENSAGEM_AVARIA_REGISTRO_NAO_CONFIRMADO } from '@/lib/mensagensVistoriaAvarias';
import { ErroApi } from '@/types/api';
import type { AvariaRegistrada, DadosNovaAvaria } from '@/types/avarias';
import { localizarAvariaDoEnvio, localizarAvariaUnicaDo502 } from './sequenciaEnvioAvaria';
import { useEnvioAvarias } from './useAvariasVistoria';

// Render mínimo dos hooks de estado: preserva atualizações funcionais entre chamadas, sem DOM ou dependências novas.
const estado = vi.hoisted(() => ({ valores: [] as unknown[], indice: 0, invalidar: vi.fn() }));
vi.mock('react', () => ({
  useState(inicial: unknown) {
    const indice = estado.indice++;
    if (!(indice in estado.valores)) estado.valores[indice] = inicial;
    return [estado.valores[indice], (novo: unknown) => {
      estado.valores[indice] = typeof novo === 'function' ? novo(estado.valores[indice]) : novo;
    }];
  },
  useRef: (inicial: unknown) => ({ current: inicial }),
  useEffect: vi.fn(),
}));
vi.mock('@tanstack/react-query', () => ({ useQuery: vi.fn(), useQueryClient: () => ({ invalidateQueries: estado.invalidar }) }));
vi.mock('@/api/avarias', () => ({ listarAvarias: vi.fn(), listarAvariasPaginadas: vi.fn(), registrarAvaria: vi.fn(), enviarFotoAvaria: vi.fn() }));
vi.mock('@/api/veiculos', () => ({ buscarVeiculo: vi.fn() }));
vi.mock('@/lib/cabecalhoFoto', () => ({ lerCabecalhoDoArquivo: vi.fn() }));
vi.mock('@/lib/reducaoFotoVeiculo', () => ({
  memorizarSuporteReducao: () => async () => ({}),
  detectarSuporteReducao: vi.fn(),
  criarAmbienteReducaoDoNavegador: vi.fn(),
  prepararFotoParaEnvio: async (arquivo: File) => ({ arquivo }),
}));

const dados: DadosNovaAvaria = {
  descricao: 'Amassado', gravidade: 'MEDIA', angulo: 'FRENTE',
  posX: '25.50', posY: '40', valorEstimado: '150.00', foto: {} as File,
};
function avaria(idAvaria: number, parcial: Partial<AvariaRegistrada> = {}): AvariaRegistrada {
  return { idAvaria, idVistoria: 2, descricao: dados.descricao, gravidade: dados.gravidade,
    angulo: dados.angulo, posX: 25.5, posY: 40, valorEstimado: 150, foto: null, erroFoto: null, ...parcial };
}
function renderizar() {
  estado.indice = 0;
  // oxlint-disable-next-line react-hooks/rules-of-hooks -- React está simulado; este executor exercita o hook sem montar um componente.
  return useEnvioAvarias();
}
async function enviar() {
  renderizar().adicionar(dados);
  await renderizar().enviarPendentes(2);
  return renderizar();
}

describe('502 sem id: confirmação única por snapshots completos', () => {
  it('ignora avaria antiga idêntica e usa somente a nova com todos os campos iguais', () => {
    const nova = avaria(8);
    expect(localizarAvariaUnicaDo502([1], [avaria(1), avaria(7, { posX: 1 }), nova], dados)).toBe(nova);
  });
  it.each(['descricao', 'gravidade', 'angulo', 'posX', 'posY', 'valorEstimado'] as const)('exige igualdade de %s', campo => {
    const alterada = avaria(8);
    const diferentes = { descricao: 'Outro', gravidade: 'GRAVE', angulo: 'TRASEIRA', posX: 1, posY: 1, valorEstimado: 1 };
    Object.assign(alterada, { [campo]: diferentes[campo] });
    expect(localizarAvariaUnicaDo502([], [alterada], dados)).toBeNull();
  });
  it('não escolhe maior id em resultado ambíguo; preserva escolha legada do status 0', () => {
    expect(localizarAvariaUnicaDo502([], [avaria(7), avaria(9)], dados)).toBeNull();
    expect(localizarAvariaDoEnvio([], [avaria(7), avaria(9)], dados)?.idAvaria).toBe(9);
  });
  it('snapshot conhecido vazio permite confirmar; snapshot ausente não permite', () => {
    expect(localizarAvariaUnicaDo502([], [avaria(7)], dados)?.idAvaria).toBe(7);
    expect(localizarAvariaUnicaDo502(null, [avaria(7)], dados)).toBeNull();
    expect(localizarAvariaUnicaDo502([], null, dados)).toBeNull();
  });
  it('preserva igualdade dos campos opcionais nulos', () => {
    const semPosicao = { ...dados, angulo: null, posX: null, posY: null, valorEstimado: null };
    const nova = avaria(7, { angulo: null, posX: null, posY: null, valorEstimado: null });
    expect(localizarAvariaUnicaDo502([], [nova], semPosicao)).toBe(nova);
  });
});

describe('useEnvioAvarias: recuperação real do fluxo 502', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    estado.valores = []; estado.indice = 0;
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:previa'), revokeObjectURL: vi.fn() });
    vi.mocked(registrarAvaria).mockRejectedValue(new ErroApi({ status: 502, mensagem: 'Falha.' }));
  });
  it('foto pendente usa ID novo no PUT, nunca ID antigo nem outro POST', async () => {
    vi.mocked(listarAvarias).mockResolvedValueOnce([avaria(1)]).mockResolvedValueOnce([avaria(1), avaria(8)]);
    const envio = await enviar();
    expect(envio.locais[0]).toMatchObject({ situacao: 'foto_pendente', idAvaria: 8 });
    expect(enviarFotoAvaria).not.toHaveBeenCalled();
    await envio.tentarDeNovo(2, envio.locais[0].chave);
    expect(enviarFotoAvaria).toHaveBeenCalledExactlyOnceWith(2, 8, dados.foto);
    expect(registrarAvaria).toHaveBeenCalledTimes(1);
    expect(renderizar().locais).toEqual([]);
  });
  it('única nova com foto encerra o item e conta progresso, sem PUT', async () => {
    vi.mocked(listarAvarias).mockResolvedValueOnce([avaria(1)]).mockResolvedValueOnce([
      avaria(1), avaria(8, { foto: { url: '/foto', expiraEm: 'amanhã' } }),
    ]);
    const envio = await enviar();
    expect(envio.locais).toEqual([]);
    expect(envio.progresso).toEqual({ enviadas: 1, total: 1 });
    expect(enviarFotoAvaria).not.toHaveBeenCalled();
    expect(estado.invalidar).toHaveBeenCalled();
  });
  it.each(['antiga', 'zero', 'ambiguas', 'antes_falhou', 'depois_falhou'] as const)('%s: bloqueia ambas as ações de repetição', async caso => {
    if (caso === 'antes_falhou') vi.mocked(listarAvarias).mockRejectedValueOnce(new Error('GET antes'));
    else {
      vi.mocked(listarAvarias).mockResolvedValueOnce([avaria(1)]);
      if (caso === 'depois_falhou') vi.mocked(listarAvarias).mockRejectedValueOnce(new Error('GET depois'));
      else vi.mocked(listarAvarias).mockResolvedValueOnce(caso === 'ambiguas' ? [avaria(1), avaria(7), avaria(9)] : caso === 'antiga' ? [avaria(1)] : []);
    }
    const envio = await enviar();
    expect(envio.locais[0]).toMatchObject({ situacao: 'erro', idAvaria: null, semRepeticao: true, mensagemErro: MENSAGEM_AVARIA_REGISTRO_NAO_CONFIRMADO });
    expect(envio.falhou).toBe(true);
    await envio.tentarDeNovo(2, envio.locais[0].chave);
    await renderizar().enviarPendentes(2);
    expect(registrarAvaria).toHaveBeenCalledTimes(1);
    expect(enviarFotoAvaria).not.toHaveBeenCalled();
  });
  it('502 com id preserva recuperação direta mesmo quando snapshot falha', async () => {
    vi.mocked(listarAvarias).mockRejectedValueOnce(new Error('GET antes'));
    vi.mocked(registrarAvaria).mockRejectedValueOnce(new ErroApi({ status: 502, mensagem: 'Falha.', problema: { status: 502, idAvaria: 12 } }));
    const envio = await enviar();
    expect(envio.locais[0]).toMatchObject({ situacao: 'foto_pendente', idAvaria: 12 });
    await envio.tentarDeNovo(2, envio.locais[0].chave);
    expect(enviarFotoAvaria).toHaveBeenCalledExactlyOnceWith(2, 12, dados.foto);
    expect(registrarAvaria).toHaveBeenCalledTimes(1);
  });
  it('status 0 preserva seleção legada do maior ID', async () => {
    vi.mocked(listarAvarias).mockResolvedValueOnce([]).mockResolvedValueOnce([avaria(7), avaria(9)]);
    vi.mocked(registrarAvaria).mockRejectedValueOnce(new ErroApi({ status: 0, mensagem: 'Rede.' }));
    expect((await enviar()).locais[0]).toMatchObject({ situacao: 'foto_pendente', idAvaria: 9 });
  });
});
