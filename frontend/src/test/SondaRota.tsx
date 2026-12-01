import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Lê o caminho da navegação e avisa a cada mudança. Não desenha nada; usado pelo `renderizarComoFuncionario`. */
export function SondaRota({ aoMudar }: { aoMudar: (caminho: string) => void }) {
  const localizacao = useLocation();
  useEffect(() => {
    aoMudar(localizacao.pathname);
  }, [localizacao.pathname, aoMudar]);
  return null;
}
