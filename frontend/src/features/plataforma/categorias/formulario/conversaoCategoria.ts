import { converterMoedaPtBrParaNumero, mascararMoedaDigitada } from '@/lib/formatters';
import type { RequisicaoCategoria } from '@/types/categorias';
import type { CategoriaPlataforma } from '@/types/plataforma';
import type { FormularioCategoria } from './esquemaCategoria';

/** Valores iniciais: vazios para nova categoria; os da linha para editar. */
export function valoresIniciaisCategoria(categoria?: CategoriaPlataforma): FormularioCategoria {
  if (categoria === undefined) return { nome: '', descricao: '', valorDiariaBase: '' };
  return {
    nome: categoria.nome,
    descricao: categoria.descricao ?? '',
    valorDiariaBase: mascararMoedaDigitada(String(Math.round(categoria.valorDiariaBase * 100))),
  };
}

/**
 * Corpo de POST e PUT. Nome e descrição saem aparados; descrição em branco vai como null. O servidor normaliza os
 * espaços internos do nome; a caixa digitada é preservada.
 */
export function montarRequisicaoCategoria(valores: FormularioCategoria): RequisicaoCategoria {
  const descricao = valores.descricao.trim();
  return {
    nome: valores.nome.trim(),
    descricao: descricao.length > 0 ? descricao : null,
    valorDiariaBase: converterMoedaPtBrParaNumero(valores.valorDiariaBase) ?? 0,
  };
}
