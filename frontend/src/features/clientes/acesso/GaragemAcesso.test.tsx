import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { Campo } from '@/components/ui';
import {
  ACESSO_BOTAO_ENTRAR,
  ACESSO_LEMBRAR_DICA,
  ACESSO_LEMBRAR_ROTULO,
  ACESSO_LINK_ESQUECI_SENHA,
  ACESSO_ROTULO_CPF_CADASTRADO,
  ACESSO_ROTULO_SENHA_ACESSO,
  ACESSO_SUBTITULO,
  ACESSO_TITULO,
  mensagemRodapeAcesso,
} from '@/lib/mensagens';
import { FormularioAcesso } from './FormularioAcesso';

// Nenhum teste chama a API: o cliente HTTP vira dublê (ele lê o navegador ao carregar, que não existe aqui).
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));
// O bloco do Google tem consultas próprias; estes testes cuidam só do conteúdo da tela sobre a garagem.
vi.mock('@/features/clientes/google/BlocoGoogle', () => ({
  BlocoGoogle: () => null,
}));

function renderizarFormulario(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <FormularioAcesso perfilInicial="CLIENTE" enviando={false} erroEnvio={null} aoEnviar={() => undefined} />
    </MemoryRouter>,
  );
}

describe('FormularioAcesso sobre a garagem (protótipo Acesso.html)', () => {
  it('mostra o título e o subtítulo do protótipo, com um único h1', () => {
    const html = renderizarFormulario();

    expect(html).toContain(ACESSO_TITULO);
    expect(html).toContain(ACESSO_SUBTITULO);
    expect(html.match(/<h1[\s>]/g)?.length).toBe(1);
  });

  it('mantém os campos, o botão e os links da barra com os rótulos do protótipo', () => {
    const html = renderizarFormulario();

    expect(html).toContain(ACESSO_ROTULO_CPF_CADASTRADO);
    expect(html).toContain(ACESSO_ROTULO_SENHA_ACESSO);
    expect(html).toContain(ACESSO_LINK_ESQUECI_SENHA);
    expect(html).toContain(ACESSO_BOTAO_ENTRAR);
    expect(html).toContain(ACESSO_LEMBRAR_ROTULO);
    expect(html).toContain(ACESSO_LEMBRAR_DICA);
  });

  it('não usa "·" em nenhum texto visível (regra do DESIGN.md)', () => {
    expect(renderizarFormulario()).not.toContain('·');
  });
});

describe('Campo na variante sobrePreto', () => {
  it('usa os tokens do fundo escuro e mostra o erro em tom claro com texto', () => {
    const html = renderToStaticMarkup(<Campo rotulo="CPF" variante="sobrePreto" erro="Informe o CPF." />);

    expect(html).toContain('bg-preto-campo-fundo');
    expect(html).toContain('text-sobre-preto-rotulo');
    expect(html).toContain('text-erro-fundo');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Informe o CPF.');
  });

  it('mantém o visual padrão quando a variante não é informada', () => {
    const html = renderToStaticMarkup(<Campo rotulo="CPF" erro="Informe o CPF." />);

    expect(html).not.toContain('bg-preto-campo-fundo');
    expect(html).toContain('text-erro-texto');
  });
});

describe('rodapé das telas de acesso', () => {
  it('sai como no protótipo, sem "·"', () => {
    expect(mensagemRodapeAcesso(2026)).toBe('© 2026 AutoVia. Aluguel e venda de veículos de locadoras parceiras.');
    expect(mensagemRodapeAcesso(2026)).not.toContain('·');
  });
});
