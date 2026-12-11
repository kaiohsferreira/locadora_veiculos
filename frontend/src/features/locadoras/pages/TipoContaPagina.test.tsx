import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { MENSAGEM_LOCADORA_SELO_AMBIENTE } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import TipoContaPagina from './TipoContaPagina';

function contextoCom(usuario: UsuarioSessao | null): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
}

/** Renderiza a tela na rota /cadastro, como a tabela de rotas faz (a tabela em si não é importável em teste). */
function renderizarTipoConta(usuario: UsuarioSessao | null = null): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.cadastro]}>
        <Routes>
          <Route path={CAMINHOS.cadastro} element={<TipoContaPagina />} />
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

/** Endereços (href) de todos os links e botões da tela. */
function hrefs(marcado: string): string[] {
  return [...marcado.matchAll(/href="([^"]+)"/g)].map((casamento) => casamento[1]);
}

describe('TipoContaPagina (tela 35): conteúdo', () => {
  it('mostra a pergunta, os dois cartões e os textos do desenho que o sistema cumpre', () => {
    const marcado = renderizarTipoConta();

    expect(marcado).toContain('Como você quer usar a AutoVia?');
    expect(marcado).toContain('Quero alugar ou comprar');
    expect(marcado).toContain('Sou uma locadora');
    expect(marcado).toContain('Criar conta de cliente');
    expect(marcado).toContain('Cadastrar minha locadora');
    expect(marcado).toContain('Reserve e alugue veículos de várias locadoras');
    expect(marcado).toContain('Anuncie a sua frota no catálogo integrado');
  });

  it('tem a nota de "Pessoa física" e "Pessoa jurídica" como etiquetas', () => {
    const marcado = renderizarTipoConta();

    expect(marcado).toContain('Pessoa física');
    expect(marcado).toContain('Pessoa jurídica');
  });

  it('não traz as promessas do desenho que o sistema não cumpre (tarifas, laudo, biometria, 24 horas, telefone e LGPD)', () => {
    const marcado = renderizarTipoConta();

    for (const termo of [
      'tarifas corporativas',
      'laudo',
      'verificados',
      'em tempo real',
      'biométric',
      '24 horas',
      '0800',
      'Criptografia',
      'LGPD',
      'Central 24/7',
    ]) {
      expect(marcado).not.toContain(termo);
    }
  });
});

describe('TipoContaPagina (tela 35): os três destinos', () => {
  it('"Criar conta de cliente" abre o cadastro do cliente (sem mudança)', () => {
    expect(hrefs(renderizarTipoConta())).toContain(CAMINHOS.cadastroDadosPessoais);
  });

  it('"Cadastrar minha locadora" abre a etapa 1 da locadora', () => {
    expect(hrefs(renderizarTipoConta())).toContain(CAMINHOS.cadastroLocadoraEmpresa);
  });

  it('"Fazer login" abre a tela de entrada', () => {
    expect(hrefs(renderizarTipoConta())).toContain(CAMINHOS.entrar);
  });

  it('não tem trilha de navegação, selo nem "Voltar ao início" (o desenho não os traz)', () => {
    const marcado = renderizarTipoConta();

    expect(marcado).not.toContain('Trilha de navegação');
    expect(marcado).not.toContain(MENSAGEM_LOCADORA_SELO_AMBIENTE);
    expect(marcado).not.toContain('Voltar ao início');
  });
});

describe('TipoContaPagina (tela 35): sessão ativa', () => {
  it('quem já tem sessão não vê a escolha do tipo de conta', () => {
    const marcado = renderizarTipoConta({ nome: 'Ana', perfil: 'cliente' });

    expect(marcado).not.toContain('Como você quer usar a AutoVia?');
  });
});

describe('TipoContaPagina (tela 35): layout do desenho', () => {
  it('não tem círculos decorativos com blur nem imagens (as fotos do protótipo ficam de fora: imagem não aprovada para o repositório)', () => {
    const marcado = renderizarTipoConta();

    expect(marcado).not.toContain('blur-3xl');
    expect(marcado).not.toContain('<img');
  });

  it('tem um único h1, com a pergunta da tela', () => {
    const marcado = renderizarTipoConta();

    expect(marcado.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it('os dois botões de ação usam o tamanho garagem do Botao (52 px de altura e 17 px de texto), sem sobrescrita com !', () => {
    const marcado = renderizarTipoConta();
    const botoes = [...marcado.matchAll(/<a[^>]*href="\/cadastro(?:\/dados-pessoais|\/locadora\/empresa)"[^>]*>/g)];

    expect(botoes).toHaveLength(2);
    for (const botao of botoes) {
      expect(botao[0]).toContain('min-h-[52px]');
      expect(botao[0]).toContain('text-botao-garagem');
      expect(botao[0]).not.toContain('!min-h');
    }
  });

  it('a altura das metades vai até o rodapé pela altura mínima da raiz, sem depender de flex-1 do layout', () => {
    const marcado = renderizarTipoConta();

    expect(marcado).toContain('min-h-[calc(100dvh-177px)]');
  });
});
