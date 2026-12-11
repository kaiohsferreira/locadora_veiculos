// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import {
  SINISTRO_BOTAO_ATUALIZAR_ETAPA,
  SINISTRO_BOTAO_SINCRONIZAR,
  SINISTRO_ENCERRADO,
  SINISTRO_TITULO_COBERTURA,
  SINISTRO_TITULO_DADOS,
  SINISTRO_TITULO_HISTORICO,
  SINISTRO_TITULO_PREJUIZO,
  SINISTRO_TITULO_PROGRESSO,
} from '@/lib/mensagensSinistro';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario, StatusSinistro } from '@/types/enums';
import type { Sinistro } from '@/types/sinistros';
import type { Apolice } from '@/types/seguros';
import DetalheSinistroPagina from './DetalheSinistroPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const ID_SINISTRO = 7;
const CAMINHO_SINISTRO = `/api/sinistros/${ID_SINISTRO}`;
const CAMINHO_HISTORICO = `${CAMINHO_SINISTRO}/historico`;
const CAMINHO_SINCRONIZACAO = `${CAMINHO_SINISTRO}/sincronizacao`;
const CAMINHO_STATUS = `${CAMINHO_SINISTRO}/status`;
const CAMINHO_APOLICE = '/api/seguros/3';
const ROTA = `/back-office/seguros/sinistros/${ID_SINISTRO}`;
const PADRAO_ROTA = '/back-office/seguros/sinistros/:sinistroId';

function sinistroEm(status: StatusSinistro): Sinistro {
  return {
    idSinistro: ID_SINISTRO,
    idVeiculo: 3,
    placaVeiculo: 'ABC1D23',
    marcaVeiculo: 'Fiat',
    modeloVeiculo: 'Argo',
    nomeClienteLocacao: null,
    idSeguro: 3,
    numeroApolice: '0531.02.894120',
    seguradora: 'Porto Seguro',
    idLocacao: null,
    dataOcorrencia: '2026-11-10',
    dataOcorrenciaStr: '10/11/2026',
    tipo: 'COLISAO',
    descricao: null,
    valorPrejuizo: null,
    valorPrejuizoStr: '',
    status,
    protocoloSeguradora: null,
    dataAbertura: '2026-11-11T10:00:00',
    dataAberturaStr: '11/11/2026',
    avisoSeguradora: null,
  };
}

const APOLICE: Apolice = {
  idSeguro: 3,
  idVeiculo: 3,
  placaVeiculo: 'ABC1D23',
  seguradora: 'Porto Seguro',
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

function definirRotas(status: StatusSinistro): void {
  definirRota('GET', CAMINHO_SINISTRO, respondeCom(sinistroEm(status)));
  definirRota('GET', CAMINHO_HISTORICO, respondeCom([]));
  definirRota('GET', CAMINHO_APOLICE, respondeCom(APOLICE));
}

function renderizar(opcoes: { equipe: boolean; cargo: CargoFuncionario }) {
  const usuario: UsuarioSessao = { nome: 'Teste', perfil: 'funcionario', cargo: opcoes.cargo, equipeSuporteAutovia: opcoes.equipe };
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
          <MemoryRouter initialEntries={[ROTA]}>
            <Routes>
              <Route path={PADRAO_ROTA} element={<DetalheSinistroPagina />} />
            </Routes>
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

describe('DetalheSinistroPagina (tela 07) para a equipe da plataforma: leitura', () => {
  it('sem Sincronizar, Atualizar etapa e a janela; etapas, cobertura, ocorrência, valor e histórico continuam', async () => {
    definirRotas('EM_ANALISE');
    renderizar({ equipe: true, cargo: 'ADMINISTRATIVO' });

    expect(await screen.findByRole('list', { name: new RegExp(SINISTRO_TITULO_PROGRESSO) })).toBeTruthy();
    expect(screen.getByText(SINISTRO_TITULO_DADOS)).toBeTruthy();
    expect(screen.getByText(SINISTRO_TITULO_PREJUIZO)).toBeTruthy();
    expect(screen.getByText(SINISTRO_TITULO_HISTORICO)).toBeTruthy();
    expect(screen.getByText(SINISTRO_TITULO_COBERTURA)).toBeTruthy();
    expect(await screen.findByText('Compreensiva Total')).toBeTruthy();
    expect(screen.queryByRole('button', { name: SINISTRO_BOTAO_SINCRONIZAR })).toBeNull();
    expect(screen.queryByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('o texto de sinistro encerrado também some para a equipe', async () => {
    definirRotas('ENCERRADO');
    renderizar({ equipe: true, cargo: 'ADMINISTRATIVO' });

    expect(await screen.findByRole('list', { name: new RegExp(SINISTRO_TITULO_PROGRESSO) })).toBeTruthy();
    expect(screen.queryByText(SINISTRO_ENCERRADO)).toBeNull();
  });

  it('abrir a tela não manda POST nem PATCH: nada de gravação na visão da equipe', async () => {
    definirRotas('EM_ANALISE');
    renderizar({ equipe: true, cargo: 'ADMINISTRATIVO' });

    expect(await screen.findByRole('list', { name: new RegExp(SINISTRO_TITULO_PROGRESSO) })).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_SINCRONIZACAO)).toHaveLength(0);
    expect(chamadasDe('PATCH', CAMINHO_STATUS)).toHaveLength(0);
  });
});

describe('DetalheSinistroPagina para quem não é da equipe: a tela segue como era', () => {
  it('Sincronizar e Atualizar etapa aparecem para quem edita', async () => {
    definirRotas('EM_ANALISE');
    renderizar({ equipe: false, cargo: 'GESTOR_FROTA' });

    expect(await screen.findByRole('button', { name: SINISTRO_BOTAO_SINCRONIZAR })).toBeTruthy();
    expect(screen.getByRole('button', { name: SINISTRO_BOTAO_ATUALIZAR_ETAPA })).toBeTruthy();
  });
});
