// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_FROTA_ALTERNANCIA_LISTA, MENSAGEM_FROTA_ALTERNANCIA_PAINEL } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import { AlternanciaVisaoFrota } from './AlternanciaVisaoFrota';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [{ idLocadora: 7, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false }],
  truncado: false,
  limite: 200,
};

/** Sessão da equipe da plataforma (por dentro do render de teste). */
function sessaoEquipe(): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Equipe Autovia', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaNomeFantasia: 'Plataforma', equipeSuporteAutovia: true },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function renderizarAlternancia(rota: string, equipe: boolean) {
  const ui: ReactElement = equipe ? (
    <AutenticacaoContexto.Provider value={sessaoEquipe()}>
      <AlternanciaVisaoFrota />
    </AutenticacaoContexto.Provider>
  ) : (
    <AlternanciaVisaoFrota />
  );
  return renderizarComoFuncionario(ui, { cargo: 'ADMINISTRADOR', rota });
}

/** Destinos (href) dos dois links da alternância. */
function hrefs(): { painel: string | null; lista: string | null } {
  return {
    painel: screen.getByRole('link', { name: MENSAGEM_FROTA_ALTERNANCIA_PAINEL }).getAttribute('href'),
    lista: screen.getByRole('link', { name: MENSAGEM_FROTA_ALTERNANCIA_LISTA }).getAttribute('href'),
  };
}

describe('AlternanciaVisaoFrota: a locadora da equipe segue nos links Painel e Lista', () => {
  it('equipe com a locadora 7: Painel e Lista levam ?locadora=7', async () => {
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarAlternancia(`${CAMINHOS.frota}?locadora=7`, true);

    await screen.findByRole('link', { name: MENSAGEM_FROTA_ALTERNANCIA_PAINEL });
    expect(hrefs()).toEqual({
      painel: `${CAMINHOS.frota}?locadora=7`,
      lista: `${CAMINHOS.frotaVeiculos}?locadora=7`,
    });
  });

  it('equipe em "Todas" (sem ?locadora): os hrefs são os de hoje', async () => {
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarAlternancia(CAMINHOS.frotaVeiculos, true);

    await screen.findByRole('link', { name: MENSAGEM_FROTA_ALTERNANCIA_PAINEL });
    expect(hrefs()).toEqual({ painel: CAMINHOS.frota, lista: CAMINHOS.frotaVeiculos });
  });

  it('fora da equipe, mesmo com ?locadora na URL: os hrefs são os de hoje e não há chamada às opções', async () => {
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarAlternancia(`${CAMINHOS.frota}?locadora=7`, false);

    await screen.findByRole('link', { name: MENSAGEM_FROTA_ALTERNANCIA_PAINEL });
    expect(hrefs()).toEqual({ painel: CAMINHOS.frota, lista: CAMINHOS.frotaVeiculos });
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
  });
});
