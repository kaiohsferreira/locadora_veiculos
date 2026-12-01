/**
 * Regras da leitura da CNH (tela 21). Funções puras, sem React. O servidor lê a imagem; aqui se decide quando chamar a rota,
 * o que preencher e qual aviso mostrar. A leitura nunca apaga o que a pessoa digitou ou editou: só troca campo vazio
 * ou campo que ainda tem exatamente o valor que a leitura anterior pôs.
 */
import { obterMensagemErro } from '@/lib/erros';
import { somenteDigitos } from '@/lib/formatters';
import { MENSAGEM_LEITURA_CNH_FALHOU } from '@/lib/mensagensLeituraCnh';
import { ehDataIsoPassada, ehDataIsoValida } from '@/lib/validadores';
import { CATEGORIA_CNH } from '@/types/enums';
import { ErroApi } from '@/types/api';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';
import { LIMITES_CADASTRO } from './esquemaCadastro';

/** Tamanho máximo que o leitor aceita: 4 MB (4 × 1024 × 1024 bytes). Acima disso a leitura não roda. */
export const TAMANHO_MAXIMO_LEITURA_CNH_BYTES = 4 * 1024 * 1024;

/** Só imagem: o leitor não aceita PDF. */
const TIPOS_LEITURA_CNH: readonly string[] = ['image/jpeg', 'image/png'];

/** Arquivo que o leitor aceita: JPG ou PNG, até 4 MB. */
export function ehArquivoLeituravelCnh(arquivo: { type: string; size: number }): boolean {
  return TIPOS_LEITURA_CNH.includes(arquivo.type) && arquivo.size <= TAMANHO_MAXIMO_LEITURA_CNH_BYTES;
}

/**
 * O que fazer quando a pessoa escolhe a CNH: `ler` chama a rota; `avisar` não chama e mostra o aviso para digitar (PDF ou
 * arquivo acima de 4 MB); `nada` não faz nada (modo só enviar, em que os campos da CNH estão escondidos).
 */
export type DecisaoLeituraCnh = { tipo: 'ler' } | { tipo: 'avisar' } | { tipo: 'nada' };

export function decidirLeituraCnh(entrada: { arquivo: { type: string; size: number }; modoSoEnviar: boolean }): DecisaoLeituraCnh {
  if (entrada.modoSoEnviar) return { tipo: 'nada' };
  return ehArquivoLeituravelCnh(entrada.arquivo) ? { tipo: 'ler' } : { tipo: 'avisar' };
}

/** Valores atuais dos três campos da CNH do formulário. */
export interface ValoresCamposCnh {
  cnhNumero: string;
  cnhCategoria: string;
  cnhValidade: string;
}

/** Valores de um conjunto de campos da CNH. Campo ausente = não mexer. */
export interface PreenchimentoCnh {
  cnhNumero?: string;
  cnhCategoria?: string;
  cnhValidade?: string;
}

const CAMPOS_CNH: readonly (keyof ValoresCamposCnh)[] = ['cnhNumero', 'cnhCategoria', 'cnhValidade'];

function estaVazio(valor: string): boolean {
  return valor.trim() === '';
}

function ehCategoriaDaLista(valor: string): boolean {
  return (CATEGORIA_CNH as readonly string[]).includes(valor);
}

/**
 * Pode trocar o campo: está vazio, ou ainda tem exatamente o valor que a leitura anterior pôs (a pessoa não mexeu). Campo
 * que a pessoa digitou ou editou nunca entra aqui, porque o valor deixou de ser o da leitura.
 */
function podeTrocar(atual: string, anterior: string | undefined): boolean {
  return estaVazio(atual) || (anterior !== undefined && atual === anterior);
}

/** Resultado de uma leitura: o que muda agora no formulário (`aplicar`) e o que a leitura pôs em cada campo (`rastro`). */
export interface PlanoLeituraCnh {
  aplicar: PreenchimentoCnh;
  rastro: PreenchimentoCnh;
}

