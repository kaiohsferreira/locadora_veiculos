import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Botao, Icone, Modal, useAviso } from '@/components/ui';
import { analisarArquivosFoto } from '@/lib/arquivosFotoVeiculo';
import { lerCabecalhoDoArquivo } from '@/lib/cabecalhoFoto';
import { mensagemErroEnvioFoto, TIPOS_DE_FOTO_ACEITOS, urlImagemExibida } from '@/lib/fotosVeiculo';
import { MENSAGEM_AVARIA_FOTO_COM_ERRO } from '@/lib/mensagens';
import {
  MENSAGEM_FOTOS_CONFIRMAR_CANCELAR,
  MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_DESCRICAO,
  MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO,
  MENSAGEM_FOTOS_CONFIRMAR_REMOVER,
  MENSAGEM_FOTOS_ERRO_REMOVER,
} from '@/lib/mensagensFotosVeiculo';
import {
  MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA,
  MENSAGEM_PLATAFORMA_FOTO_ENVIAR,
  MENSAGEM_PLATAFORMA_FOTO_FORMATO,
  MENSAGEM_PLATAFORMA_FOTO_REMOVER,
  MENSAGEM_PLATAFORMA_FOTO_REMOVIDA,
  MENSAGEM_PLATAFORMA_FOTO_SEM,
  MENSAGEM_PLATAFORMA_FOTO_TITULO,
  MENSAGEM_PLATAFORMA_FOTO_TROCAR,
} from '@/lib/mensagensPlataforma';
import {
  criarAmbienteReducaoDoNavegador,
  detectarSuporteReducao,
  memorizarSuporteReducao,
  prepararFotoParaEnvio,
} from '@/lib/reducaoFotoVeiculo';
import { ErroApi } from '@/types/api';
import type { CategoriaPlataforma } from '@/types/plataforma';
import { useEnviarFotoCategoria, useRemoverFotoCategoria } from '../hooks/useFotoCategoria';

/** Suporte do navegador à redução, detectado uma vez por carga da página (mesmo cuidado da foto do veículo). */
const obterSuporteReducao = memorizarSuporteReducao(() => detectarSuporteReducao(criarAmbienteReducaoDoNavegador()));

/** Aparência de ocupado: o Botao não estiliza aria-disabled, então o cursor e a opacidade vêm daqui (como na tabela). */
const CLASSE_OCUPADO = 'cursor-not-allowed opacity-60';

export interface BlocoFotoCategoriaProps {
  /** Categoria ativa da gaveta de editar, com a foto atual (vem da lista, já atualizada). */
  categoria: CategoriaPlataforma;
  /** Chamado quando a imagem não abre. A tela refaz a consulta da lista uma vez por visita. */
  aoFalharImagem: () => void;
}

/** Miniatura da foto atual, com a imagem por link assinado. Falha: refaz a consulta uma vez; falha de novo, mostra o erro. */
function MiniaturaFotoCategoria({
  url,
  urlComFalha,
  aoFalharMiniatura,
}: {
  url: string | null;
  /** Última URL que não abriu (guardada no bloco, para a frase de baixo saber se a miniatura já mostra o erro). */
  urlComFalha: string | null;
  aoFalharMiniatura: (urlQueFalhou: string) => void;
}) {
  const exibida = urlImagemExibida(url, urlComFalha);
  // A URL atual já falhou e a lista não trouxe outra: é o estado de erro da miniatura.
  const falhou = url !== null && url === urlComFalha;

  return (
    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-controle bg-cinza-medio">
      {exibida !== null && (
        <img
          src={exibida}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => aoFalharMiniatura(exibida)}
          className="h-full w-full object-cover"
        />
      )}
      {exibida === null && falhou && (
        <div role="alert" className="flex flex-col items-center gap-2 p-4 text-center text-erro-texto">
          <Icone nome="image_not_supported" tamanho={32} />
          <p className="text-corpo-denso font-medium">{MENSAGEM_AVARIA_FOTO_COM_ERRO}</p>
        </div>
      )}
      {exibida === null && !falhou && <Icone nome="directions_car" tamanho={64} className="text-linha-cinza" />}
    </div>
  );
}

