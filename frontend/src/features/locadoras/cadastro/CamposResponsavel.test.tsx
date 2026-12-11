import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { useForm } from 'react-hook-form';
import { BlocoSenhaResponsavel } from './CamposResponsavel';
import type { FormularioResponsavel } from './esquemaResponsavel';

/** Formulário mínimo para renderizar o bloco de senha com o `register` real do react-hook-form. */
function FormularioSenha({ senha, confirmacao }: { senha: string; confirmacao: string }) {
  const { register, formState: { errors } } = useForm<FormularioResponsavel>();
  return <BlocoSenhaResponsavel registrar={register} erros={errors} senha={senha} confirmacao={confirmacao} />;
}

const TEXTO_COINCIDEM = 'As senhas coincidem.';

describe('BlocoSenhaResponsavel: texto de coincidência (etapa 2)', () => {
  it('com senhas iguais, mostra "As senhas coincidem."', () => {
    const marcado = renderToStaticMarkup(<FormularioSenha senha="Rotasul2025" confirmacao="Rotasul2025" />);

    expect(marcado).toContain(TEXTO_COINCIDEM);
  });

  it('com senhas diferentes, não mostra o texto de coincidência', () => {
    const marcado = renderToStaticMarkup(<FormularioSenha senha="Rotasul2025" confirmacao="Rotasul2026" />);

    expect(marcado).not.toContain(TEXTO_COINCIDEM);
  });

  it('com a confirmação vazia, não mostra o texto mesmo que a senha esteja preenchida', () => {
    const marcado = renderToStaticMarkup(<FormularioSenha senha="Rotasul2025" confirmacao="" />);

    expect(marcado).not.toContain(TEXTO_COINCIDEM);
  });
});
