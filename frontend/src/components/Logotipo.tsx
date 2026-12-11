export interface LogotipoProps {
  /** "claro" para fundo branco (texto preto), "escuro" para fundo preto (texto branco). Padrão: claro. */
  tema?: 'claro' | 'escuro';
  /**
   * Tamanho do nome: `portal` (19 px, cabeçalho do portal do cliente) ou `backoffice` (17 px, cabeçalho do back office).
   * Padrão: portal.
   */
  tamanho?: 'portal' | 'backoffice';
  /** Linha menor abaixo do nome (ex.: "Back office"). */
  subtitulo?: string;
}

/**
 * Marca da AutoVia (redesign): duas barras inclinadas na cor de acento, em SVG (26 × 18, o mesmo desenho do protótipo), e
 * "AUTOVIA" na largura 125%, peso 700 e espaçamento de 0,06 em. Para que serve: identificar o sistema no cabeçalho e no
 * rodapé. Não tem classe no protótipo (é o `.logo` do desenho). Use `tema="escuro"` sobre preto e `tamanho="backoffice"` no
 * back office. Exemplo: `<Logotipo tema="escuro" tamanho="backoffice" subtitulo="Back office" />`.
 */
export function Logotipo({ tema = 'claro', tamanho = 'portal', subtitulo }: LogotipoProps) {
  const escuro = tema === 'escuro';
  const tamanhoNome = tamanho === 'backoffice' ? 'text-marca-backoffice' : 'text-marca-portal';

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true" focusable="false" className="shrink-0 text-acento" fill="currentColor">
        <path d="M7 0h6L6 18H0zM18 0h6l-7 18h-6z" />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className={`${tamanhoNome} largura-125 ${escuro ? 'text-branco' : 'text-preto'}`}>AUTOVIA</span>
        {subtitulo && (
          <span className={`text-corpo-denso font-medium ${escuro ? 'text-sobre-preto-secundario' : 'text-texto-secundario'}`}>
            {subtitulo}
          </span>
        )}
      </span>
    </span>
  );
}
