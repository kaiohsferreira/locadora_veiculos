import type { ReactNode } from 'react';
import { MENSAGEM_LISTA_VAZIA } from '@/lib/mensagens';
import { Icone } from './Icone';

export interface EstadoVazioProps {
  /** Padrão: "Nenhum registro encontrado." */
  titulo?: string;
  /** Explicação ou sugestão (ex.: "Ajuste os filtros e tente de novo."). */
  descricao?: string;
  /** Ícone Material Symbols. Padrão: "inbox". */
  icone?: string;
  /** Ação opcional, como um Botao ou BotaoLink. */
  acao?: ReactNode;
}

/**
 * Estado vazio de listagens e painéis. Para que serve: dizer, em texto, que não há nada para mostrar (e o que fazer).
 * Não tem classe equivalente no protótipo: é o estado que o desenho não mostra. Exemplo:
 * `<EstadoVazio descricao="Ajuste os filtros e tente de novo." />`.
 */
export function EstadoVazio({ titulo = MENSAGEM_LISTA_VAZIA, descricao, icone = 'inbox', acao }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-cinza-medio text-preto">
        <Icone nome={icone} tamanho={24} />
      </span>
      <p className="text-corpo font-semibold text-preto">{titulo}</p>
      {descricao && <p className="max-w-md text-corpo-denso text-texto-secundario">{descricao}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
