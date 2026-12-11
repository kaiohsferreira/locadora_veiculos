import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { CabecalhoCadastroVeiculo } from './CabecalhoCadastroVeiculo';

function renderizar(modo: 'cadastro' | 'edicao'): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CabecalhoCadastroVeiculo modo={modo} caminhoFrota="/back-office/frota" />
    </MemoryRouter>,
  );
}

describe('CabecalhoCadastroVeiculo: cadastro', () => {
  it('mostra a trilha "Frota / Cadastrar veículo", o título e o texto de apoio', () => {
    const html = renderizar('cadastro');

    expect(html).toContain('href="/back-office/frota"');
    expect(html).toContain('Frota');
    expect(html).toContain('Cadastrar veículo');
    expect(html).toContain('<h1');
    expect(html).toContain('Cadastrar novo veículo');
    expect(html).toContain(
      'Preencha os dados técnicos, comerciais e de aquisição para integrar o ativo à frota operacional.',
    );
  });

  it('não mostra a etiqueta "ATIVO NOVO" (decisão 5)', () => {
    expect(renderizar('cadastro')).not.toContain('ATIVO NOVO');
  });
});

describe('CabecalhoCadastroVeiculo: alvo do link da trilha', () => {
  it('o link "Frota" da trilha tem 44 px de altura mínima (alvo de toque)', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CabecalhoCadastroVeiculo modo="cadastro" caminhoFrota="/back-office/frota" />
      </MemoryRouter>,
    );
    expect(html).toMatch(/<a [^>]*class="[^"]*inline-flex min-h-11 items-center[^"]*"[^>]*>/);
  });
});

describe('CabecalhoCadastroVeiculo: edição', () => {
  it('título e último item da trilha viram "Editar veículo", com o texto de apoio da edição', () => {
    const html = renderizar('edicao');

    expect(html).toContain('Editar veículo');
    expect(html).not.toContain('Cadastrar novo veículo');
    expect(html).not.toContain('Cadastrar veículo');
    expect(html).toContain('Atualize os dados técnicos, comerciais e de aquisição do veículo.');
    expect(html).not.toContain('integrar o ativo à frota operacional');
  });

  it('sem texto de apoio (veículo não encontrado): o cabeçalho não mostra apoio nenhum', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CabecalhoCadastroVeiculo modo="edicao" caminhoFrota="/back-office/frota" mostrarApoio={false} />
      </MemoryRouter>,
    );

    expect(html).toContain('Editar veículo');
    expect(html).not.toContain('Atualize os dados técnicos');
    expect(html).not.toContain('<p');
  });
});
