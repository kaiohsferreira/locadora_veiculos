import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Esqueleto, EstadoErro } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_COMPRAS_MENU_VISAO,
  MENSAGEM_COMPRAS_SUBTITULO,
  MENSAGEM_COMPRAS_VISAO_ERRO,
  MENSAGEM_PLATAFORMA_MENU,
} from '@/lib/mensagens';
import { FiltroPeriodoPlataforma } from '@/features/plataforma/compartilhado/FiltroPeriodoPlataforma';
import { PARAMETRO_ATE, PARAMETRO_DE, montarBuscaListagem } from '@/features/plataforma/compartilhado/parametrosListagem';
import type { PeriodoCompras } from '@/types/plataformaCompras';
import { SecaoAgora } from './SecaoAgora';
import { SecaoNoPeriodo } from './SecaoNoPeriodo';
import { useVisaoGeralPlataforma } from './useVisaoGeralPlataforma';
import { lerPeriodoVisao } from './visaoGeralParametros';

/**
 * Visão da plataforma (administrador geral): só quantidades, de todas as locadoras. Duas seções: "Agora"
 * (não depende do período) e "No período" (datas do servidor, que aparecem nos campos; `de` e `ate` só vão para o endereço
 * quando o usuário aplica). Só consulta: nenhuma ação sobre os dados.
 */
export default function VisaoGeralPlataformaPagina() {
  useTituloDocumento(MENSAGEM_COMPRAS_MENU_VISAO);
  const [busca, definirBusca] = useSearchParams();
  const consulta = useVisaoGeralPlataforma(lerPeriodoVisao(busca));
  const dados = consulta.data;
  const refTitulo = useRef<HTMLHeadingElement>(null);

  /** O foco vai ao título ao entrar na tela (leitor de tela anuncia o nome da página). */
  useEffect(() => {
    refTitulo.current?.focus();
  }, []);

  /** Aplicar grava `de` e `ate` no endereço; sem datas, os dois saem (o servidor decide o padrão). */
  function aplicarPeriodo(periodo: PeriodoCompras) {
    definirBusca((anterior) => montarBuscaListagem(anterior, { [PARAMETRO_DE]: periodo.de, [PARAMETRO_ATE]: periodo.ate }));
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-legenda font-semibold uppercase tracking-wide text-texto-suave">
          <span className="text-texto">{MENSAGEM_PLATAFORMA_MENU}</span>
          <span aria-hidden="true">•</span>
          <span>{MENSAGEM_COMPRAS_MENU_VISAO}</span>
        </div>
        <h1 ref={refTitulo} tabIndex={-1} className="text-titulo text-navy focus:outline-none">
          {MENSAGEM_COMPRAS_MENU_VISAO}
        </h1>
        <p className="mt-1 text-corpo text-texto-suave">{MENSAGEM_COMPRAS_SUBTITULO}</p>
      </header>

      <section className="rounded-cartao bg-branco p-4 shadow-cartao">
        <FiltroPeriodoPlataforma
          aplicado={dados === undefined ? undefined : { de: dados.de, ate: dados.ate }}
          aoAplicar={aplicarPeriodo}
        />
      </section>

      {consulta.isError ? (
        <EstadoErro
          titulo={MENSAGEM_COMPRAS_VISAO_ERRO}
          mensagem={obterMensagemErro(consulta.error)}
          aoTentarNovamente={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : dados === undefined ? (
        <div aria-busy="true" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, indice) => (
            <Esqueleto key={indice} className="h-40 w-full rounded-cartao" />
          ))}
        </div>
      ) : (
        <>
          <SecaoAgora agora={dados.agora} />
          <SecaoNoPeriodo
            visao={dados.noPeriodo}
            periodo={{ de: dados.de, ate: dados.ate }}
            buscando={consulta.isFetching}
          />
        </>
      )}
    </div>
  );
}
