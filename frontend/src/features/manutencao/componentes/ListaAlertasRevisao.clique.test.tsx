// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AlertaRevisaoRetorno, AlertasRevisaoRetorno } from '@/types/manutencao';
import { LIMITE_ALERTAS_INICIAL, ListaAlertasRevisao } from './ListaAlertasRevisao';

function alerta(idVeiculo: number): AlertaRevisaoRetorno {
  return {
    idVeiculo,
    placa: `PLA${String(idVeiculo).padStart(4, '0')}`,
    marca: 'Chevrolet',
    modelo: `Modelo ${idVeiculo}`,
    categoriaNome: 'Grupo B',
    kmAtual: 1000 * idVeiculo,
    kmUltimaPreventiva: 0,
    kmProximaRevisao: 10000,
    faltamKm: 1100 + idVeiculo,
    percentualCiclo: 50,
    situacao: 'PROXIMA',
    fotoCapa: null,
    erroFotoCapa: null,
  };
}

function alertasComTotal(quantidadeRecebida: number, total: number): AlertasRevisaoRetorno {
  return {
    total,
    intervaloRevisaoKm: 10000,
    itens: Array.from({ length: quantidadeRecebida }, (_, indice) => alerta(indice + 1)),
  };
}

const ACOES = { aoAbrirOrdem: vi.fn(), aoVerHistorico: vi.fn(), aoFalharFotoCapa: vi.fn(), mensagemErro: null, tentando: false, aoTentarNovamente: vi.fn() };

function renderizar(alertas: AlertasRevisaoRetorno) {
  return render(<ListaAlertasRevisao {...ACOES} carregando={false} alertas={alertas} />);
}

function linhas(container: HTMLElement): number {
  return container.querySelectorAll('tbody tr').length;
}

afterEach(() => {
  cleanup();
});

describe('ListaAlertasRevisao: expandir e recolher', () => {
  it('mostra seis linhas e o controle "Ver os 11 veículos" com aria-expanded falso', () => {
    const { container } = renderizar(alertasComTotal(11, 11));
    const controle = screen.getByRole('button', { name: 'Ver os 11 veículos' });

    expect(linhas(container)).toBe(LIMITE_ALERTAS_INICIAL);
    expect(controle.getAttribute('aria-expanded')).toBe('false');
    expect(controle.className).toContain('min-h-11');
  });

  it('clique expande a tabela para todos os recebidos, sem navegar, e vira "Ver menos" com aria-expanded verdadeiro', async () => {
    const usuario = userEvent.setup();
    const { container } = renderizar(alertasComTotal(11, 11));

    await usuario.click(screen.getByRole('button', { name: 'Ver os 11 veículos' }));

    expect(linhas(container)).toBe(11);
    const controle = screen.getByRole('button', { name: 'Ver menos' });
    expect(controle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Ver os 11 veículos' })).toBeNull();
  });

  it('"Ver menos" recolhe para seis linhas e o foco continua no mesmo controle', async () => {
    const usuario = userEvent.setup();
    const { container } = renderizar(alertasComTotal(11, 11));
    const controle = screen.getByRole('button', { name: 'Ver os 11 veículos' });

    await usuario.click(controle);
    expect(document.activeElement).toBe(controle);
    await usuario.click(controle);

    expect(controle.textContent).toBe('Ver os 11 veículos');
    expect(controle.getAttribute('aria-expanded')).toBe('false');
    expect(linhas(container)).toBe(LIMITE_ALERTAS_INICIAL);
    expect(document.activeElement).toBe(controle);
  });

  it('expandida, a lista mantém a ordem que o servidor mandou', async () => {
    const usuario = userEvent.setup();
    const { container } = renderizar(alertasComTotal(9, 9));

    await usuario.click(screen.getByRole('button', { name: 'Ver os 9 veículos' }));

    const numeros = Array.from(container.querySelectorAll('tbody tr th')).map((celula) => celula.textContent?.match(/Modelo (\d+)/)?.[1]);
    expect(numeros).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  });
});

describe('ListaAlertasRevisao: aria-controls do controle', () => {
  it('aponta para um id que existe no documento, com a tabela que o controle expande (recolhida e aberta)', async () => {
    const usuario = userEvent.setup();
    renderizar(alertasComTotal(11, 11));
    const controle = screen.getByRole('button', { name: 'Ver os 11 veículos' });
    const idAlvo = controle.getAttribute('aria-controls');
    expect(idAlvo).toBeTruthy();

    const alvo = () => document.getElementById(idAlvo as string);
    expect(alvo()).not.toBeNull();
    expect(alvo()?.querySelector('table')).not.toBeNull();
    expect(alvo()?.querySelectorAll('tbody tr').length).toBe(LIMITE_ALERTAS_INICIAL);

    await usuario.click(controle);
    expect(alvo()?.querySelectorAll('tbody tr').length).toBe(11);

    await usuario.click(controle);
    expect(alvo()?.querySelectorAll('tbody tr').length).toBe(LIMITE_ALERTAS_INICIAL);
  });
});

describe('ListaAlertasRevisao: lista cortada pelo servidor (total 250, recebidos 100)', () => {
  it('o rótulo usa os 100 recebidos e a nota aparece recolhida e aberta', async () => {
    const usuario = userEvent.setup();
    const { container } = renderizar(alertasComTotal(100, 250));

    expect(screen.getByRole('button', { name: 'Ver os 100 veículos' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver os 250 veículos' })).toBeNull();
    expect(screen.getByText('A lista traz os 100 primeiros de 250 veículos.')).toBeTruthy();
    expect(linhas(container)).toBe(LIMITE_ALERTAS_INICIAL);

    await usuario.click(screen.getByRole('button', { name: 'Ver os 100 veículos' }));

    expect(linhas(container)).toBe(100);
    expect(screen.getByText('A lista traz os 100 primeiros de 250 veículos.')).toBeTruthy();
  });

  it('recebeu todos os alertas (total igual aos recebidos): o rótulo é o total e não há nota', async () => {
    const usuario = userEvent.setup();
    renderizar(alertasComTotal(11, 11));

    expect(screen.queryByText(/A lista traz/)).toBeNull();
    await usuario.click(screen.getByRole('button', { name: 'Ver os 11 veículos' }));

    expect(screen.queryByText(/A lista traz/)).toBeNull();
  });
});
