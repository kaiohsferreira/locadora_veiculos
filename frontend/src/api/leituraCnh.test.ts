import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';
import { api } from './client';
import { CAMINHO_LEITURA_CNH, lerCnh } from './leituraCnh';

vi.mock('./client', () => ({ api: { post: vi.fn() } }));

const RESPOSTA: RespostaLeituraCnh = {
  numeroCnh: '12345678901',
  categoria: 'B',
  validade: '2030-12-31',
  validadeStr: '31/12/2030',
  confiancaNumero: 0.97,
  confiancaCategoria: 0.97,
  confiancaValidade: 0.97,
  confiancaGeral: 0.97,
  confiancaMinima: 0.85,
  requerConferenciaManual: false,
};

describe('lerCnh (POST /api/clientes/leitura-cnh)', () => {
  beforeEach(() => {
    vi.mocked(api.post).mockReset();
    vi.mocked(api.post).mockResolvedValue({ data: RESPOSTA });
  });

  it('envia a imagem em multipart, no campo "arquivo", para a rota pública', async () => {
    const imagem = new File(['cnh'], 'cnh.jpg', { type: 'image/jpeg' });

    await lerCnh(imagem);

    expect(api.post).toHaveBeenCalledTimes(1);
    const [caminho, corpo] = vi.mocked(api.post).mock.calls[0] ?? [];
    expect(caminho).toBe('/api/clientes/leitura-cnh');
    expect(CAMINHO_LEITURA_CNH).toBe('/api/clientes/leitura-cnh');
    expect(corpo).toBeInstanceOf(FormData);
    expect((corpo as FormData).get('arquivo')).toBeInstanceOf(File);
  });

  it('devolve o que a API respondeu (o VO de leitura, sem transformação)', async () => {
    const resultado = await lerCnh(new File(['cnh'], 'cnh.png', { type: 'image/png' }));

    expect(resultado).toEqual(RESPOSTA);
  });

  it('passa o sinal de cancelamento à chamada (troca de imagem e saída da tela)', async () => {
    const controle = new AbortController();

    await lerCnh(new File(['cnh'], 'cnh.jpg', { type: 'image/jpeg' }), controle.signal);

    const configuracao = vi.mocked(api.post).mock.calls[0]?.[2];
    expect(configuracao?.signal).toBe(controle.signal);
  });

  it('não força cabeçalho de tipo de conteúdo: o navegador monta o multipart com o limite', async () => {
    await lerCnh(new File(['cnh'], 'cnh.jpg', { type: 'image/jpeg' }));

    const configuracao = vi.mocked(api.post).mock.calls[0]?.[2];
    expect(configuracao?.headers).toBeUndefined();
  });
});
