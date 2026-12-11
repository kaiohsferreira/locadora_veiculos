import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  ContextoCadastroLocadora,
  type ContextoCadastroLocadoraValor,
  type ResultadoCadastroLocadora,
} from '@/features/locadoras/cadastro/ContextoCadastroLocadora';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import CadastroLocadoraConfirmacaoPagina from './CadastroLocadoraConfirmacaoPagina';

vi.mock('@/api/client', () => ({
  api: { post: vi.fn() },
}));

const RESULTADO: ResultadoCadastroLocadora = {
  empresa: {
    idEmpresa: 7,
    razaoSocial: 'Rota Sul Locadora de Veículos Ltda',
    nomeFantasia: 'Rota Sul Locadora',
    cnpj: '14829401000192',
    cnpjStr: '14.829.401/0001-92',
    telefone: '5133429000',
    email: 'contato@rotasul.com.br',
    cep: '90200310',
    logradouro: 'Av. Severo Dullius',
    numero: '1240',
    complemento: null,
    bairro: 'São João',
    cidade: 'Porto Alegre',
    uf: 'RS',
    ativo: true,
    idFuncionarioResponsavel: 21,
    responsavelNome: 'Marina Costa',
    matriculaResponsavel: 'MAT-0001',
    dataCadastroStr: '13/11/2026 10:00',
  },
  emailAcesso: 'marina@rotasul.com.br',
  loginAutomatico: true,
};

/** Sessão com o cargo dado quando autenticado (padrão ADMINISTRADOR, o responsável da locadora). */
function autenticacao(autenticado: boolean, cargo: CargoFuncionario = 'ADMINISTRADOR'): AutenticacaoContextoValor {
  return {
    usuario: autenticado ? { nome: 'Marina Costa', perfil: 'funcionario', cargo, empresaNomeFantasia: 'Rota Sul Locadora' } : null,
    autenticado,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => false,
  };
}

function contextoCom(resultado: ResultadoCadastroLocadora | null): ContextoCadastroLocadoraValor {
  return {
    dadosEmpresa: null,
    salvarDadosEmpresa: () => undefined,
    dadosResponsavel: null,
    salvarDadosResponsavel: () => undefined,
    errosServidor: [],
    definirErrosServidor: () => undefined,
    removerErrosServidor: () => undefined,
    conflitos: {},
    registrarConflitos: () => undefined,
    resultado,
    salvarResultado: () => undefined,
  };
}

function renderizar(resultado: ResultadoCadastroLocadora | null, estaAutenticado: boolean, cargo: CargoFuncionario = 'ADMINISTRADOR'): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={autenticacao(estaAutenticado, cargo)}>
      <QueryClientProvider client={new QueryClient()}>
        <ContextoCadastroLocadora.Provider value={contextoCom(resultado)}>
          <MemoryRouter initialEntries={[CAMINHOS.cadastroLocadoraConfirmacao]}>
            <Routes>
              <Route path={CAMINHOS.cadastroLocadoraConfirmacao} element={<CadastroLocadoraConfirmacaoPagina />} />
              <Route path={CAMINHOS.cadastroLocadoraEmpresa} element={<p>ETAPA_UM</p>} />
            </Routes>
          </MemoryRouter>
        </ContextoCadastroLocadora.Provider>
      </QueryClientProvider>
    </AutenticacaoContexto.Provider>,
  );
}

describe('CadastroLocadoraConfirmacaoPagina (tela 38): resumo com os dados devolvidos', () => {
  it('mostra o título e o nome fantasia da conta criada', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('Locadora cadastrada');
    expect(marcado).toContain('Rota Sul Locadora');
    expect(marcado).toContain('Etapa 3 de 3 concluída');
  });

  it('o resumo traz o CNPJ formatado, a cidade e a UF, o responsável e o e-mail de acesso digitado', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('14.829.401/0001-92');
    expect(marcado).toContain('Porto Alegre, RS');
    expect(marcado).toContain('E-mail do responsável');
    expect(marcado).not.toContain('E-mail de acesso');
    expect(marcado).toContain('Marina Costa');
    expect(marcado).toContain('marina@rotasul.com.br');
    expect(marcado).toContain('Resumo do cadastro');
  });

  it('mostra "Ativo no sistema" só quando a empresa está ativa', () => {
    expect(renderizar(RESULTADO, true)).toContain('Ativo no sistema');
    expect(renderizar({ ...RESULTADO, empresa: { ...RESULTADO.empresa, ativo: false } }, true)).not.toContain(
      'Ativo no sistema',
    );
  });

  it('o e-mail de acesso é o devolvido pela API (responsavelEmail), não o digitado', () => {
    const marcado = renderizar(
      { ...RESULTADO, emailAcesso: 'digitado@rotasul.com.br', empresa: { ...RESULTADO.empresa, responsavelEmail: 'api@rotasul.com.br' } },
      true,
    );

    expect(marcado).toContain('api@rotasul.com.br');
    expect(marcado).not.toContain('digitado@rotasul.com.br');
  });

  it('sem responsavelEmail na resposta, usa o e-mail digitado como reserva', () => {
    const marcado = renderizar({ ...RESULTADO, emailAcesso: 'digitado@rotasul.com.br' }, true);

    expect(marcado).toContain('digitado@rotasul.com.br');
  });

  it('não traz os textos omitidos: plano, e-mail de confirmação, celular, promessa de criptografia', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).not.toContain('Plano Inicial');
    expect(marcado).not.toContain('Empresarial AutoVia');
    expect(marcado).not.toContain('Enviamos um e-mail');
    expect(marcado).not.toContain('Celular');
    expect(marcado).not.toContain('criptografia de ponta a ponta');
  });
});

