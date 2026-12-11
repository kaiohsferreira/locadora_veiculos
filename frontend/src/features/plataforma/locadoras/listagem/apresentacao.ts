import { VALOR_AUSENTE, formatarCep } from '@/lib/formatters';
import type { LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import { juntarPartes, temTexto } from '@/features/plataforma/compartilhado/apresentacao';

/** Cidade e UF na mesma célula, ex.: "Campinas/SP". Sem nenhum dos dois, o valor ausente. */
export function rotuloCidadeUf(cidade: string, uf: string): string {
  const partes = [cidade, uf].filter(temTexto);
  return partes.length > 0 ? partes.join('/') : VALOR_AUSENTE;
}

/**
 * Cidade e UF da célula da tabela, como no protótipo PlLocadoras.html: "São Paulo, SP". Acrescentada em 11/12/2026; a
 * `rotuloCidadeUf` segue igual (a peça compartilhada LocadoraCompras usa a outra forma).
 */
export function cidadeUfLocadora(cidade: string, uf: string): string {
  return juntarPartes([cidade, uf], ', ');
}

/** Endereço numa linha só: logradouro e número, complemento e bairro, e o CEP formatado. Sem dados, o valor ausente. */
export function montarEnderecoLocadora(detalhe: LocadoraPlataformaDetalhe): string {
  const linhaRua = [detalhe.logradouro, detalhe.numero].filter(temTexto).join(', ');
  const complementoBairro = [detalhe.complemento, detalhe.bairro].filter(temTexto).join(' - ');
  const cep = temTexto(detalhe.cep) ? formatarCep(detalhe.cep) : '';
  const partes = [linhaRua, complementoBairro, cep].filter((parte) => parte !== '');
  return partes.length > 0 ? partes.join(' - ') : VALOR_AUSENTE;
}

