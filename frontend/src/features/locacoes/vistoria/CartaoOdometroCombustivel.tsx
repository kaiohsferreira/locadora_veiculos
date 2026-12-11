import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Campo, Etiqueta, Icone, useAviso } from '@/components/ui';
import { SEGMENTOS_COMBUSTIVEL, descreverNivelCombustivel } from '@/components/ui/calculoCombustivel';
import type { VistoriaEntrada } from '@/types/vistorias';
import { ErroApi } from '@/types/api';
import { formatarNumero, formatarQuilometragem } from '@/lib/formatters';
import { aplicarErrosDeCampo, obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_DEVOLUCAO } from '@/lib/mensagensDevolucao';
import { MENSAGENS_VISTORIA as M } from '@/lib/mensagensVistoria';
import {
  MENSAGEM_VISTORIA_COMBUSTIVEL_CAMPO,
  MENSAGEM_VISTORIA_COMBUSTIVEL_ROTULO,
  MENSAGEM_VISTORIA_DADOS_LEGENDA,
  MENSAGEM_VISTORIA_FUNCIONARIO,
  MENSAGEM_VISTORIA_KM_REGISTRADO,
  MENSAGEM_VISTORIA_OBSERVACOES,
  MENSAGEM_VISTORIA_OBSERVACOES_ROTULO,
  MENSAGEM_VISTORIA_ODOMETRO_ROTULO,
  MENSAGEM_VISTORIA_REGISTRADA_EM,
  MENSAGEM_VISTORIA_STATUS_REGISTRADA,
  REGUA_COMBUSTIVEL_VISTORIA,
  mensagemKmAcimaDaRetirada,
  mensagemNivelCombustivelVistoria,
} from '@/lib/mensagensVistoriaAvarias';
import { useRegistrarVistoriaEntrada } from '../hooks/useVistoriaEntrada';
import { converterVistoriaEntrada, esquemaVistoriaEntrada, kmDigitado, nivelDigitado, type CamposVistoriaEntrada } from './validacaoVistoria';
import { kmAcimaDaRetirada } from './avariasVistoria';

/** Índices dos oito segmentos do medidor, na ordem da barra. */
const SEGMENTOS = Array.from({ length: SEGMENTOS_COMBUSTIVEL }, (_, indice) => indice);

interface MedidorVistoriaProps {
  /** Nível exato de 0 a 1 (o valor gravado). A barra mostra o oitavo mais próximo; o texto, o exato. */
  nivel: number;
}

/**
 * Medidor de combustível (protótipo BoVistoria.html, `.fu`): rótulo, selo com "{k}/8, nome (percentual%)" e oito segmentos
 * pretos com o mesmo desenho das barras da devolução (raio do token `brilho`). Só visual: a barra é escondida do leitor de
 * tela, que anuncia o selo.
 */
function MedidorVistoria({ nivel }: MedidorVistoriaProps) {
  const descricao = descreverNivelCombustivel(nivel);
  const texto = mensagemNivelCombustivelVistoria(descricao.oitavos, descricao.percentual);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-corpo-denso font-semibold text-preto">{MENSAGEM_VISTORIA_COMBUSTIVEL_ROTULO}</span>
        <span className="rounded-pilula bg-situacao-neutra-fundo px-3 py-0.5 text-corpo-denso font-semibold text-situacao-neutra-texto">{texto}</span>
      </div>
      <div aria-hidden="true" className="grid h-3 w-full grid-cols-8 gap-[3px]">
        {SEGMENTOS.map((indice) => (
          <span
            key={indice}
            className={`h-full rounded-brilho transition-colors motion-reduce:transition-none ${indice < descricao.oitavos ? 'bg-preto' : 'bg-linha'}`}
          />
        ))}
      </div>
      <div className="flex justify-between text-corpo-denso text-texto-secundario">
        {REGUA_COMBUSTIVEL_VISTORIA.map((texto) => (
          <span key={texto} className={texto.startsWith('Cheio') ? 'font-semibold text-preto' : undefined}>{texto}</span>
        ))}
      </div>
    </div>
  );
}

