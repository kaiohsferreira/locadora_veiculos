/**
 * Classificação do termo de busca no front, SÓ para decidir a dica e se a busca sai. Quem decide o tipo é o servidor
 * (RegrasBuscaPessoa). Regras espelhadas do contrato: CPF = só dígitos (com ponto, traço e espaço) com 11 dígitos; e-mail =
 * texto com @ e formato de e-mail; nome = texto sem @ com pelo menos 3 letras. Qualquer outra coisa é inválida.
 */
export type TipoTermoPessoa = 'VAZIO' | 'CPF' | 'EMAIL' | 'NOME' | 'INVALIDO';

/** Formato mínimo de e-mail completo: algo@algo.algo, sem espaço. */
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Só dígitos, pontos, traços e espaços (a mesma máscara que o servidor aceita; barra não entra). */
const SOMENTE_NUMERO_COM_MASCARA = /^[\d.\-\s]+$/;
const TAMANHO_CPF = 11;
const LETRAS_MINIMAS_NOME = 3;

/**
 * Busca de CLIENTES (decisão do dono em 01/12/2026): só CPF completo ou e-mail completo. Nome não entra; o servidor responde
 * 400 para ele, e a tela nem chama.
 */
export type TipoTermoCliente = 'VAZIO' | 'CPF' | 'EMAIL' | 'INVALIDO';

export function classificarTermoCliente(termo: string): TipoTermoCliente {
  const tipo = classificarTermoPessoa(termo);
  return tipo === 'NOME' ? 'INVALIDO' : tipo;
}

export function classificarTermoPessoa(termo: string): TipoTermoPessoa {
  const aparado = termo.trim();
  if (aparado === '') return 'VAZIO';
  if (aparado.includes('@')) return FORMATO_EMAIL.test(aparado) ? 'EMAIL' : 'INVALIDO';
  if (SOMENTE_NUMERO_COM_MASCARA.test(aparado)) {
    return aparado.replace(/\D/g, '').length === TAMANHO_CPF ? 'CPF' : 'INVALIDO';
  }
  const letras = (aparado.match(/\p{L}/gu) ?? []).length;
  return letras >= LETRAS_MINIMAS_NOME ? 'NOME' : 'INVALIDO';
}
