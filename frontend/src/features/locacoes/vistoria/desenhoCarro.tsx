import type { AnguloAvaria } from '@/types/avarias';

/**
 * Desenhos das quatro vistas do protótipo BoVistoria.html (`.dg svg`): mesmo viewBox 0 0 200 120, mesmos caminhos, traço
 * de 2.5 e sem preenchimento. A cor do traço é o token `texto-secundario` (o #5A606B do protótipo). A lateral direita é a
 * esquerda espelhada (scaleX(-1)), como no protótipo. Decorativos: quem fala com o leitor de tela é o quadrante.
 * Os marcadores usam percentuais do quadrante, e o quadrante tem a proporção deste viewBox; por isso avarias gravadas
 * caem no mesmo ponto relativo.
 */

const CLASSES_SVG = 'block h-auto w-full text-texto-secundario';

function FrenteSvg() {
  return (
    <svg className={CLASSES_SVG} viewBox="0 0 200 120" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round">
      <path d="M52 52 64 22h72l12 30" />
      <rect x="36" y="52" width="128" height="40" rx="8" />
      <rect x="74" y="62" width="52" height="16" rx="3" />
      <circle cx="54" cy="68" r="7" />
      <circle cx="146" cy="68" r="7" />
      <rect x="42" y="92" width="22" height="16" rx="4" />
      <rect x="136" y="92" width="22" height="16" rx="4" />
    </svg>
  );
}

function TraseiraSvg() {
  return (
    <svg className={CLASSES_SVG} viewBox="0 0 200 120" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round">
      <path d="M54 52 66 24h68l12 28" />
      <rect x="36" y="52" width="128" height="40" rx="8" />
      <rect x="82" y="66" width="36" height="12" rx="2" />
      <rect x="42" y="60" width="20" height="9" rx="3" />
      <rect x="138" y="60" width="20" height="9" rx="3" />
      <rect x="42" y="92" width="22" height="16" rx="4" />
      <rect x="136" y="92" width="22" height="16" rx="4" />
    </svg>
  );
}

/** Perfil do veículo; a lateral direita usa o mesmo desenho com scaleX(-1), como no protótipo. */
function LateralSvg({ espelhado }: { espelhado: boolean }) {
  return (
    <svg
      className={`${CLASSES_SVG}${espelhado ? ' [transform:scaleX(-1)]' : ''}`}
      viewBox="0 0 200 120"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinejoin="round"
    >
      <path d="M14 86V62q0-8 10-9l28-5 16-20q3-3 9-3h78q9 0 11 8l8 20q8 2 8 10v23h-22M40 86h-26M136 86H78" />
      <path d="M76 32 62 50h36V32zM104 32v18h36V32zM146 32v18h22l-6-18z" />
      <circle cx="58" cy="86" r="16" />
      <circle cx="154" cy="86" r="16" />
    </svg>
  );
}

/** Desenho do lado indicado: frente, traseira, lateral esquerda ou lateral direita (espelhada). */
export function DesenhoAngulo({ angulo }: { angulo: AnguloAvaria }) {
  switch (angulo) {
    case 'FRENTE':
      return <FrenteSvg />;
    case 'TRASEIRA':
      return <TraseiraSvg />;
    case 'LATERAL_ESQUERDA':
      return <LateralSvg espelhado={false} />;
    case 'LATERAL_DIREITA':
      return <LateralSvg espelhado />;
  }
}
