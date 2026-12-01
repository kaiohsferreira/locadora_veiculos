import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo, Icone } from '@/components/ui';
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
}

/** Campos da categoria (nome, descrição e diária base) com as regras do servidor e os botões Cancelar e Salvar. */
export function FormularioCategoria({ valoresIniciais, enviando, erroGeral, errosCampos, aoEnviar, aoCancelar }: FormularioCategoriaProps) {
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
      <fieldset disabled={enviando} className="min-w-0 flex-1 space-y-4 overflow-y-auto border-0 px-6 py-4">
        {erroGeral !== null && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-status-perigo-fundo p-3 text-corpo-denso text-status-perigo">
            <Icone nome="error" tamanho={18} className="mt-0.5" />
            <span>{erroGeral}</span>
          </div>
        )}

        <Campo
          rotulo={MENSAGEM_PLATAFORMA_ROTULO_NOME}
          obrigatorio
          iconeInicial="label"
          autoComplete="off"
          data-foco-inicial
          erro={errors.nome?.message}
          {...register('nome')}
        />

        <Campo
          rotulo={MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO}
          iconeInicial="notes"
          autoComplete="off"
          erro={errors.descricao?.message}
          {...register('descricao')}
        />

        <Campo
          rotulo={MENSAGEM_PLATAFORMA_ROTULO_DIARIA}
          obrigatorio
          iconeInicial="payments"
          mascara={mascararMoedaDigitada}
          inputMode="numeric"
          autoComplete="off"
          dica={MENSAGEM_PLATAFORMA_AJUDA_DIARIA}
          erro={errors.valorDiariaBase?.message}
          {...register('valorDiariaBase')}
        />
      </fieldset>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-borda bg-steel-fundo px-6 py-4">
        <Botao variante="contorno" onClick={aoCancelar} disabled={enviando}>
          {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
        </Botao>
        <Botao type="submit" icone="save" carregando={enviando}>
          {MENSAGEM_PLATAFORMA_BOTAO_SALVAR}
        </Botao>
      </footer>
    </form>
  );
}