/**
 * Bloco "Foto da categoria" da gaveta de editar. Envia e troca a foto na hora (rota própria, sem o Salvar da gaveta) e
 * remove depois de confirmar. Há referência quando existe foto OU erro de foto: nesse caso o bloco oferece Trocar e
 * Remover, mostra o erro e não fala em "sem foto". Os botões usam aria-disabled enquanto a ação roda: o disabled
 * nativo tiraria o foco do botão no Chromium.
 */
export function BlocoFotoCategoria({ categoria, aoFalharImagem }: BlocoFotoCategoriaProps) {
  const aviso = useAviso();
  const enviar = useEnviarFotoCategoria();
  const remover = useRemoverFotoCategoria();
  const idTitulo = useId();
  const refEntrada = useRef<HTMLInputElement>(null);
  const refBotaoEnviar = useRef<HTMLButtonElement>(null);
  /** Ref síncrona: impede um segundo envio ou remoção antes do próximo render (duplo clique). */
  const emAndamento = useRef(false);
  /** Depois de remover, o botão Remover some: o foco vai para o botão de enviar, que continua na tela. */
  const focarEnviarAposRemover = useRef(false);
  const [ocupado, definirOcupado] = useState(false);
  const [confirmando, definirConfirmando] = useState(false);
  const [erroAcao, definirErroAcao] = useState<string | null>(null);
  const [urlComFalha, definirUrlComFalha] = useState<string | null>(null);
  const foto = categoria.fotoCategoria ?? null;
  const erroFoto = categoria.erroFotoCategoria ?? null;
  /** A miniatura já mostra o erro (a imagem não abriu de novo): a frase de baixo não repete a mesma orientação. */
  const miniaturaFalhou = foto !== null && foto.url === urlComFalha;
  /** Há algo gravado para esta categoria: foto ou a referência com erro. Só então existe o que trocar ou remover. */
  const temReferencia = foto !== null || (erroFoto !== null && erroFoto !== '');

  useEffect(() => {
    if (!focarEnviarAposRemover.current || temReferencia) return;
    focarEnviarAposRemover.current = false;
    refBotaoEnviar.current?.focus();
  }, [temReferencia]);

  function abrirSeletor() {
    if (!emAndamento.current) refEntrada.current?.click();
  }

  function abrirConfirmacao() {
    if (!emAndamento.current) definirConfirmando(true);
  }

  /** Confere tipo, tamanho e dimensão no navegador (sem chamada), reduz e envia. Qualquer resposta do servidor é mostrada embaixo da miniatura. */
  async function receberArquivo(arquivo: File) {
    if (emAndamento.current) return;
    emAndamento.current = true;
    definirOcupado(true);
    definirErroAcao(null);
    try {
      const analise = await analisarArquivosFoto([arquivo], {
        criarPrevia: () => '',
        lerCabecalho: (parte) => lerCabecalhoDoArquivo(parte),
      });
      const recusa = analise.recusas[0];
      if (recusa !== undefined) {
        definirErroAcao(recusa.mensagem);
        return;
      }
      const valido = analise.validos[0];
      if (valido === undefined) return;
      const suporte = await obterSuporteReducao();
      const preparada = await prepararFotoParaEnvio(valido.arquivo, valido.cabecalho, suporte, criarAmbienteReducaoDoNavegador());
      await enviar.mutateAsync({ idCategoria: categoria.idCategoria, arquivo: preparada.arquivo });
      aviso.sucesso(MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA);
    } catch (erro) {
      definirErroAcao(mensagemErroEnvioFoto(erro));
    } finally {
      emAndamento.current = false;
      definirOcupado(false);
    }
  }

  function aoMudarEntrada(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    // O foco volta ao botão quando a janela de arquivos fecha (em alguns navegadores ele se perde nesse ponto).
    refBotaoEnviar.current?.focus();
    if (arquivo !== undefined) void receberArquivo(arquivo);
  }

  /** Depois de confirmar. Em erro, o botão Remover continua na tela com o foco. */
  async function removerFoto() {
    if (emAndamento.current) return;
    emAndamento.current = true;
    definirOcupado(true);
    definirErroAcao(null);
    focarEnviarAposRemover.current = true;
    try {
      await remover.mutateAsync(categoria.idCategoria);
      aviso.sucesso(MENSAGEM_PLATAFORMA_FOTO_REMOVIDA);
    } catch (erro) {
      focarEnviarAposRemover.current = false;
      definirErroAcao(erro instanceof ErroApi ? mensagemErroEnvioFoto(erro) : MENSAGEM_FOTOS_ERRO_REMOVER);
    } finally {
      emAndamento.current = false;
      definirOcupado(false);
    }
  }

  /** A confirmação fecha antes da remoção: o Modal devolve o foco ao botão Remover, e o efeito acima leva o foco ao de enviar se ele sumir. */
  function confirmarRemocao() {
    definirConfirmando(false);
    void removerFoto();
  }

  const classeOcupado = ocupado ? CLASSE_OCUPADO : undefined;

  return (
    <section aria-labelledby={idTitulo} aria-busy={ocupado || undefined} className="flex flex-col gap-3 border-t border-linha px-6 py-4">
      <h3 id={idTitulo} className="text-corpo-denso font-semibold text-preto">
        {MENSAGEM_PLATAFORMA_FOTO_TITULO}
      </h3>

      <MiniaturaFotoCategoria
        url={foto?.url ?? null}
        urlComFalha={urlComFalha}
        aoFalharMiniatura={(urlQueFalhou) => {
          definirUrlComFalha(urlQueFalhou);
          aoFalharImagem();
        }}
      />

      {!temReferencia && <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_PLATAFORMA_FOTO_SEM}</p>}
      {erroFoto !== null && erroFoto !== '' && !miniaturaFalhou && (
        // Arquivo que não pode ser lido: tentar de novo não resolve, então a frase orienta a trocar ou remover.
        <p role="alert" className="break-words text-corpo-denso font-medium text-erro-texto">
          {MENSAGEM_AVARIA_FOTO_COM_ERRO}
        </p>
      )}
      {erroAcao !== null && (
        <p role="alert" className="break-words text-corpo-denso font-medium text-erro-texto">
          {erroAcao}
        </p>
      )}

      <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_PLATAFORMA_FOTO_FORMATO}</p>

      <div className="flex flex-wrap items-center gap-2">
        {/* Sem tabIndex no campo escondido: quem chega pelo teclado usa o botão visível, que abre o seletor. */}
        <input
          ref={refEntrada}
          type="file"
          accept={TIPOS_DE_FOTO_ACEITOS.join(',')}
          tabIndex={-1}
          aria-label={MENSAGEM_PLATAFORMA_FOTO_TITULO}
          className="sr-only"
          onChange={aoMudarEntrada}
        />
        <Botao
          ref={refBotaoEnviar}
          variante="contorno"
          tamanho="pequeno"
          icone={ocupado ? 'progress_activity' : 'upload'}
          aria-disabled={ocupado || undefined}
          className={classeOcupado}
          onClick={abrirSeletor}
        >
          {temReferencia ? MENSAGEM_PLATAFORMA_FOTO_TROCAR : MENSAGEM_PLATAFORMA_FOTO_ENVIAR}
        </Botao>
        {temReferencia && (
          <Botao
            variante="contorno"
            tamanho="pequeno"
            icone="delete"
            aria-disabled={ocupado || undefined}
            className={classeOcupado}
            onClick={abrirConfirmacao}
          >
            {MENSAGEM_PLATAFORMA_FOTO_REMOVER}
          </Botao>
        )}
      </div>

      <Modal
        aberto={confirmando}
        aoFechar={() => definirConfirmando(false)}
        titulo={MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO}
        tamanho="pequeno"
        rodape={
          <>
            <Botao variante="contorno" onClick={() => definirConfirmando(false)}>
              {MENSAGEM_FOTOS_CONFIRMAR_CANCELAR}
            </Botao>
            <Botao variante="perigo" onClick={confirmarRemocao}>
              {MENSAGEM_FOTOS_CONFIRMAR_REMOVER}
            </Botao>
          </>
        }
      >
        <p className="text-texto-secundario">{MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_DESCRICAO}</p>
      </Modal>
    </section>
  );
}
