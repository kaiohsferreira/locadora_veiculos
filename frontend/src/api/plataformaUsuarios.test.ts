import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chamadasDe, definirRota, limparApiDeMentira, respondeCom } from '@/test/apiDeMentira';
import {
  alterarSituacaoClientePlataforma,
  alterarSituacaoFuncionarioPlataforma,
  buscarClientesPlataforma,
  buscarFuncionariosPlataforma,
  montarCorpoBuscaFuncionarios,
} from './plataformaUsuarios';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_BUSCA_FUNCIONARIOS = '/api/plataforma/funcionarios/busca';
const CAMINHO_BUSCA_CLIENTES = '/api/plataforma/clientes/busca';

beforeEach(() => {
  limparApiDeMentira();
});

describe('montarCorpoBuscaFuncionarios', () => {
  it('o termo só vai no corpo quando existe; filtros só quando definidos', () => {
    expect(montarCorpoBuscaFuncionarios({ pagina: 1, tamanhoPagina: 20 })).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(
      montarCorpoBuscaFuncionarios({ termo: 'Ana', idLocadora: 2, cargo: 'ATENDENTE', ativo: true, pagina: 3, tamanhoPagina: 20 }),
    ).toEqual({ termo: 'Ana', idLocadora: 2, cargo: 'ATENDENTE', ativo: true, pagina: 3, tamanhoPagina: 20 });
  });
});

describe('buscas (POST, o termo no corpo, nunca na URL)', () => {
  it('busca de funcionários: POST no caminho da busca com o corpo', async () => {
    definirRota('POST', CAMINHO_BUSCA_FUNCIONARIOS, respondeCom({ itens: [], total: 0 }));

    await buscarFuncionariosPlataforma({ termo: 'Ana Lima', pagina: 1, tamanhoPagina: 20 });

    const chamadas = chamadasDe('POST', CAMINHO_BUSCA_FUNCIONARIOS);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual({ termo: 'Ana Lima', pagina: 1, tamanhoPagina: 20 });
  });

  it('busca de clientes: POST com o termo no corpo', async () => {
    definirRota('POST', CAMINHO_BUSCA_CLIENTES, respondeCom({ itens: [], tipoBusca: 'EMAIL' }));

    await buscarClientesPlataforma('ana@cliente.example');

    expect(chamadasDe('POST', CAMINHO_BUSCA_CLIENTES)[0].corpo).toEqual({ termo: 'ana@cliente.example' });
  });
});

describe('troca de situação', () => {
  it('funcionário: PATCH com { ativo } (false desativa, true reativa)', async () => {
    definirRota('PATCH', '/api/plataforma/funcionarios/4/situacao', respondeCom(undefined));

    await alterarSituacaoFuncionarioPlataforma(4, false);
    await alterarSituacaoFuncionarioPlataforma(4, true);

    const chamadas = chamadasDe('PATCH', '/api/plataforma/funcionarios/4/situacao');
    expect(chamadas.map((chamada) => chamada.corpo)).toEqual([{ ativo: false }, { ativo: true }]);
  });

  it('cliente: PATCH com { ativo } (false bloqueia, true desbloqueia)', async () => {
    definirRota('PATCH', '/api/plataforma/clientes/9/situacao', respondeCom(undefined));

    await alterarSituacaoClientePlataforma(9, false);
    await alterarSituacaoClientePlataforma(9, true);

    const chamadas = chamadasDe('PATCH', '/api/plataforma/clientes/9/situacao');
    expect(chamadas.map((chamada) => chamada.corpo)).toEqual([{ ativo: false }, { ativo: true }]);
  });
});
