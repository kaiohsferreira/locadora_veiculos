// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { BlocoHabilitacao } from './CamposCadastro';
import { DOCUMENTOS_INICIAL, type FormularioDocumentos } from './esquemaCadastro';

const SELO = 'Informada';
const LINHA_MAIS_3 = 'Mais de 3 anos até o vencimento';

function Formulario({ erros = {} }: { erros?: FieldErrors<FormularioDocumentos> }) {
  const { register, control } = useForm<FormularioDocumentos>({ defaultValues: DOCUMENTOS_INICIAL });
  return <BlocoHabilitacao registrar={register} erros={erros} controle={control} />;
}

const ERRO_VALIDADE: FieldErrors<FormularioDocumentos> = {
  cnhValidade: { type: 'server', message: 'Data recusada pelo servidor.' },
};

function campoValidade(): HTMLInputElement {
  return screen.getByLabelText(/Data de validade da CNH/) as HTMLInputElement;
}

/** Digita a validade no campo (um evento de mudança, sem saída do campo). */
function digitarValidade(valor: string): void {
  fireEvent.change(campoValidade(), { target: { value: valor } });
}

describe('BlocoHabilitacao: selo e linha da validade da CNH', () => {
  beforeEach(() => {
    // Só a data é fixada: os timers continuam reais.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 10, 0));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('sem data não há selo nem linha', () => {
    render(<Formulario />);
    expect(screen.queryByText(SELO)).toBeNull();
    expect(screen.queryByText(LINHA_MAIS_3)).toBeNull();
  });

  it('digitar uma data futura mostra o selo e a linha, sem esperar a saída do campo', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    expect(screen.getByText(SELO)).toBeTruthy();
    expect(screen.getByText(LINHA_MAIS_3)).toBeTruthy();
  });

  it('hoje mostra o selo e "Vence hoje."', () => {
    render(<Formulario />);
    digitarValidade('2026-12-01');
    expect(screen.getByText(SELO)).toBeTruthy();
    expect(screen.getByText('Vence hoje.')).toBeTruthy();
  });

  it('trocar para uma data passada faz o selo e a linha sumirem, sem esperar a saída do campo', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    expect(screen.getByText(SELO)).toBeTruthy();
    digitarValidade('2020-01-01');
    expect(screen.queryByText(SELO)).toBeNull();
    expect(screen.queryByText(LINHA_MAIS_3)).toBeNull();
  });

  it('limpar o campo faz o selo e a linha sumirem', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    digitarValidade('');
    expect(screen.queryByText(SELO)).toBeNull();
    expect(screen.queryByText(LINHA_MAIS_3)).toBeNull();
  });

  it('não mostra os textos que ficaram fora do desenho', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    const texto = document.body.textContent ?? '';
    expect(texto).not.toContain('Conferido');
    expect(texto).not.toContain('Validação via Base Nacional de Condutores');
    expect(texto).not.toContain('Apto Frota');
    expect(texto).not.toContain('Permite locação de Compactos até SUVs 4x4');
    expect(texto).not.toContain('CNH Válida');
    expect(texto).not.toContain('renovação obrigatória');
  });

  it('o selo usa o ícone event_available', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    const icone = screen.getByText(SELO).querySelector('.material-symbols-outlined');
    expect(icone?.textContent).toBe('event_available');
  });

  it('o selo continua aparecendo, inteiro (sem quebrar por dentro), com a linha de rótulo que pode descer', () => {
    render(<Formulario />);
    digitarValidade('2030-12-31');
    const selo = screen.getByText(SELO);
    expect(selo.className).toContain('whitespace-nowrap');
    expect(selo.className).toContain('shrink-0');
    expect(selo.parentElement?.className).toContain('flex-wrap');
  });

  it('com erro no campo da validade, data futura não mostra selo nem linha: fica só a mensagem de erro', () => {
    render(<Formulario erros={ERRO_VALIDADE} />);
    digitarValidade('2030-12-31');
    expect(screen.getByText('Data recusada pelo servidor.')).toBeTruthy();
    expect(screen.queryByText(SELO)).toBeNull();
    expect(screen.queryByText(LINHA_MAIS_3)).toBeNull();
  });

  it('quando o erro some e a data é futura, o selo e a linha voltam', () => {
    const tela = render(<Formulario erros={ERRO_VALIDADE} />);
    digitarValidade('2030-12-31');
    expect(screen.queryByText(SELO)).toBeNull();
    tela.rerender(<Formulario />);
    expect(screen.getByText(SELO)).toBeTruthy();
    expect(screen.getByText(LINHA_MAIS_3)).toBeTruthy();
  });
});
