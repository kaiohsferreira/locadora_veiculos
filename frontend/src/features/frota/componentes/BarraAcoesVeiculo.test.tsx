import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_VEICULO_ACOES_ARIA,
  MENSAGEM_VEICULO_BOTAO_ATIVADO,
  MENSAGEM_VEICULO_BOTAO_CANCELAR,
  MENSAGEM_VEICULO_BOTAO_GRAVANDO,
  MENSAGEM_VEICULO_BOTAO_RASCUNHO,
  MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR,
  MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO,
} from '@/lib/mensagensVeiculos';
import { BarraAcoesVeiculo } from './BarraAcoesVeiculo';

const BASE = { formId: 'form-veiculo', enviando: false, aoCancelar: () => undefined };

describe('BarraAcoesVeiculo: cadastro', () => {
  it('tem os três botões do protótipo: Cancelar / voltar, Salvar como rascunho e Salvar e ativar veículo', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_CANCELAR);
    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_RASCUNHO);
    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR);
  });

  it('o principal envia o formulário pelo id (fica fora do form) e é do tipo submit', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} />);

    expect(html).toContain('form="form-veiculo"');
    expect(html).toContain('type="submit"');
  });

  it('é uma região com nome para leitores de tela, presa no pé da janela', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} />);

    expect(html).toContain(`aria-label="${MENSAGEM_VEICULO_ACOES_ARIA}"`);
    expect(html).toContain('sticky bottom-0 z-10');
  });

  it('enviando: o principal mostra "Gravando..." e fica ocupado e bloqueado', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} enviando />);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_GRAVANDO);
    expect(html).toContain('aria-busy="true"');
  });

  it('enviando: "Cancelar / voltar" fica desabilitado enquanto o cadastro é gravado', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} enviando />);

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*Cancelar \/ voltar/);
  });

  it('fora do envio: "Cancelar / voltar" fica habilitado', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} />);

    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*Cancelar \/ voltar/);
  });

  it('concluído: o principal mostra "Veículo ativado!" com o ícone done_all, bloqueado', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} concluido />);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_ATIVADO);
    expect(html).toContain('>done_all</span>');
    expect(html).toContain('disabled=""');
  });
});

describe('BarraAcoesVeiculo: edição', () => {
  it('o principal vira "Salvar alterações" e o rascunho some', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO);
    expect(html).not.toContain(MENSAGEM_VEICULO_BOTAO_RASCUNHO);
    expect(html).not.toContain(MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR);
    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_CANCELAR);
  });
});
