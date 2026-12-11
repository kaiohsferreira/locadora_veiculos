import { useEffect, useId, useRef, useState } from 'react';
import { Botao, Etiqueta, Nota, useAviso } from '@/components/ui';
import { formatarMoeda, VALOR_AUSENTE } from '@/lib/formatters';
import { escFechaPainelLateral, focarPainelLateral } from '@/lib/painelLateral';
import {
  MENSAGEM_PLATAFORMA_BOTAO_NOVA,
  MENSAGEM_PLATAFORMA_COLUNA_DIARIA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_FECHAR,
  MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR,
  MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA,
  MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO,
  MENSAGEM_PLATAFORMA_SUCESSO_SALVA,
  mensagemPlataformaNotaUsoCategoria,
} from '@/lib/mensagens';
import type { CategoriaPlataforma } from '@/types/plataforma';
import { useCriarCategoria, useEditarCategoria } from '../hooks/useCategoriasPlataforma';
import { interpretarErroCategoria, type ErrosCamposCategoria } from '../erros/mapeamentoErroCategoria';
import { montarRequisicaoCategoria, valoresIniciaisCategoria } from '../formulario/conversaoCategoria';
import type { FormularioCategoria as ValoresFormulario } from '../formulario/esquemaCategoria';
import { BlocoFotoCategoria } from './BlocoFotoCategoria';
import { FormularioCategoria } from './FormularioCategoria';

/**
 * O que o painel faz: criar uma categoria nova, editar a da linha informada, ou só mostrar a de uma categoria desativada
 * (leitura: nome, descrição e diária base, sem formulário).
 */
export type ModoPainelCategoria =
  | { tipo: 'nova' }
  | { tipo: 'edicao'; categoria: CategoriaPlataforma }
  | { tipo: 'leitura'; categoria: CategoriaPlataforma };

/**
 * Nota de uso da categoria. Só aparece quando o servidor manda `totalLocadoras` (campo novo, opcional): sem ele, nada é
 * desenhado, nem a frase pela metade. A categoria nova não chega aqui com dado, então a nota não aparece nela.
 */
function notaUsoCategoria(categoria: CategoriaPlataforma) {
  if (typeof categoria.totalLocadoras !== 'number') return undefined;
  return <Nota>{mensagemPlataformaNotaUsoCategoria(categoria.totalVeiculosAtivos, categoria.totalLocadoras)}</Nota>;
}

export interface PainelCategoriaProps {
  modo: ModoPainelCategoria;
  /** Fecha o painel (Cancelar, Fechar ou depois de salvar). A página devolve o foco. */
  aoFechar: () => void;
  /** A imagem da foto não abriu: a tela refaz a consulta da lista (uma vez por visita). Só a edição usa. */
  aoFalharFoto: () => void;
}

/**
 * Painel lateral de nova categoria, de editar e de ver uma categoria desativada (protótipo PlCategorias.html). Fica ao lado
 * da lista enquanto está aberto. Ao abrir, o foco vai ao título do painel e ele é levado para a vista; Esc fecha (fora de
 * uma confirmação). Erro de nome repetido vai para o campo Nome e o painel continua aberto; os demais erros vão para o aviso
 * no topo do formulário. Na edição, abaixo dos campos, o bloco da foto; na categoria nova, a frase de que a foto vem depois.
 */
