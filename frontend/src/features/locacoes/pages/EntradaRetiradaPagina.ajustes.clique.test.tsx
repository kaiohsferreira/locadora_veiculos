// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import EntradaRetiradaPagina from './EntradaRetiradaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
const CAMINHO_PENDENTES = '/api/locacoes';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

const PAINEL_VAZIO: RespostaPainelOperacionalHoje = {
  data: '2026-11-30',
  dataStr: '30/11/2026',
  retiradas: [],
  devolucoes: [],
  taxaOcupacaoPercentual: 0,
  veiculosLocados: 0,
  totalVeiculos: 0,
  devolucoesConcluidasHoje: 0,
  vistoriasPendentes: 0,
};

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [{ idLocadora: 2, nomeFantasia: 'Norte Rent', cidade: 'Curitiba', uf: 'PR', desativada: false }],
  truncado: false,
  limite: 200,
};

const EQUIPE: UsuarioSessao = { nome: 'Equipe', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true };
const LOCADORA: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'ATENDENTE', empresaOperadora: false };

function renderizar(usuario: UsuarioSessao) {
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <AutenticacaoContexto.Provider value={autenticacao}>
        <MemoryRouter initialEntries={[CAMINHOS.retiradas]}>
          <EntradaRetiradaPagina />
        </MemoryRouter>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

function preparar(): void {
  definirRota('GET', CAMINHO_HOJE, respondeCom(PAINEL_VAZIO));
  definirRota('GET', CAMINHO_PENDENTES, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 10 }));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

describe('EntradaRetiradaPagina (ajuste 5): o subtítulo da equipe fala de consulta, não da locadora', () => {
  it('na visão da equipe, aparece o texto da equipe e não o de hoje', async () => {
    preparar();
    renderizar(EQUIPE);

    await screen.findByText(M.entradaSubtituloEquipe);
    expect(screen.queryByText(M.entradaSubtitulo)).toBeNull();
  });

  it('fora da equipe, aparece exatamente o texto de hoje e não o da equipe', async () => {
    preparar();
    renderizar(LOCADORA);

    await screen.findByText(M.entradaSubtitulo);
    expect(screen.queryByText(M.entradaSubtituloEquipe)).toBeNull();
  });
});
