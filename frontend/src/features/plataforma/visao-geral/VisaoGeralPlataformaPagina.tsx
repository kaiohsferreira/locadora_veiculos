import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConteudoBackOffice } from '@/components/backoffice';
import { Esqueleto, EstadoErro } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_COMPRAS_MENU_VISAO,
  MENSAGEM_COMPRAS_SUBTITULO,
  MENSAGEM_COMPRAS_VISAO_ERRO,
  MENSAGEM_COMPRAS_VISAO_NO_PERIODO,
} from '@/lib/mensagens';
import { FiltroPeriodoPlataforma } from '@/features/plataforma/compartilhado/FiltroPeriodoPlataforma';
import { PARAMETRO_ATE, PARAMETRO_DE, montarBuscaListagem } from '@/features/plataforma/compartilhado/parametrosListagem';
import type { PeriodoCompras } from '@/types/plataformaCompras';
import { SecaoAgora } from './SecaoAgora';
import { SecaoNoPeriodo } from './SecaoNoPeriodo';
import { useVisaoGeralPlataforma } from './useVisaoGeralPlataforma';
import { lerPeriodoVisao } from './visaoGeralParametros';

/**
 * Visão da plataforma (administrador geral): só quantidades, de todas as locadoras. À esquerda, "Agora" (não depende do
 * período); no cartão preto, "No período" (datas do servidor, que aparecem nos campos; `de` e `ate` só vão para o endereço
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
    <ConteudoBackOffice>
      <header className="flex flex-col gap-1">
        <h1 ref={refTitulo} tabIndex={-1} className="text-titulo-pagina largura-125 text-preto focus:outline-none">
          {MENSAGEM_COMPRAS_MENU_VISAO}
        </h1>
        <p className="text-corpo text-texto-secundario">{MENSAGEM_COMPRAS_SUBTITULO}</p>
      </header>

      <div className="grid gap-9 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">
          {consulta.isError ? (
            <EstadoErro
              titulo={MENSAGEM_COMPRAS_VISAO_ERRO}
              mensagem={obterMensagemErro(consulta.error)}
              aoTentarNovamente={() => void consulta.refetch()}
              tentando={consulta.isFetching}
            />
          ) : dados === undefined ? (
            <div aria-busy="true" className="flex flex-col gap-4">
              {Array.from({ length: 4 }, (_, indice) => (
                <Esqueleto key={indice} className="h-20 w-full rounded-painel" />
              ))}
            </div>
          ) : (
            <SecaoAgora agora={dados.agora} />
          )}
        </div>

        <section
          aria-labelledby="visao-no-periodo"
          aria-busy={consulta.isFetching || undefined}
          className="flex min-w-0 flex-col gap-5 rounded-painel bg-preto p-7 text-sobre-preto"
        >
          <h2 id="visao-no-periodo" className="text-titulo-secao text-sobre-preto">
            {MENSAGEM_COMPRAS_VISAO_NO_PERIODO}
          </h2>
          <FiltroPeriodoPlataforma
            aplicado={dados === undefined ? undefined : { de: dados.de, ate: dados.ate }}
            aoAplicar={aplicarPeriodo}
            sobrePreto
          />
          {dados === undefined ? (
            consulta.isError ? null : (
              <div aria-busy="true" className="grid grid-cols-2 gap-x-7">
                {Array.from({ length: 4 }, (_, indice) => (
                  <Esqueleto key={indice} className="h-24 w-full rounded-painel" />
                ))}
              </div>
            )
          ) : (
            <SecaoNoPeriodo visao={dados.noPeriodo} periodo={{ de: dados.de, ate: dados.ate }} />
          )}
        </section>
      </div>
    </ConteudoBackOffice>
  );
}