describe('CadastroLocadoraConfirmacaoPagina (tela 38): faixa preta, resumo e próximos passos', () => {
  it('tem um único h1 (o título da faixa preta) e a faixa é preta com o título grande', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado.match(/<h1[\s>]/g)?.length).toBe(1);
    expect(marcado).toContain('<h1 class="text-titulo-garagem largura-125 text-branco">Locadora cadastrada</h1>');
    expect(marcado).toMatch(/<section class="bg-preto text-branco/);
  });

  it('com sessão, o texto da faixa diz que a pessoa entrou como administradora', () => {
    expect(renderizar(RESULTADO, true)).toContain('Você entrou como administrador e pode começar pelo cadastro da frota.');
  });

  it('mostra a razão social no resumo da empresa, além do nome fantasia', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('Razão social');
    expect(marcado).toContain('Rota Sul Locadora de Veículos Ltda');
  });

  it('mostra "Próximos passos" com os três itens do desenho, em lista numerada', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('Próximos passos');
    expect(marcado).toContain('Cadastre os veículos da frota');
    expect(marcado).toContain('Eles aparecem no catálogo assim que forem ativados.');
    expect(marcado).toContain('Defina as cobranças extras');
    expect(marcado).toContain('Km excedente, combustível e atraso, por categoria.');
    expect(marcado).toContain('Adicione a equipe');
    expect(marcado).toContain('Atendentes e gestores de frota com o acesso certo.');
    expect(marcado.match(/<li[\s>]/g)).toHaveLength(3);
    expect(marcado.match(/aria-current="step"/g)).toHaveLength(1);
  });

  it('o resumo é uma seção plana: sem cartão, sem borda, sem padding nem sombra', () => {
    const marcado = renderizar(RESULTADO, true);
    const abertura = marcado.match(/<section aria-labelledby="resumo-cadastro-titulo" class="([^"]*)"/);

    expect(abertura).not.toBeNull();
    expect(abertura?.[1]).not.toMatch(/\b(rounded-painel|bg-branco|shadow|p-7|border)/);
    expect(abertura?.[1]).toContain('flex');
  });

  it('a lista de próximos passos não tem divisória por item e só o primeiro passo está em destaque', () => {
    const marcado = renderizar(RESULTADO, true);
    const lista = marcado.match(/<section aria-labelledby="proximos-passos-titulo"[\s\S]*?<\/section>/)?.[0] ?? '';
    const itens = lista.match(/<li[\s\S]*?<\/li>/g) ?? [];

    expect(lista).not.toContain('border-t');
    expect(itens).toHaveLength(3);
    // Primeiro passo: círculo preenchido de preto e aria-current; os outros, círculo vazio e sem aria-current.
    expect(itens[0]).toContain('aria-current="step"');
    expect(itens[0]).toContain('bg-preto');
    expect(itens[1]).not.toContain('aria-current');
    expect(itens[1]).not.toContain('bg-preto');
    expect(itens[2]).not.toContain('aria-current');
    expect(itens[2]).not.toContain('bg-preto');
  });

  it('a lista tem o nome "Próximos passos" (aria-label) e não anuncia progresso de cadastro', () => {
    const marcado = renderizar(RESULTADO, true);
    const lista = marcado.match(/<section aria-labelledby="proximos-passos-titulo"[\s\S]*?<\/section>/)?.[0] ?? '';

    expect(lista).toContain('aria-label="Próximos passos"');
    expect(lista).not.toContain('Etapas do cadastro');
    expect(lista).not.toContain('etapa atual');
    expect(lista).not.toContain('Pendente');
  });

  it('a nota diz que nenhuma senha foi guardada neste navegador', () => {
    expect(renderizar(RESULTADO, true)).toContain('Nenhuma senha foi guardada neste navegador.');
  });

  it('não traz os blocos antigos nem a sombra, o separador de texto ou a caixa alta', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).not.toContain('shadow-destaque');
    expect(marcado).not.toContain('ETAPA 3 DE 3');
    expect(marcado).not.toContain(' · ');
    expect(marcado).not.toContain('uppercase');
    expect(marcado).not.toContain('→');
    expect(marcado).not.toMatch(/\b(navy|steel|offwhite|bg-status-|text-status-)[-\w]*/);
  });
});

