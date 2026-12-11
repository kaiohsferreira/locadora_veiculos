import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { LayoutBackOffice } from './LayoutBackOffice';
import { ConteudoMenuBackOffice } from './ConteudoMenuBackOffice';

const MENU_PLATAFORMA = 'aria-label="Menu da plataforma"';
const MENU_SISTEMA = 'aria-label="Módulos do sistema"';
const MENU_ADMINISTRACAO = 'aria-label="Administração"';
const LINK_VOLTAR_LOCADORA = '>Back office da locadora</a>';
const LINK_IR_PLATAFORMA = '>Administração da plataforma</a>';

/** Administrador da operadora com a equipe AUTOVIA: vê os dois mundos. */
const DONO_DOS_DOIS_MUNDOS: UsuarioSessao = {
  nome: 'Dono',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaNomeFantasia: 'AutoVia',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

/** Administrador de locadora comum: só o mundo da locadora. */
const ADMIN_LOCADORA: UsuarioSessao = {
  nome: 'Marina',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaNomeFantasia: 'Rota Sul Locadora',
  empresaOperadora: false,
};

/** Administrador da operadora que não é da equipe AUTOVIA: vê o mundo da locadora, não o da plataforma. */
const ADMIN_OPERADORA_SEM_EQUIPE: UsuarioSessao = {
  nome: 'Dono da locadora da operadora',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: false,
};

function contextoCom(usuario: UsuarioSessao): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
}

/** Renderiza o layout numa rota (locadora ou plataforma). */
function renderizarLayout(usuario: UsuarioSessao, rota: string = CAMINHOS.visaoGeral): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route element={<LayoutBackOffice />}>
            <Route path="*" element={<p>Conteúdo</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

const ROTA_LOCADORA = CAMINHOS.visaoGeral;
const ROTA_PLATAFORMA = CAMINHOS.plataformaVisaoGeral;

describe('rota da locadora: o mundo da locadora e o link para a plataforma', () => {
  it('quem vê os dois mundos não vê mais o grupo Plataforma na linha; vê o link "Administração da plataforma"', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_LOCADORA);

    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).not.toContain(`href="${CAMINHOS.plataformaCategorias}"`);
    expect(html).toContain(LINK_IR_PLATAFORMA);
    expect(html).toContain(`href="${CAMINHOS.plataformaVisaoGeral}"`);
  });

  it('a linha mostra o mundo da locadora: Módulos do sistema e Administração', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_LOCADORA);

    expect(html).toContain(MENU_SISTEMA);
    expect(html).toContain(MENU_ADMINISTRACAO);
    expect(html).toContain('>Equipe</a>');
  });

  it('quem só vê a locadora não vê link para a plataforma', () => {
    const html = renderizarLayout(ADMIN_LOCADORA, ROTA_LOCADORA);

    expect(html).not.toContain(LINK_IR_PLATAFORMA);
    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).not.toContain(`href="${CAMINHOS.plataformaVendas}"`);
  });

  it('administrador da operadora sem a equipe AUTOVIA não vê link para a plataforma', () => {
    const html = renderizarLayout(ADMIN_OPERADORA_SEM_EQUIPE, ROTA_LOCADORA);

    expect(html).not.toContain(LINK_IR_PLATAFORMA);
    expect(html).not.toContain(MENU_PLATAFORMA);
  });

  it('o cabeçalho mostra "Back office" com o nome da locadora, não "Administração"', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_LOCADORA);

    expect(html).toContain('>Back office <span');
    expect(html).not.toContain('>Administração <span');
    expect(html).toContain('aria-label="AutoVia back office, ir para a visão geral"');
  });
});

