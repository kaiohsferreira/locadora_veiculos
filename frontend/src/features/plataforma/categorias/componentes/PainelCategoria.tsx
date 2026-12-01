import { useRef, useState, type MutableRefObject } from 'react';
import { Gaveta, useAviso } from '@/components/ui';
import {
  MENSAGEM_PLATAFORMA_BOTAO_NOVA,
  MENSAGEM_PLATAFORMA_FECHAR,
  MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR,
  MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA,
  MENSAGEM_PLATAFORMA_SUCESSO_SALVA,
} from '@/lib/mensagens';
import type { CategoriaPlataforma } from '@/types/plataforma';
import { useCriarCategoria, useEditarCategoria } from '../hooks/useCategoriasPlataforma';
import { interpretarErroCategoria, type ErrosCamposCategoria } from '../erros/mapeamentoErroCategoria';
import { montarRequisicaoCategoria, valoresIniciaisCategoria } from '../formulario/conversaoCategoria';
import type { FormularioCategoria as ValoresFormulario } from '../formulario/esquemaCategoria';
import { BlocoFotoCategoria } from './BlocoFotoCategoria';
import { FormularioCategoria } from './FormularioCategoria';

/** O que a gaveta faz: criar uma categoria nova, ou editar a da linha informada. */
export type ModoPainelCategoria = { tipo: 'nova' } | { tipo: 'edicao'; categoria: CategoriaPlataforma };

export interface PainelCategoriaProps {
  modo: ModoPainelCategoria;
  /** Botão que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
  /** A imagem da foto não abriu: a tela refaz a consulta da lista (uma vez por visita). Só a edição usa. */
  aoFalharFoto: () => void;
}

/**
 * Gaveta de nova categoria e de editar, com o envio. Fica montada só enquanto está aberta. Erro de nome repetido vai
 * para o campo Nome e a gaveta continua aberta; os demais erros vão para o aviso no topo do formulário. Na edição, abaixo
 * dos campos, o bloco da foto; na categoria nova, só a frase de que a foto vem depois de salvar.
 */
export function PainelCategoria({ modo, refGatilho, aoFechar, aoFalharFoto }: PainelCategoriaProps) {
  const aviso = useAviso();
  const criar = useCriarCategoria();
  const editar = useEditarCategoria();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [errosCampos, setErrosCampos] = useState<ErrosCamposCategoria>({});
  /** Ref síncrona: impede um segundo envio antes do próximo render (duplo clique ou Enter repetido). */
  const emEnvio = useRef(false);

  const enviando = criar.isPending || editar.isPending;
  const edicao = modo.tipo === 'edicao';

  function fechar() {
    if (!enviando) aoFechar();
  }

  async function enviar(valores: ValoresFormulario) {
    if (emEnvio.current) return;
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

  return (
    <Gaveta
      titulo={edicao ? MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR : MENSAGEM_PLATAFORMA_BOTAO_NOVA}
      icone={edicao ? 'edit' : 'add'}
      bloqueada={enviando}
      aoFechar={fechar}
      refGatilho={refGatilho}
      rotuloFechar={MENSAGEM_PLATAFORMA_FECHAR}
    >
      <FormularioCategoria
        valoresIniciais={valoresIniciaisCategoria(modo.tipo === 'edicao' ? modo.categoria : undefined)}
        enviando={enviando}
        erroGeral={erroGeral}
        errosCampos={errosCampos}
        aoEnviar={enviar}
        aoCancelar={fechar}
        blocoFoto={
          modo.tipo === 'edicao' ? (
            <BlocoFotoCategoria categoria={modo.categoria} aoFalharImagem={aoFalharFoto} />
          ) : (
            <p className="border-t border-borda px-6 py-4 text-legenda text-texto-suave">{MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA}</p>
          )
        }
      />
    </Gaveta>
  );
}
