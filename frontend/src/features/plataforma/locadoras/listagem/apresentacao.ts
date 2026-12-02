import { VALOR_AUSENTE, formatarCep } from '@/lib/formatters';
import type { LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import { juntarPartes, temTexto } from '@/features/plataforma/compartilhado/apresentacao';

/** Cidade e UF na mesma célula, ex.: "Campinas/SP". Sem nenhum dos dois, o valor ausente. */
export function rotuloCidadeUf(cidade: string, uf: string): string {
  const partes = [cidade, uf].filter(temTexto);
  return partes.length > 0 ? partes.join('/') : VALOR_AUSENTE;
}

/** Endereço numa linha só: logradouro e número, complemento e bairro, e o CEP formatado. Sem dados, o valor ausente. */
export function montarEnderecoLocadora(detalhe: LocadoraPlataformaDetalhe): string {
  const linhaRua = [detalhe.logradouro, detalhe.numero].filter(temTexto).join(', ');
  const complementoBairro = [detalhe.complemento, detalhe.bairro].filter(temTexto).join(' - ');
  const cep = temTexto(detalhe.cep) ? formatarCep(detalhe.cep) : '';
  const partes = [linhaRua, complementoBairro, cep].filter((parte) => parte !== '');
  return partes.length > 0 ? partes.join(' - ') : VALOR_AUSENTE;
}

/** Segunda linha da célula Locadora: "{razão social} · {cidade/UF}" (o que houver). */
export function linhaSecundariaLocadora(razaoSocial: string, cidade: string, uf: string): string {
  const cidadeUf = juntarPartes([cidade, uf], '/');
  return juntarPartes([razaoSocial, cidadeUf]);
}