describe('rota da plataforma: só os itens da plataforma e o link de volta', () => {
  it('mostra o grupo "Menu da plataforma" com os seis itens, na ordem do protótipo', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).toContain(MENU_PLATAFORMA);
    const ordem = [
      '>Visão da plataforma<',
      '>Categorias<',
      '>Locadoras<',
      '>Usuários<',
      '>Aluguéis das locadoras<',
      '>Vendas das locadoras<',
    ].map((trecho) => html.indexOf(trecho));
    expect(ordem.every((posicao) => posicao > -1)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
  });

  it('não mostra os módulos da locadora nem a administração da locadora', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).not.toContain(MENU_SISTEMA);
    expect(html).not.toContain(MENU_ADMINISTRACAO);
    expect(html).not.toContain('>Equipe</a>');
    expect(html).not.toContain('>Frota</a>');
  });

  it('o cabeçalho mostra "Administração" e "Plataforma AutoVia" no lugar de "Back office" e a locadora', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).toContain('>Administração <span');
    expect(html).toContain('>Plataforma AutoVia</span>');
    expect(html).not.toContain('>Back office <span');
    expect(html).toContain('aria-label="AutoVia, administração da plataforma"');
  });

  it('quem vê os dois mundos tem o link "Back office da locadora" ao lado de Ver site', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).toContain(LINK_VOLTAR_LOCADORA);
    expect(html).toContain(`href="${CAMINHOS.visaoGeral}"`);
  });

  it('quem não vê nenhum item da plataforma, numa rota da plataforma, continua com o menu da locadora (sem menu vazio)', () => {
    const html = renderizarLayout(ADMIN_OPERADORA_SEM_EQUIPE, ROTA_PLATAFORMA);

    expect(html).toContain(MENU_SISTEMA);
    expect(html).toContain('>Frota</a>');
    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).toContain('>Back office <span');
  });

  it('quem não tem a equipe AUTOVIA nem vê a plataforma nem tem link de volta', () => {
    const html = renderizarLayout(ADMIN_OPERADORA_SEM_EQUIPE, ROTA_PLATAFORMA);

    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).not.toContain(LINK_VOLTAR_LOCADORA);
  });

  it('a identidade da pessoa mostra só o cargo, também na plataforma', () => {
    const html = renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).toContain('>Administrador</p>');
    expect(html).not.toContain('Administrador · AutoVia');
  });
});

describe('menu por cargo e empresa (regra de quem vê cada grupo, sem mudança)', () => {
  it('ADMINISTRADOR da operadora de tipo LOCADORA (sem a equipe AUTOVIA) não vê o grupo da plataforma nem na plataforma', () => {
    expect(renderizarLayout(ADMIN_OPERADORA_SEM_EQUIPE, ROTA_LOCADORA)).not.toContain(MENU_PLATAFORMA);
    expect(renderizarLayout(ADMIN_OPERADORA_SEM_EQUIPE, ROTA_PLATAFORMA)).not.toContain(MENU_PLATAFORMA);
  });

  it('funcionário da operadora que não é ADMINISTRADOR não vê a plataforma nem o link', () => {
    const gestor: UsuarioSessao = { nome: 'Equipe', perfil: 'funcionario', cargo: 'GESTOR_FROTA', empresaOperadora: true };
    const html = renderizarLayout(gestor, ROTA_LOCADORA);

    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).not.toContain(LINK_IR_PLATAFORMA);
  });

  it('"Vendas das locadoras" só para quem vê a plataforma (ADMINISTRADOR da operadora com a equipe)', () => {
    expect(renderizarLayout(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA)).toContain(`href="${CAMINHOS.plataformaVendas}"`);
    expect(renderizarLayout(ADMIN_LOCADORA, ROTA_PLATAFORMA)).not.toContain(`href="${CAMINHOS.plataformaVendas}"`);
  });
});

describe('gaveta do celular: a mesma regra de mundo', () => {
  function gavetaEm(usuario: UsuarioSessao, rota: string): string {
    return renderToStaticMarkup(
      <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
        <MemoryRouter initialEntries={[rota]}>
          <ConteudoMenuBackOffice />
        </MemoryRouter>
      </AutenticacaoContexto.Provider>,
    );
  }

  it('na plataforma, a gaveta mostra os itens da plataforma e o link de volta (quem vê os dois)', () => {
    const html = gavetaEm(DONO_DOS_DOIS_MUNDOS, ROTA_PLATAFORMA);

    expect(html).toContain(MENU_PLATAFORMA);
    expect(html).not.toContain(MENU_SISTEMA);
    expect(html).toContain(LINK_VOLTAR_LOCADORA);
  });

  it('na locadora, a gaveta mostra o mundo da locadora e o link para a plataforma (quem vê os dois)', () => {
    const html = gavetaEm(DONO_DOS_DOIS_MUNDOS, ROTA_LOCADORA);

    expect(html).toContain(MENU_SISTEMA);
    expect(html).not.toContain(MENU_PLATAFORMA);
    expect(html).toContain(LINK_IR_PLATAFORMA);
  });

  it('quem só vê a locadora não tem link para a plataforma na gaveta', () => {
    const html = gavetaEm(ADMIN_LOCADORA, ROTA_LOCADORA);

    expect(html).not.toContain(LINK_IR_PLATAFORMA);
  });
});
