import { MENSAGEM_ERRO_CARREGAMENTO } from '@/lib/mensagens';
import { Botao } from './Botao';
import { Icone } from './Icone';

export interface EstadoErroProps {
  /** Padrão: "Não foi possível carregar as informações." */
  titulo?: string;
  /** Mensagem amigável do erro (use `obterMensagemErro(erro)` de `@/lib/erros`). */
  mensagem?: string;
  /** Quando informado, mostra o botão "Tentar novamente" (ex.: `refetch` da query). */
  aoTentarNovamente?: () => void;
  /** Indica que a nova tentativa está em andamento. */
  tentando?: boolean;
  /** Texto do botão de tentar de novo. Padrão: "Tentar novamente". */
  rotuloTentarNovamente?: string;
}

/**
 * Estado de erro ao carregar dados, com opção de tentar de novo. Para que serve: mostrar a falha em texto (com ícone, nunca
 * só cor) e oferecer nova tentativa. Não tem classe equivalente no protótipo. Exemplo:
 * `<EstadoErro mensagem={obterMensagemErro(erro)} aoTentarNovamente={refetch} />`.
 */
export function EstadoErro({
  titulo = MENSAGEM_ERRO_CARREGAMENTO,
  mensagem,
  aoTentarNovamente,
  tentando = false,
  rotuloTentarNovamente = 'Tentar novamente',
}: EstadoErroProps) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-erro-fundo text-erro-texto">
        <Icone nome="error" tamanho={24} />
      </span>
      <p className="text-corpo font-semibold text-preto">{titulo}</p>
      {mensagem && <p className="max-w-md text-corpo-denso text-texto-secundario">{mensagem}</p>}
      {aoTentarNovamente && (
        <Botao variante="secundario" icone="refresh" className="mt-4" carregando={tentando} onClick={aoTentarNovamente}>
          {rotuloTentarNovamente}
        </Botao>
      )}
    </div>
  );
}