export function PainelCategoria({ modo, aoFechar, aoFalharFoto }: PainelCategoriaProps) {
  const aviso = useAviso();
  const criar = useCriarCategoria();
  const editar = useEditarCategoria();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [errosCampos, setErrosCampos] = useState<ErrosCamposCategoria>({});
  /** Ref síncrona: impede um segundo envio antes do próximo render (duplo clique ou Enter repetido). */
  const emEnvio = useRef(false);
  const refPainel = useRef<HTMLElement>(null);
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const idTitulo = useId();

  const enviando = criar.isPending || editar.isPending;
  const edicao = modo.tipo === 'edicao';

  /** Ao abrir, o foco vai ao título do painel e o painel é levado para a vista (ver `focarPainelLateral`). Só na montagem. */
  useEffect(() => {
    focarPainelLateral(refTitulo.current, refPainel.current);
  }, []);

  function fechar() {
    if (!enviando) aoFechar();
  }

  // Esc fecha o painel quando o foco está nele e nenhuma confirmação (diálogo) está aberta; ver `escFechaPainelLateral`.
  useEffect(() => {
    function aoTeclarNoDocumento(evento: KeyboardEvent) {
      if (escFechaPainelLateral(evento, refPainel.current)) fechar();
    }
    document.addEventListener('keydown', aoTeclarNoDocumento);
    return () => document.removeEventListener('keydown', aoTeclarNoDocumento);
  });

  async function enviar(valores: ValoresFormulario) {
    if (emEnvio.current || modo.tipo === 'leitura') return;
    emEnvio.current = true;
    setErroGeral(null);
    setErrosCampos({});
    const requisicao = montarRequisicaoCategoria(valores);
    try {
      if (modo.tipo === 'nova') {
        await criar.mutateAsync(requisicao);
      } else {
        await editar.mutateAsync({ idCategoria: modo.categoria.idCategoria, requisicao });
      }
      aviso.sucesso(MENSAGEM_PLATAFORMA_SUCESSO_SALVA);
      aoFechar();
    } catch (erro) {
      const resultado = interpretarErroCategoria(erro);
      setErrosCampos(resultado.campos);
      setErroGeral(resultado.aviso);
    } finally {
      emEnvio.current = false;
    }
  }

  if (modo.tipo === 'leitura') {
    const { categoria } = modo;
    return (
      <aside
        ref={refPainel}
        aria-labelledby={idTitulo}
        className="flex min-w-0 flex-col overflow-hidden rounded-painel border border-linha bg-branco"
      >
        <div className="flex flex-col gap-4 px-6 pt-6 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 ref={refTitulo} id={idTitulo} tabIndex={-1} className="min-w-0 break-words text-titulo-secao text-preto focus:outline-none">
              {categoria.nome}
            </h2>
            <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA} tom="neutro" />
          </div>
          <dl className="flex flex-col">
            <div className="flex min-w-0 justify-between gap-4 border-t border-linha py-2.5">
              <dt className="shrink-0 text-corpo-denso text-texto-secundario">{MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO}</dt>
              <dd className="min-w-0 break-words text-right text-corpo-denso font-semibold text-preto">
                {categoria.descricao ?? VALOR_AUSENTE}
              </dd>
            </div>
            <div className="flex min-w-0 justify-between gap-4 border-t border-linha py-2.5">
              <dt className="shrink-0 text-corpo-denso text-texto-secundario">{MENSAGEM_PLATAFORMA_COLUNA_DIARIA}</dt>
              <dd className="tabular-nums text-right text-corpo-denso font-semibold text-preto">
                {formatarMoeda(categoria.valorDiariaBase)}
              </dd>
            </div>
          </dl>
          {notaUsoCategoria(categoria)}
        </div>
        <footer className="flex justify-end border-t border-linha bg-cinza-claro px-6 py-4">
          <Botao variante="contorno" onClick={fechar}>
            {MENSAGEM_PLATAFORMA_FECHAR}
          </Botao>
        </footer>
      </aside>
    );
  }

  return (
    <aside
      ref={refPainel}
      aria-labelledby={idTitulo}
      className="flex min-w-0 flex-col overflow-hidden rounded-painel border border-linha bg-branco"
    >
      <h2 ref={refTitulo} id={idTitulo} tabIndex={-1} className="px-6 pt-6 text-titulo-secao text-preto focus:outline-none">
        {edicao ? MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR : MENSAGEM_PLATAFORMA_BOTAO_NOVA}
      </h2>
      <FormularioCategoria
        valoresIniciais={valoresIniciaisCategoria(modo.tipo === 'edicao' ? modo.categoria : undefined)}
        enviando={enviando}
        erroGeral={erroGeral}
        errosCampos={errosCampos}
        aoEnviar={enviar}
        aoCancelar={fechar}
        nota={modo.tipo === 'edicao' ? notaUsoCategoria(modo.categoria) : undefined}
        blocoFoto={
          modo.tipo === 'edicao' ? (
            <BlocoFotoCategoria categoria={modo.categoria} aoFalharImagem={aoFalharFoto} />
          ) : (
            <p className="border-t border-linha px-6 py-4 text-corpo-denso text-texto-secundario">
              {MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA}
            </p>
          )
        }
      />
    </aside>
  );
}