/**
 * Critérios de cada campo (independentes):
 * - pode trocar: vazio, ou ainda com o valor que a leitura anterior pôs. O digitado ou editado nunca muda;
 * - número: só com os 11 dígitos do registro; outro tamanho fica de fora;
 * - categoria: só se estiver na lista do formulário (A, B, AB, C, D ou E);
 * - validade: só se for uma data válida e não já passada. Data passada ou inválida fica para a pessoa.
 * `aplicar` leva só o que muda de fato: um valor igual ao que já está no campo não conta como preenchido.
 */
export function planejarLeitura(
  atuais: ValoresCamposCnh,
  anteriores: PreenchimentoCnh,
  lido: RespostaLeituraCnh,
  hoje: Date,
): PlanoLeituraCnh {
  const candidatos: PreenchimentoCnh = {};
  if (podeTrocar(atuais.cnhNumero, anteriores.cnhNumero)) {
    const digitos = somenteDigitos(lido.numeroCnh ?? '');
    if (digitos.length === LIMITES_CADASTRO.cnhNumero) candidatos.cnhNumero = digitos;
  }
  if (podeTrocar(atuais.cnhCategoria, anteriores.cnhCategoria) && lido.categoria !== null && ehCategoriaDaLista(lido.categoria)) {
    candidatos.cnhCategoria = lido.categoria;
  }
  if (
    podeTrocar(atuais.cnhValidade, anteriores.cnhValidade) &&
    lido.validade !== null &&
    ehDataIsoValida(lido.validade) &&
    !ehDataIsoPassada(lido.validade, hoje)
  ) {
    candidatos.cnhValidade = lido.validade;
  }
  const aplicar: PreenchimentoCnh = {};
  for (const campo of CAMPOS_CNH) {
    const valor = candidatos[campo];
    if (valor !== undefined && valor !== atuais[campo]) aplicar[campo] = valor;
  }
  return { aplicar, rastro: candidatos };
}

/**
 * Rastro depois de uma leitura: o que a leitura pôs em cada campo e que ainda está lá. Um campo que a leitura não tocou
 * continua no rastro enquanto a pessoa não mexeu nele; um campo que a pessoa editou sai do rastro.
 */
export function rastroDaLeitura(
  anterior: PreenchimentoCnh,
  rastro: PreenchimentoCnh,
  valoresDepois: ValoresCamposCnh,
): PreenchimentoCnh {
  const novo: PreenchimentoCnh = {};
  for (const campo of CAMPOS_CNH) {
    const posto = rastro[campo];
    const anteriorCampo = anterior[campo];
    if (posto !== undefined) novo[campo] = posto;
    else if (anteriorCampo !== undefined && valoresDepois[campo] === anteriorCampo) novo[campo] = anteriorCampo;
  }
  return novo;
}

/**
 * O que a faixa da tela mostra. `lida` traz só se a leitura pede conferência manual (o percentual não vai para a tela).
 */
export type EstadoLeituraCnh =
  | { tipo: 'nada' }
  | { tipo: 'lendo' }
  | { tipo: 'lida'; requerConferencia: boolean }
  | { tipo: 'semPreenchimento' }
  | { tipo: 'falhou'; mensagem: string }
  | { tipo: 'formato' };

/**
 * Estado da faixa depois de uma leitura bem-sucedida. `candidatos` é o `rastro` de `planejarLeitura`: o que a leitura pôde
 * pôr nos campos, mesmo quando o campo já tinha esse valor. Sem nenhum candidato, a faixa não diz que leu dados.
 * Com candidato, mostra a sugestão, ainda que nada novo tenha entrado.
 */
export function estadoDaLeitura(lido: RespostaLeituraCnh, candidatos: PreenchimentoCnh): EstadoLeituraCnh {
  if (Object.keys(candidatos).length === 0) return { tipo: 'semPreenchimento' };
  return { tipo: 'lida', requerConferencia: lido.requerConferenciaManual };
}

/**
 * Mensagem da falha. Limite de uso (429) mostra o texto que o servidor mandou, que já diz o que fazer. Qualquer outra falha
 * (502 do provedor, rede, servidor) mostra o texto fixo: nunca uma mensagem técnica.
 */
export function mensagemFalhaLeituraCnh(erro: unknown): string {
  if (erro instanceof ErroApi && erro.status === 429) return obterMensagemErro(erro);
  return MENSAGEM_LEITURA_CNH_FALHOU;
}