export interface FormularioOdometroProps {
  idLocacao: number;
  kmSaida: number;
  /** Id do formulário, para o botão "Registrar vistoria de entrada" fora do cartão (rodapé fixo). */
  formId: string;
  /** Depois de a vistoria ser registrada: a tela envia as avarias locais. */
  aoRegistrada(idVistoria: number): Promise<void>;
  /** Registro recusado com 409 (a entrada já existe ou a regra mudou): a tela relê a entrada e trata as avarias locais. */
  aoRegistroRecusado(): Promise<void>;
  /** Avisa a tela enquanto a vistoria está sendo gravada: o mapa e a adição de avaria ficam travados. */
  aoRegistrando(registrando: boolean): void;
  atualizando: boolean;
}

/** Formulário de km, combustível e observações da vistoria de entrada (regra e erros da tela 19 anterior, mantidos). */
export function FormularioOdometro({ idLocacao, kmSaida, formId, aoRegistrada, aoRegistroRecusado, aoRegistrando, atualizando }: FormularioOdometroProps) {
  const registro = useRegistrarVistoriaEntrada(idLocacao);
  const aviso = useAviso();
  const enviando = useRef(false);
  const montado = useRef(false);
  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);
  const { register, handleSubmit, setError, control, formState: { errors, isSubmitting } } = useForm<CamposVistoriaEntrada>({
    resolver: zodResolver(esquemaVistoriaEntrada),
    defaultValues: { kmRegistrado: '', nivelCombustivel: '', observacoes: '' },
  });
  const kmTexto = useWatch({ control, name: 'kmRegistrado' });
  const nivelTexto = useWatch({ control, name: 'nivelCombustivel' });
  const km = kmDigitado(kmTexto);
  const diferenca = km === null ? null : kmAcimaDaRetirada(km, kmSaida);
  const nivel = nivelDigitado(nivelTexto);

  async function enviar(campos: CamposVistoriaEntrada): Promise<void> {
    if (enviando.current || atualizando) return;
    const kmCampo = kmDigitado(campos.kmRegistrado);
    if (kmCampo !== null && kmCampo < kmSaida) {
      setError('kmRegistrado', { type: 'validate', message: MENSAGENS_DEVOLUCAO.km }, { shouldFocus: true });
      return;
    }
    enviando.current = true;
    aoRegistrando(true);
    try {
      const vistoria = await registro.mutateAsync(converterVistoriaEntrada(campos));
      if (!montado.current) return;
      aviso.sucesso(M.sucesso);
      await aoRegistrada(vistoria.idVistoria);
    } catch (erro: unknown) {
      if (!montado.current) return;
      aplicarErrosDeCampo(erro, ['kmRegistrado', 'nivelCombustivel', 'observacoes'] as const,
        (campo, mensagem) => setError(campo, { type: 'server', message: mensagem }, { shouldFocus: true }));
      aviso.erro(obterMensagemErro(erro));
      if (erro instanceof ErroApi && erro.status === 409) await aoRegistroRecusado();
    } finally {
      enviando.current = false;
      if (montado.current) aoRegistrando(false);
    }
  }

  // O callback lê a ref somente no evento de envio; handleSubmit não o executa ao renderizar.
  // eslint-disable-next-line react/refs -- guarda síncrona contra envio duplo no evento.
  const aoEnviar = handleSubmit(enviar, () => aviso.erro(M.dadosInvalidos));
  const ocupado = atualizando || registro.isPending || isSubmitting;

  return (
    <form id={formId} noValidate onSubmit={aoEnviar} aria-busy={ocupado} className="flex flex-col gap-6">
      <fieldset disabled={ocupado} className="flex flex-col gap-6">
        <legend className="sr-only">{MENSAGEM_VISTORIA_DADOS_LEGENDA}</legend>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Campo
              rotulo={MENSAGEM_VISTORIA_ODOMETRO_ROTULO}
              obrigatorio
              required
              inputMode="numeric"
              erro={errors.kmRegistrado?.message}
              {...register('kmRegistrado')}
            />
            <span className="text-corpo-denso text-texto-secundario">
              {M.kmSaida}: {formatarQuilometragem(kmSaida)}
            </span>
            {diferenca !== null && (
              <span className="flex items-center gap-1 text-corpo-denso font-medium text-situacao-disponivel-texto">
                <Icone nome="check_circle" tamanho={14} />
                {mensagemKmAcimaDaRetirada(formatarNumero(diferenca), formatarQuilometragem(kmSaida))}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Campo
              rotulo={MENSAGEM_VISTORIA_COMBUSTIVEL_CAMPO}
              obrigatorio
              required
              inputMode="decimal"
              dica={M.combustivelDica}
              erro={errors.nivelCombustivel?.message}
              {...register('nivelCombustivel')}
            />
            {nivel !== null && <MedidorVistoria nivel={nivel} />}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="vistoria-observacoes" className="text-corpo-denso font-semibold text-preto">{MENSAGEM_VISTORIA_OBSERVACOES_ROTULO}</label>
          <textarea
            id="vistoria-observacoes"
            rows={3}
            {...register('observacoes')}
            aria-invalid={errors.observacoes ? true : undefined}
            aria-describedby={errors.observacoes ? 'vistoria-observacoes-erro' : undefined}
            className="w-full rounded-controle border-[1.5px] border-borda-campo bg-branco p-3 text-corpo text-preto"
          />
          {errors.observacoes && <p id="vistoria-observacoes-erro" role="alert" className="text-corpo-denso text-erro-texto">{errors.observacoes.message}</p>}
        </div>
        {registro.isError && <p role="alert" className="text-corpo-denso text-erro-texto">{obterMensagemErro(registro.error)}</p>}
      </fieldset>
    </form>
  );
}

export interface LeituraOdometroProps {
  vistoria: VistoriaEntrada;
  kmSaida: number;
}

/** Vistoria registrada: leitura dos dados gravados, com o medidor só visual (o valor gravado é o exato). */
export function LeituraOdometro({ vistoria, kmSaida }: LeituraOdometroProps) {
  return (
    <div className="flex flex-col gap-6">
      <output className="flex flex-col gap-2">
        <Etiqueta rotulo={MENSAGEM_VISTORIA_STATUS_REGISTRADA} tom="sucesso" />
        <span className="block text-corpo text-preto">{M.registrada}</span>
      </output>
      <dl className="grid gap-4 text-corpo-denso sm:grid-cols-2">
        <div><dt className="text-texto-secundario">{MENSAGEM_VISTORIA_REGISTRADA_EM}</dt><dd className="text-corpo text-preto">{vistoria.dataHoraStr}</dd></div>
        {vistoria.operadorStr ? (
          <div><dt className="text-texto-secundario">{MENSAGEM_VISTORIA_FUNCIONARIO}</dt><dd className="text-corpo text-preto">{vistoria.operadorStr}</dd></div>
        ) : null}
        <div><dt className="text-texto-secundario">{MENSAGEM_VISTORIA_KM_REGISTRADO}</dt><dd className="text-corpo text-preto">{formatarQuilometragem(vistoria.kmRegistrado)}</dd></div>
        {/* Com nível gravado, o medidor abaixo mostra o valor (sem a linha crua com o número). Sem nível, o medidor não existe: o texto aprovado "Não informado" fica no lugar. */}
        {vistoria.nivelCombustivel === null ? (
          <div><dt className="text-texto-secundario">{MENSAGEM_VISTORIA_COMBUSTIVEL_ROTULO}</dt><dd className="text-corpo text-preto">{M.semCombustivel}</dd></div>
        ) : null}
        <div className="sm:col-span-2"><dt className="text-texto-secundario">{MENSAGEM_VISTORIA_OBSERVACOES}</dt><dd className="whitespace-pre-wrap break-words text-corpo text-preto">{vistoria.observacoes || M.semObservacoes}</dd></div>
      </dl>
      {vistoria.nivelCombustivel !== null && <MedidorVistoria nivel={vistoria.nivelCombustivel} />}
      <span className="text-corpo-denso text-texto-secundario">{M.kmSaida}: {formatarQuilometragem(kmSaida)}</span>
    </div>
  );
}
