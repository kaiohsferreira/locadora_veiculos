import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo, Icone } from '@/components/ui';
import { CLASSES_ERRO, CLASSES_ROTULO } from '@/components/ui/estilosCampo';
import { mascararMoedaDigitada } from '@/lib/formatters';
import {
  MENSAGEM_PLATAFORMA_AJUDA_DIARIA,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
  MENSAGEM_PLATAFORMA_BOTAO_SALVAR,
  MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO,
  MENSAGEM_PLATAFORMA_ROTULO_DIARIA,
  MENSAGEM_PLATAFORMA_ROTULO_NOME,
} from '@/lib/mensagens';
import { ESQUEMA_CATEGORIA, type FormularioCategoria as ValoresFormulario } from '../formulario/esquemaCategoria';
import type { CampoCategoria, ErrosCamposCategoria } from '../erros/mapeamentoErroCategoria';

/** Ordem dos campos na tela: o primeiro com erro do servidor recebe o foco. */
const CAMPOS_NA_ORDEM: readonly CampoCategoria[] = ['nome', 'descricao', 'valorDiariaBase'];

/** Caixa de texto do formulário (protótipo `.f`, em 1,5 px de borda). Erro troca a borda. */
const CLASSES_CAIXA =
  'w-full rounded-controle border-1.5 border-borda-campo bg-branco px-3 py-2 text-apoio-leitura text-preto hover:border-preto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento aria-[invalid=true]:border-erro disabled:bg-cinza-faixa disabled:text-texto-secundario';

export interface FormularioCategoriaProps {
  valoresIniciais: ValoresFormulario;
  /** Enquanto grava, os campos e os botões ficam desabilitados. */
  enviando: boolean;
  /** Aviso geral do envio (ex.: falha de conexão), no topo do formulário. */
  erroGeral: string | null;
  /** Erros por campo vindos do servidor; cada envio com erro traz um objeto novo. */
  errosCampos: ErrosCamposCategoria;
  aoEnviar: (valores: ValoresFormulario) => void;
  aoCancelar: () => void;
  /**
   * Bloco da foto (ou a orientação da categoria nova), abaixo dos campos. Fica FORA do fieldset: o fieldset desabilita os
   * controles filhos enquanto o formulário grava, e os botões da foto têm vida própria (envio na hora).
   */
  blocoFoto?: ReactNode;
  /**
   * Nota de uso da categoria (ex.: "604 veículos de 11 locadoras usam esta categoria."), depois da diária e antes da foto.
   * Dentro do fieldset: fica desabilitada com o formulário enquanto grava, como o resto dos campos.
   */
  nota?: ReactNode;
}

/**
 * Campos da categoria (nome, descrição e diária base) com as regras do servidor e os botões Cancelar e Salvar. Nome é o
 * primeiro campo e recebe o foco ao abrir (`data-foco-inicial`). A descrição é uma área de texto, como no protótipo.
 */
export function FormularioCategoria({
  valoresIniciais,
  enviando,
  erroGeral,
  errosCampos,
  aoEnviar,
  aoCancelar,
  blocoFoto,
  nota,
}: FormularioCategoriaProps) {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<ValoresFormulario>({
    defaultValues: valoresIniciais,
    resolver: zodResolver(ESQUEMA_CATEGORIA),
  });
  const idDescricao = useId();
  const idErroDescricao = useId();

  /** Campo com erro do servidor que ainda espera o foco (o foco só vai depois que o envio termina). */
  const focoPendente = useRef<CampoCategoria | null>(null);

  // Erros do servidor viram erro do campo; o primeiro (na ordem da tela) fica pendente para receber o foco.
  useEffect(() => {
    for (const campo of CAMPOS_NA_ORDEM) {
      const mensagem = errosCampos[campo];
      if (mensagem === undefined) continue;
      setError(campo, { type: 'server', message: mensagem });
    }
    focoPendente.current = CAMPOS_NA_ORDEM.find((campo) => errosCampos[campo] !== undefined) ?? null;
  }, [errosCampos, setError]);

  // O fieldset fica desabilitado durante o envio, e o navegador não dá foco a campo desabilitado: o foco vai quando acaba.
  useEffect(() => {
    const campo = focoPendente.current;
    if (enviando || campo === null) return;
    focoPendente.current = null;
    setFocus(campo);
  }, [enviando, errosCampos, setFocus]);

  return (
    <form onSubmit={handleSubmit(aoEnviar)} noValidate className="flex min-h-0 flex-1 flex-col" aria-busy={enviando || undefined}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <fieldset disabled={enviando} className="flex min-w-0 flex-col gap-5 border-0 px-6 pt-5 pb-6">
          {erroGeral !== null && (
            <div role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
              <Icone nome="error" tamanho={18} className="mt-0.5" />
              <span>{erroGeral}</span>
            </div>
          )}

          <Campo
            rotulo={MENSAGEM_PLATAFORMA_ROTULO_NOME}
            obrigatorio
            autoComplete="off"
            data-foco-inicial
            erro={errors.nome?.message}
            {...register('nome')}
          />

          <div className="flex flex-col gap-2">
            <label htmlFor={idDescricao} className={CLASSES_ROTULO}>
              {MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO}
            </label>
            <textarea
              id={idDescricao}
              rows={4}
              autoComplete="off"
              aria-invalid={errors.descricao !== undefined || undefined}
              aria-describedby={errors.descricao !== undefined ? idErroDescricao : undefined}
              className={`${CLASSES_CAIXA} resize-y`}
              {...register('descricao')}
            />
            {errors.descricao?.message && (
              <p id={idErroDescricao} className={CLASSES_ERRO}>
                {errors.descricao.message}
              </p>
            )}
          </div>

          <Campo
            rotulo={MENSAGEM_PLATAFORMA_ROTULO_DIARIA}
            obrigatorio
            mascara={mascararMoedaDigitada}
            inputMode="numeric"
            autoComplete="off"
            dica={MENSAGEM_PLATAFORMA_AJUDA_DIARIA}
            erro={errors.valorDiariaBase?.message}
            {...register('valorDiariaBase')}
          />
          {nota}
        </fieldset>
        {blocoFoto}
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-linha bg-cinza-claro px-6 py-4">
        <Botao type="submit" icone="save" carregando={enviando}>
          {MENSAGEM_PLATAFORMA_BOTAO_SALVAR}
        </Botao>
        <Botao variante="contorno" onClick={aoCancelar} disabled={enviando}>
          {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
        </Botao>
      </footer>
    </form>
  );
}
