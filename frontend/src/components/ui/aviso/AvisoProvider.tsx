import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icone } from '../Icone';
import {
  AvisoContexto,
  AvisoElevacaoContexto,
  type AvisoContextoValor,
  type AvisoElevacaoContextoValor,
  type ItemAviso,
  type TipoAviso,
} from './AvisoContexto';
import { classeSecaoAvisos } from './classeSecaoAvisos';

/** Tempo na tela de cada tipo de aviso. Erros ficam mais tempo para dar tempo de ler. */
const DURACAO_MS: Readonly<Record<TipoAviso, number>> = {
  sucesso: 5_000,
  erro: 8_000,
};

/** Máximo de avisos simultâneos; os mais antigos saem primeiro. */
const LIMITE_AVISOS = 4;

const APARENCIA: Readonly<Record<TipoAviso, { titulo: string; icone: string; classes: string }>> = {
  sucesso: {
    titulo: 'Sucesso',
    icone: 'check_circle',
    classes: 'border-situacao-disponivel-bolinha text-situacao-disponivel-texto',
  },
  erro: {
    titulo: 'Erro',
    icone: 'error',
    classes: 'border-erro text-erro-texto',
  },
};

export interface AvisoProviderProps {
  children: ReactNode;
}

/**
 * Provedor das notificações (avisos de sucesso e de erro, no canto, sem sombra: borda de 1 px e faixa lateral na cor da
 * situação, sempre com título em texto). Para que serve: confirmar uma ação ou avisar uma falha sem bloquear a tela.
 * Não tem classe no protótipo. Uso: `const aviso = useAviso(); aviso.sucesso('Veículo salvo.')`.
 * Envolve a aplicação no `main.tsx`. Uma tela pode pedir que os avisos subam acima da sua
 * barra de ações fixa (`useAvisosAcimaDaBarra`); sem pedido, a área fica no canto de sempre.
 */
export function AvisoProvider({ children }: AvisoProviderProps) {
  const [avisos, setAvisos] = useState<ItemAviso[]>([]);
  const [pedidosAcimaDaBarra, setPedidosAcimaDaBarra] = useState(0);
  const proximoId = useRef(1);
  const temporizadores = useRef(new Map<number, number>());

  const registrarAcimaDaBarra = useCallback(() => {
    setPedidosAcimaDaBarra((atuais) => atuais + 1);
    return () => setPedidosAcimaDaBarra((atuais) => Math.max(0, atuais - 1));
  }, []);

  const remover = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
    const temporizador = temporizadores.current.get(id);
    if (temporizador !== undefined) {
      window.clearTimeout(temporizador);
      temporizadores.current.delete(id);
    }
  }, []);

  const adicionar = useCallback(
    (tipo: TipoAviso, mensagem: string) => {
      const id = proximoId.current;
      proximoId.current += 1;
      setAvisos((atuais) => [...atuais, { id, tipo, mensagem }].slice(-LIMITE_AVISOS));
      temporizadores.current.set(
        id,
        window.setTimeout(() => remover(id), DURACAO_MS[tipo]),
      );
    },
    [remover],
  );

  useEffect(() => {
    const pendentes = temporizadores.current;
    return () => {
      pendentes.forEach((temporizador) => window.clearTimeout(temporizador));
      pendentes.clear();
    };
  }, []);

  const valor = useMemo<AvisoContextoValor>(
    () => ({
      sucesso: (mensagem) => adicionar('sucesso', mensagem),
      erro: (mensagem) => adicionar('erro', mensagem),
    }),
    [adicionar],
  );

  const valorElevacao = useMemo<AvisoElevacaoContextoValor>(
    () => ({ registrar: registrarAcimaDaBarra }),
    [registrarAcimaDaBarra],
  );

  return (
    <AvisoContexto.Provider value={valor}>
      <AvisoElevacaoContexto.Provider value={valorElevacao}>
        {children}
        <section aria-label="Notificações" className={classeSecaoAvisos(pedidosAcimaDaBarra > 0)}>
          {avisos.map((aviso) => {
            const aparencia = APARENCIA[aviso.tipo];
            return (
              <div
                key={aviso.id}
                role={aviso.tipo === 'erro' ? 'alert' : 'status'}
                className={`pointer-events-auto flex items-start gap-3 rounded-painel border border-l-4 bg-branco p-4 ${aparencia.classes}`}
              >
                <Icone nome={aparencia.icone} preenchido />
                <div className="min-w-0 flex-1">
                  <p className="text-corpo-denso font-semibold">{aparencia.titulo}</p>
                  <p className="break-words text-corpo-denso text-preto">{aviso.mensagem}</p>
                </div>
                <button
                  type="button"
                  onClick={() => remover(aviso.id)}
                  aria-label="Fechar notificação"
                  className="-m-2 inline-flex h-11 w-11 items-center justify-center rounded-controle text-texto-secundario transition-colors motion-reduce:transition-none hover:bg-cinza-medio hover:text-preto"
                >
                  <Icone nome="close" tamanho={18} />
                </button>
              </div>
            );
          })}
        </section>
      </AvisoElevacaoContexto.Provider>
    </AvisoContexto.Provider>
  );
}
