import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ErroApi } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ConsultaPlataforma } from '../hooks/useConsultaPlataforma';
import type { EstadoOpcoesLocadoras } from '../hooks/useOpcoesLocadoras';
import { FiltroLocadoraConsulta } from './FiltroLocadoraConsulta';

const RESPOSTA: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const OPCOES_OK: EstadoOpcoesLocadoras = { data: RESPOSTA, isError: false, error: null };
const OPCOES_COM_ERRO: EstadoOpcoesLocadoras = {
  data: undefined,
  isError: true,
  error: new ErroApi({ status: 0, mensagem: 'Falha de teste' }),
};

function consultaCom(ativo: boolean, idLocadora: number | null, opcoes: EstadoOpcoesLocadoras): ConsultaPlataforma {
  return { ativo, idLocadora, definirLocadora: vi.fn(), opcoes };
}

function renderizar(consulta: ConsultaPlataforma): string {
  return renderToStaticMarkup(<FiltroLocadoraConsulta consulta={consulta} />);
}

describe('FiltroLocadoraConsulta: só para a equipe da plataforma', () => {
  it('para quem não é da equipe não renderiza nada', () => {
    expect(renderizar(consultaCom(false, null, OPCOES_OK))).toBe('');
  });

  it('para a equipe mostra o rótulo "Locadora", "Todas as locadoras" e as locadoras', () => {
    const html = renderizar(consultaCom(true, null, OPCOES_OK));

    expect(html).toContain('>Locadora<');
    expect(html).toContain('>Todas as locadoras<');
    expect(html).toContain('>Rota Sul<');
    expect(html).toContain('>Velha Frota (desativada)<');
  });

  it('a locadora escolhida aparece selecionada', () => {
    const html = renderizar(consultaCom(true, 1, OPCOES_OK));

    expect(html).toMatch(/<option value="1"[^>]*selected/);
  });

  it('sem locadora escolhida, a opção "Todas as locadoras" vem selecionada', () => {
    const html = renderizar(consultaCom(true, null, OPCOES_OK));

    expect(html).toMatch(/<option value=""[^>]*selected/);
  });

  it('com erro nas opções, mostra o aviso embaixo do select e segue com "Todas" (o hook já entrega null)', () => {
    const html = renderizar(consultaCom(true, null, OPCOES_COM_ERRO));

    expect(html).toContain('role="alert"');
    expect(html).toContain('Falha de teste');
    expect(html).toContain('>Todas as locadoras<');
    expect(html).toMatch(/<option value=""[^>]*selected/);
  });

  it('id da URL fora da lista ganha a opção extra "Locadora nº", no fim e selecionada', () => {
    const html = renderizar(consultaCom(true, 99, OPCOES_OK));

    expect(html).toContain('>Locadora nº 99<');
    expect(html).toMatch(/<option value="99"[^>]*selected/);
  });

  it('enquanto as opções carregam, não entra opção extra', () => {
    const carregando: EstadoOpcoesLocadoras = { data: undefined, isError: false, error: null };
    const html = renderizar(consultaCom(true, 99, carregando));

    expect(html).not.toContain('Locadora nº 99');
  });

  it('a altura repassada chega ao select: padrão (48 px, h-12) quando pedida; sem a prop, filtro (44 px, h-11)', () => {
    const comPadrao = renderToStaticMarkup(
      <FiltroLocadoraConsulta consulta={consultaCom(true, null, OPCOES_OK)} altura="padrao" />,
    );
    expect(comPadrao).toMatch(/<select [^>]*class="[^"]*\bh-12\b/);
    expect(comPadrao).not.toMatch(/<select [^>]*class="[^"]*\bh-11\b/);

    const semAltura = renderizar(consultaCom(true, null, OPCOES_OK));
    expect(semAltura).toMatch(/<select [^>]*class="[^"]*\bh-11\b/);
    expect(semAltura).not.toMatch(/<select [^>]*class="[^"]*\bh-12\b/);
  });

  it('o select sai em altura de filtro (44 px) e o rótulo fica oculto por padrão (só para leitores de tela), podendo ser mostrado', () => {
    const padrao = renderizar(consultaCom(true, null, OPCOES_OK));
    expect(padrao).toContain('class="sr-only">Locadora<');

    const ajustado = renderToStaticMarkup(
      <FiltroLocadoraConsulta consulta={consultaCom(true, null, OPCOES_OK)} ocultarRotulo={false} />,
    );
    expect(ajustado).toContain('h-11 border-borda-campo');
    expect(ajustado).toContain('class="text-corpo-denso font-semibold text-preto">Locadora<');
  });
});
