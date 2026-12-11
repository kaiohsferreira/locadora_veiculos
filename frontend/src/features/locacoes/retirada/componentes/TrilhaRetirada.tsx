import { Link } from 'react-router-dom';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { CAMINHOS } from '@/routes/caminhos';

/** Trilha da retirada: "Locações / Despacho / Retirada do veículo" (separador "/", protótipo BoRetirada). Só "Locações" é link. */
export function TrilhaRetirada() {
  return (
    <nav aria-label={M.trilhaRotulo} className="flex flex-wrap items-center gap-1 text-corpo-denso text-texto-apoio-escuro">
      <Link to={CAMINHOS.locacoes} className="inline-flex min-h-11 items-center transition-colors hover:text-preto motion-reduce:transition-none">{M.trilhaLocacoes}</Link>
      <span aria-hidden="true" className="text-texto-secundario">/</span>
      <span>{M.trilhaDespacho}</span>
      <span aria-hidden="true" className="text-texto-secundario">/</span>
      <span aria-current="page" className="font-semibold text-preto">{M.titulo}</span>
    </nav>
  );
}