describe('CadastroLocadoraConfirmacaoPagina (tela 38): botões com e sem sessão', () => {
  it('com sessão: "Ir para o meu painel" leva ao back office e "Cadastrar o primeiro veículo" ao cadastro de veículo', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('Ir para o meu painel');
    expect(marcado).toContain(`href="${CAMINHOS.backOffice}"`);
    expect(marcado).toContain('Cadastrar o primeiro veículo');
    expect(marcado).toContain(`href="${CAMINHOS.frotaNovoVeiculo}"`);
    expect(marcado).not.toContain('Fazer login');
  });

  it('Z8: com sessão de quem não cadastra veículo, "Ir para o meu painel" fica e o atalho do primeiro veículo some', () => {
    for (const cargo of ['ATENDENTE', 'VENDEDOR', 'FINANCEIRO', 'ADMINISTRATIVO'] as const) {
      const marcado = renderizar(RESULTADO, true, cargo);

      expect(marcado, cargo).toContain('Ir para o meu painel');
      expect(marcado, cargo).not.toContain('Cadastrar o primeiro veículo');
      expect(marcado, cargo).not.toContain(`href="${CAMINHOS.frotaNovoVeiculo}"`);
    }
  });

  it('Z8: GESTOR_FROTA e ADMINISTRADOR veem o atalho do primeiro veículo', () => {
    for (const cargo of ['GESTOR_FROTA', 'ADMINISTRADOR'] as const) {
      const marcado = renderizar(RESULTADO, true, cargo);

      expect(marcado, cargo).toContain('Cadastrar o primeiro veículo');
      expect(marcado, cargo).toContain(`href="${CAMINHOS.frotaNovoVeiculo}"`);
    }
  });

  it('Z8: sem sessão, o atalho do primeiro veículo aparece (quem acabou de criar a locadora será o administrador dela)', () => {
    const marcado = renderizar(RESULTADO, false);

    expect(marcado).toContain('Cadastrar o primeiro veículo');
    expect(marcado).toContain(`href="${CAMINHOS.frotaNovoVeiculo}"`);
    expect(marcado).toContain('Fazer login');
  });

  it('sem sessão (login automático falhou): oferece "Fazer login" no lugar do painel e avisa que a conta foi criada', () => {
    const marcado = renderizar({ ...RESULTADO, loginAutomatico: false }, false);

    expect(marcado).toContain('Fazer login');
    expect(marcado).toContain(`href="${CAMINHOS.entrar}"`);
    expect(marcado).not.toContain('Ir para o meu painel');
    expect(marcado).toContain('A conta foi criada, mas não foi possível entrar automaticamente.');
    expect(marcado).toContain('Entre com o CPF do responsável para acessar o painel de gestão da sua frota.');
  });

  it('sem a conta criada em memória (recarregou a página), não mostra a confirmação', () => {
    expect(renderizar(null, false)).not.toContain('Locadora cadastrada');
  });
});

describe('CadastroLocadoraConfirmacaoPagina (tela 38): texto da sessão', () => {
  it('com sessão aberta, diz que a pessoa entrou como administrador e não pede login', () => {
    const marcado = renderizar(RESULTADO, true);

    expect(marcado).toContain('Você entrou como administrador e pode começar pelo cadastro da frota.');
    expect(marcado).not.toContain('Entre com o CPF do responsável para acessar o painel de gestão da sua frota.');
  });

  it('sem sessão, usa o texto alternativo (entrar com o CPF) e não diz que a pessoa entrou', () => {
    const marcado = renderizar(RESULTADO, false);

    expect(marcado).toContain('Entre com o CPF do responsável para acessar o painel de gestão da sua frota.');
    expect(marcado).not.toContain('Você entrou como administrador');
  });
});
