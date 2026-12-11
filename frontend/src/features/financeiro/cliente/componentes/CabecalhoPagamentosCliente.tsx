import { Link } from 'react-router-dom';
import {
  MENSAGEM_PAGAMENTOS_DESCRICAO,
  MENSAGEM_PAGAMENTOS_MIGALHA_ATUAL,
  MENSAGEM_PAGAMENTOS_MIGALHA_INICIO,
  MENSAGEM_PAGAMENTOS_NAVEGACAO_CAMINHO,
  MENSAGEM_PAGAMENTOS_TITULO_PAGINA,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

/**
 * Migalha de pão e título da página (protótipo): "Portal do cliente / Financeiro e pagamentos", título com largura
 * expandida e o subtítulo de apoio. A primeira migalha leva ao início.
 */
export function CabecalhoPagamentosCliente() {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={MENSAGEM_PAGAMENTOS_NAVEGACAO_CAMINHO}>
        <ol className="flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario">
          <li>
            <Link to={CAMINHOS.inicio} className="font-medium text-preto underline underline-offset-4 hover:text-texto-secundario">
              {MENSAGEM_PAGAMENTOS_MIGALHA_INICIO}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-semibold text-preto">
            {MENSAGEM_PAGAMENTOS_MIGALHA_ATUAL}
          </li>
        </ol>
      </nav>
      <div className="flex flex-col gap-1.5">
        <h1 className="largura-125 text-titulo-pagina text-preto">{MENSAGEM_PAGAMENTOS_TITULO_PAGINA}</h1>
        <p className="text-corpo text-texto-secundario">{MENSAGEM_PAGAMENTOS_DESCRICAO}</p>
      </div>
    </div>
  );
}
