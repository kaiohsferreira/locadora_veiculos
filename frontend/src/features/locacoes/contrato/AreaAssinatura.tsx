import { useMemo, useRef, useState, type FormEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { BotaoLink, Botao, Campo, EstadoErro, Icone, useAviso } from '@/components/ui';
import { aplicarErrosDeCampo, obterErroDeCampo, obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { CAMINHOS } from '@/routes/caminhos';
import type { ContratoLocacao } from '@/types/contratoLocacao';
import { useAssinarContratoLocacao } from './useContratoLocacao';
import { QuadroAssinatura, type QuadroAssinaturaHandle } from './QuadroAssinatura';
import { criarEsquemaAssinatura, type ValoresAssinatura } from './esquemaAssinatura';
import {
  aceiteCombustivelAssinado,
  exigeAceiteCombustivel,
  imagemAssinaturaValida,
  problemaAssinaturaPng,
} from './regrasContrato';

interface PropsAreaAssinatura {
  contrato: ContratoLocacao;
  idLocacao: number;
  /** Equipe da plataforma (só consulta): sem formulário nem quadro de assinatura enquanto o contrato está pendente. */
  somenteConsulta?: boolean;
}

/**
 * Área de assinatura (protótipo BoContrato.html, coluna da direita). Antes de assinar, mostra o formulário com os aceites, o
 * nome e o quadro; depois de assinar, mostra a cópia guardada e não deixa mudar nada. Para a equipe da plataforma, o pendente
 * não tem área (a leitura do contrato segue na coluna da esquerda).
 */
export function AreaAssinatura({ contrato, idLocacao, somenteConsulta = false }: PropsAreaAssinatura) {
  if (contrato.situacao === 'ASSINADO' && contrato.assinatura !== null) {
    return <AssinaturaRealizada contrato={contrato} />;
  }
  const hash = contrato.hashDocumentoPendenteSha256;
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
    return <EstadoErro mensagem={M.documentoSemConferencia} />;
  }
  if (somenteConsulta) return null;
  return <FormularioAssinatura key={`${idLocacao}:${hash}`} contrato={contrato} idLocacao={idLocacao} hashDocumento={hash} />;
}

interface PropsFormularioAssinatura extends PropsAreaAssinatura {
  hashDocumento: string;
}

/** Cartão de aceite (protótipo `.ck`): a caixa de seleção e o título com o texto do termo, em uma faixa com borda. */
const CLASSES_CARTAO_ACEITE = 'flex cursor-pointer select-none items-start gap-3 rounded-zona border border-linha p-4 transition-colors motion-reduce:transition-none hover:bg-cinza-claro has-[:checked]:border-situacao-disponivel-bolinha has-[:checked]:bg-sucesso-suave';

function FormularioAssinatura({ contrato, idLocacao, hashDocumento }: PropsFormularioAssinatura) {
  const aviso = useAviso();
  const envio = useAssinarContratoLocacao(idLocacao);
  const exige = exigeAceiteCombustivel(contrato.documento);
  const esquema = useMemo(() => criarEsquemaAssinatura(exige), [exige]);
  const [assinatura, setAssinatura] = useState<string | null>(null);
  const [erroAssinatura, setErroAssinatura] = useState<string | null>(null);
  // Trava síncrona: dois cliques (ou Enter e clique) antes da primeira renderização não disparam dois POSTs.
  const enviandoRef = useRef(false);

  const { locatario } = contrato.documento;
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ValoresAssinatura, unknown, ValoresAssinatura>({
    resolver: zodResolver(esquema),
    defaultValues: { nomeAssinante: locatario.nome, aceiteCondicoesGerais: false, aceitePoliticaCombustivel: false },
  });
  const nomeDigitado = useWatch({ control, name: 'nomeAssinante' });
  const aceiteGerais = useWatch({ control, name: 'aceiteCondicoesGerais' });
  const aceiteCombustivel = useWatch({ control, name: 'aceitePoliticaCombustivel' });
  const aceitesFaltando = !aceiteGerais || (exige && !aceiteCombustivel);
  const quadroRef = useRef<QuadroAssinaturaHandle>(null);
  const mensagemAceite = errors.aceiteCondicoesGerais?.message ?? errors.aceitePoliticaCombustivel?.message;

  const aoEnviar = handleSubmit(async (valores) => {
    const problema = problemaAssinaturaPng(assinatura);
    setErroAssinatura(problema);
    if (problema !== null || assinatura === null) return;
    try {
      await envio.mutateAsync({
        hashDocumentoEsperadoSha256: hashDocumento,
        nomeAssinante: valores.nomeAssinante,
        aceiteCondicoesGerais: valores.aceiteCondicoesGerais,
        aceitePoliticaCombustivel: exige ? valores.aceitePoliticaCombustivel : null,
        assinaturaPngBase64: assinatura,
      });
      aviso.sucesso(M.assinadoComSucesso);
    } catch (erro: unknown) {
      const aplicouNome = aplicarErrosDeCampo(erro, ['nomeAssinante'] as const, (campo, mensagem) =>
        setError(campo, { message: mensagem }),
      );
      // O servidor também recusa a assinatura (PNG, tamanho) e o aceite de combustível: cada um vai ao seu lugar.
      const erroPng = obterErroDeCampo(erro, 'assinaturaPngBase64');
      if (erroPng !== undefined) setErroAssinatura(erroPng);
      // Aceites recusados pelo servidor (400) vão para o próprio aceite, com a mensagem do servidor.
      const erroAceiteGerais = obterErroDeCampo(erro, 'aceiteCondicoesGerais');
      if (erroAceiteGerais !== undefined) setError('aceiteCondicoesGerais', { message: erroAceiteGerais });
      const erroAceite = obterErroDeCampo(erro, 'aceitePoliticaCombustivel');
      if (erroAceite !== undefined) setError('aceitePoliticaCombustivel', { message: erroAceite });
      const aplicouAceite = erroAceiteGerais !== undefined || erroAceite !== undefined;
      // Erro sem campo (409 de já assinado ou de RP-06, 403, 404, 400 do corpo): mostra o texto do servidor no aviso.
      if (!aplicouNome && erroPng === undefined && !aplicouAceite) aviso.erro(obterMensagemErro(erro));
    }
  });

  function aoSubmeter(evento: FormEvent<HTMLFormElement>): void {
    evento.preventDefault();
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    // O quadro é conferido a cada envio, mesmo quando os campos já estão corretos.
    setErroAssinatura(problemaAssinaturaPng(assinatura));
    void aoEnviar(evento).finally(() => {
      enviandoRef.current = false;
    });
  }

  return (
    <form noValidate onSubmit={aoSubmeter} className="flex flex-col gap-6 rounded-painel border border-linha p-6">
      <section aria-labelledby="titulo-assinatura-contrato" className="flex flex-col gap-4">
        <h2 id="titulo-assinatura-contrato" className="text-titulo-secao text-preto">{M.assinaturaTitulo}</h2>
        <div className="flex flex-col gap-3">
          <h3 className="text-subtitulo text-preto">{M.termosTitulo}</h3>
          <label className={CLASSES_CARTAO_ACEITE}>
            <input
              type="checkbox"
              aria-invalid={errors.aceiteCondicoesGerais !== undefined}
              className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-preto"
              {...register('aceiteCondicoesGerais')}
            />
            <span className="flex flex-col gap-1">
              <span className="text-corpo-denso font-semibold text-preto">{M.aceiteCondicoesTitulo}</span>
              <span className="text-corpo-denso text-texto-secundario">{M.aceiteCondicoesTexto}</span>
            </span>
          </label>
          {exige && (
            <label className={CLASSES_CARTAO_ACEITE}>
              <input
                type="checkbox"
                aria-invalid={errors.aceitePoliticaCombustivel !== undefined}
                className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-preto"
                {...register('aceitePoliticaCombustivel')}
              />
              <span className="flex flex-col gap-1">
                <span className="text-corpo-denso font-semibold text-preto">{M.aceiteCombustivelTitulo}</span>
                <span className="text-corpo-denso text-texto-secundario">{M.aceiteCombustivelTexto}</span>
              </span>
            </label>
          )}
          {mensagemAceite !== undefined && (
            <p role="alert" className="text-corpo-denso font-semibold text-erro-texto">
              {mensagemAceite}
            </p>
          )}
        </div>
      </section>

      <section aria-label={M.assinaturaTitulo} className="flex flex-col gap-4">
        <Campo
          rotulo={M.nomeAssinanteRotulo}
          obrigatorio
          erro={errors.nomeAssinante?.message}
          autoComplete="off"
          {...register('nomeAssinante')}
        />
        <div className="flex flex-col gap-2">
          <span className="text-corpo-denso font-semibold text-preto">{M.assinaturaRotuloAntes}</span>
          <QuadroAssinatura
            ref={quadroRef}
            aoMudar={(base64) => {
              setAssinatura(base64);
              setErroAssinatura(null);
            }}
            desabilitado={envio.isPending}
          />
          <p className="text-corpo-denso text-texto-secundario">
            {`${nomeDigitado}, ${M.assinanteCpf(locatario.cpfMascarado)}`}
          </p>
        </div>
        {erroAssinatura !== null && (
          <p role="alert" className="text-corpo-denso font-semibold text-erro-texto">
            {erroAssinatura}
          </p>
        )}
      </section>

      {/* Aviso visível enquanto falta aceite (protótipo: linha de aviso acima dos botões). A regra não muda: o envio ainda confere os aceites. */}
      {aceitesFaltando && (
        <p className="flex items-center gap-2 text-corpo-denso font-semibold text-situacao-pendente-texto">
          <Icone nome="warning" tamanho={18} />
          {M.aceitesParaAssinar}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <div className="flex-[1_1_150px]">
          <Botao type="button" variante="secundario" larguraTotal disabled={envio.isPending} onClick={() => quadroRef.current?.limpar()}>
            {M.limparAssinatura}
          </Botao>
        </div>
        <div className="flex-[1_1_170px]">
          <Botao type="submit" variante="primario" larguraTotal carregando={envio.isPending}>
            {envio.isPending ? M.assinando : M.assinarContrato}
          </Botao>
        </div>
      </div>
    </form>
  );
}

function AssinaturaRealizada({ contrato }: { contrato: ContratoLocacao }) {
  const assinatura = contrato.assinatura;
  if (assinatura === null) return null;
  const { locatario } = contrato.documento;
  return (
    <section aria-labelledby="titulo-assinatura-realizada" className="flex flex-col gap-4 rounded-painel border border-linha p-6">
      <h2 id="titulo-assinatura-realizada" className="text-titulo-secao text-preto">{M.assinaturaTitulo}</h2>
      <div className="flex flex-col gap-2 rounded-bloco bg-cinza-claro p-4">
        <span className="text-corpo-denso font-semibold text-preto">{M.assinaturaRotuloDepois}</span>
        {imagemAssinaturaValida(assinatura.assinaturaPngBase64) ? (
          <img
            src={`data:image/png;base64,${assinatura.assinaturaPngBase64}`}
            alt={M.quadroNomeAcessivel}
            className="block h-altura-quadro-assinatura w-full rounded-bloco border-[1.5px] border-dashed border-borda-campo bg-branco object-contain"
          />
        ) : (
          <p role="alert" className="flex h-altura-quadro-assinatura items-center justify-center text-corpo-denso font-semibold text-erro-texto">
            {M.assinaturaIndisponivel}
          </p>
        )}
        {/* Carimbo logo abaixo da imagem (anexo tela 08): fica aqui, não no bloco do registro. */}
        <p className="text-corpo-denso text-texto-secundario">
          {M.carimboAssinatura(assinatura.assinadoEmStr, assinatura.nomeFuncionarioColetor)}
        </p>
        <p className="text-corpo-denso text-texto-secundario">{`${assinatura.nomeAssinante}, ${M.assinanteCpf(locatario.cpfMascarado)}`}</p>
      </div>
      <div className="flex flex-col gap-1 border-t border-linha pt-3">
        <span className="text-corpo-denso font-semibold text-preto">{M.registroTitulo}</span>
        <span className="text-corpo-denso text-texto-secundario">
          {M.registroLinha(assinatura.assinadoEmStr, assinatura.nomeAssinante, assinatura.nomeFuncionarioColetor)}
        </span>
        {contrato.hashSha256 !== null && (
          <span className="break-all text-corpo-denso text-texto-secundario">{`${M.hashRotulo}: ${contrato.hashSha256}`}</span>
        )}
      </div>
      <ul className="flex flex-col gap-1">
        <li className="text-corpo-denso text-texto-secundario">{`${M.aceiteCondicoesTitulo}: ${M.aceito}`}</li>
        {aceiteCombustivelAssinado(assinatura, contrato.documento) && (
          <li className="text-corpo-denso text-texto-secundario">{`${M.aceiteCombustivelTitulo}: ${M.aceito}`}</li>
        )}
      </ul>
      <BotaoLink to={CAMINHOS.locacoes} variante="secundario">
        {M.voltarLocacoes}
      </BotaoLink>
    </section>
  );
}
