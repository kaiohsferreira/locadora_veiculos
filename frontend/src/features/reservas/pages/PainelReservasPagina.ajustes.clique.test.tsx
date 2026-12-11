// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR, mensagemReservasPainelSubtituloRetiradas } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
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
      <AvisoProvider>
        <AutenticacaoContexto.Provider value={autenticacao}>
          <MemoryRouter initialEntries={[CAMINHOS.reservas]}>
            <PainelReservasPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

describe('PainelReservasPagina (ajuste 3): o botão de buscar reserva por código some para a equipe', () => {
  it('na equipe, não há o botão "Buscar reserva por código" (a entrada de retirada não tem o campo para ela)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(PAINEL_VAZIO));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizar(EQUIPE);

    await screen.findByText(mensagemReservasPainelSubtituloRetiradas(0, 0));
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR)).toBeNull();
  });

  it('fora da equipe, o link está lá, com o caminho da entrada de retirada', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(PAINEL_VAZIO));
    renderizar(LOCADORA);

    const texto = await screen.findByText(MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR);
    expect(texto.closest('a')?.getAttribute('href')).toBe(CAMINHOS.retiradas);
  });
});
