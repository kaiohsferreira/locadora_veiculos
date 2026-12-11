import { useEffect, useState, type MouseEvent } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocation } from 'react-router-dom';
import { Botao, Campo, CampoSenha, Icone } from '@/components/ui';
import { aplicarErrosDeCampo, obterErroDeCampo, obterMensagemErro } from '@/lib/erros';
import { formatarCpf } from '@/lib/formatters';
import {
  ACESSO_BOTAO_ENTRAR,
  ACESSO_EQUIPE_SEM_CADASTRO,
  ACESSO_LINK_CRIAR_CONTA,
  ACESSO_LINK_ESQUECI_SENHA,
  ACESSO_PERGUNTA_SEM_CONTA,
  ACESSO_ROTULO_CPF_CADASTRADO,
  ACESSO_ROTULO_SENHA_ACESSO,
  ACESSO_SUBTITULO,
  ACESSO_TITULO,
  MENSAGEM_CADASTRO_PLACEHOLDER_CPF,
} from '@/lib/mensagens';
import { BlocoGoogle } from '@/features/clientes/google/BlocoGoogle';
import { lerEstadoRecuperacao, montarEstadoRecuperacao } from '@/features/clientes/recuperacao/estadoRecuperacao';
import { CAMINHOS, obterCaminhoRetorno } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import type { PerfilApi } from '@/types/autenticacao';
import { BarraCamposGaragem } from './BarraCamposGaragem';
import { CabecalhoGaragem } from './CabecalhoGaragem';
import { CampoLembrarDeMim } from './CampoLembrarDeMim';
import { esquemaAcesso, type EntradaAcesso, type ValoresAcesso } from './esquemaAcesso';
import { LinkGaragem } from './LinkGaragem';
import { SeletorPerfil } from './SeletorPerfil';

/** Campos que o backend pode apontar num erro 400 (ProblemDetails.errors). */
const CAMPOS_ACESSO = ['perfil', 'cpf', 'senha'] as const;

export interface FormularioAcessoProps {
  /** Perfil marcado ao abrir a tela (Cliente ou Equipe). Um perfil vindo da recuperação de senha tem prioridade. */
  perfilInicial: PerfilApi;
  /** Envio em andamento: bloqueia o formulário e mostra o carregamento no botão. */
  enviando: boolean;
  /** Erro do último envio, ou null. A mensagem é exibida já convertida por `obterMensagemErro`. */
  erroEnvio: Error | null;
  /** Chamado só com valores válidos (a validação com Zod roda antes). */
  aoEnviar: (valores: ValoresAcesso) => void;
}

/** Com um envio em andamento, o link não navega (o fluxo de login ainda está em curso). */
function impedirNavegacaoEmEnvio(ocupado: boolean) {
  return (evento: MouseEvent<HTMLAnchorElement>) => {
    if (ocupado) evento.preventDefault();
  };
}

/**
 * Tela de acesso sobre a garagem: título no alto, barra escura com perfil, CPF, senha e o botão "Entrar na conta",
 * e embaixo a caixa "Lembrar de mim", "Criar conta" e o botão do Google (protótipo Acesso.html). A página decide o que
 * acontece após o login. Redesenhado em 11/12/2026; a validação, o envio e o foco de erro não mudaram.
 */
export function FormularioAcesso({ perfilInicial, enviando, erroEnvio, aoEnviar }: FormularioAcessoProps) {
  const localizacao = useLocation();
  // Volta da recuperação de senha: o perfil marcado lá retorna aqui (o estado traz só campos conhecidos).
  const estadoEntrada = lerEstadoRecuperacao(localizacao.state);
  const caminhoRetorno = obterCaminhoRetorno(localizacao.state, '');

  const {
    register,
    handleSubmit,
    control,
    setError,
    setValue,
    setFocus,
    formState: { errors },
  } = useForm<EntradaAcesso, unknown, ValoresAcesso>({
    resolver: zodResolver(esquemaAcesso),
    defaultValues: { perfil: estadoEntrada.perfil ?? perfilInicial, cpf: '', senha: '', lembrar: false },
  });
  const perfil = useWatch({ control, name: 'perfil' });
  const lembrar = useWatch({ control, name: 'lembrar' });
  /** Erro que a pessoa já dispensou (ao voltar a digitar). Um novo envio gera outro erro. */
  const [erroDispensado, setErroDispensado] = useState<Error | null>(null);
  /** Login com Google em andamento: o formulário de CPF fica bloqueado para não haver dois logins. */
  const [ocupadoGoogle, setOcupadoGoogle] = useState(false);
  const bloqueado = enviando || ocupadoGoogle;

  const erroApi = erroEnvio instanceof ErroApi ? erroEnvio : null;
  // Erro 400 com algum campo conhecido: a mensagem fica junto do campo, não no aviso geral.
  const campoComErro =
    erroApi?.status === 400
      ? CAMPOS_ACESSO.find((campo) => obterErroDeCampo(erroApi, campo) !== undefined)
      : undefined;
  const mensagemGeral =
    erroEnvio !== null && erroEnvio !== erroDispensado && campoComErro === undefined
      ? obterMensagemErro(erroEnvio)
      : null;

  // Depois do erro, o foco volta a um campo: o fieldset desabilitado durante o envio tira o foco.
  useEffect(() => {
    if (erroEnvio === null) return;
    if (erroApi?.status === 401) {
      setValue('senha', '');
      setFocus('senha');
      return;
    }
    if (erroApi?.status === 400) {
      aplicarErrosDeCampo(erroEnvio, CAMPOS_ACESSO, (campo, mensagem) => {
        setError(campo, { type: 'server', message: mensagem });
      });
    }
    setFocus(campoComErro ?? 'cpf');
  }, [erroEnvio, erroApi, campoComErro, setError, setFocus, setValue]);

  /** Some com o aviso geral quando a pessoa volta a digitar. */
  function limparAviso() {
    setErroDispensado(erroEnvio);
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-12">
      <CabecalhoGaragem titulo={ACESSO_TITULO} subtitulo={ACESSO_SUBTITULO} />

      <div className="flex flex-col gap-3">
        <form noValidate onSubmit={handleSubmit(aoEnviar)} className="flex flex-col gap-3">
          <BarraCamposGaragem>
            <fieldset
              disabled={bloqueado}
              className="flex min-w-0 flex-col gap-4 border-0 p-0 xl:flex-row xl:flex-wrap xl:items-end"
            >
              <div className="min-w-0 xl:flex-[1_1_240px]">
                <Controller
                  name="perfil"
                  control={control}
                  render={({ field }) => (
                    <SeletorPerfil
                      valor={field.value}
                      aoMudar={(novoPerfil) => {
                        field.onChange(novoPerfil);
                        limparAviso();
                      }}
                      erro={errors.perfil?.message}
                      campoRef={field.ref}
                    />
                  )}
                />
              </div>

              <div className="min-w-0 xl:flex-[2_1_260px]">
                <Campo
                  rotulo={ACESSO_ROTULO_CPF_CADASTRADO}
                  variante="sobrePreto"
                  ocultarAsterisco
                  placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CPF}
                  obrigatorio
                  inputMode="numeric"
                  autoComplete="username"
                  maxLength={14}
                  mascara={formatarCpf}
                  erro={errors.cpf?.message}
                  {...register('cpf', { onChange: limparAviso })}
                />
              </div>

              {/* O link fica na linha do rótulo (antes do campo no Tab). Margem negativa: a linha não cresce com a área de 44 px. */}
              <div className="min-w-0 xl:flex-[2_1_260px]">
                <CampoSenha
                  rotulo={ACESSO_ROTULO_SENHA_ACESSO}
                  variante="sobrePreto"
                  ocultarAsterisco
                  obrigatorio
                  autoComplete="current-password"
                  erro={errors.senha?.message}
                  acaoRotulo={
                    <LinkGaragem
                      to={CAMINHOS.recuperarSenha}
                      state={montarEstadoRecuperacao(perfil, caminhoRetorno)}
                      aria-disabled={bloqueado || undefined}
                      onClick={impedirNavegacaoEmEnvio(bloqueado)}
                      className="-my-3 whitespace-nowrap text-corpo-denso"
                    >
                      {ACESSO_LINK_ESQUECI_SENHA}
                    </LinkGaragem>
                  }
                  {...register('senha', { onChange: limparAviso })}
                />
              </div>

              <Botao
                type="submit"
                variante="sobrePretoCheio"
                tamanho="garagem"
                carregando={enviando}
                disabled={ocupadoGoogle}
                className="w-full xl:w-auto xl:flex-[1_1_200px]"
              >
                {ACESSO_BOTAO_ENTRAR}
              </Botao>
            </fieldset>
          </BarraCamposGaragem>

          {mensagemGeral && (
            <div role="alert" className="flex items-start gap-2 rounded-bloco bg-erro px-4 py-3 text-corpo-denso font-medium text-branco">
              <Icone nome="error" tamanho={18} className="mt-px" />
              <span>{mensagemGeral}</span>
            </div>
          )}
        </form>

        {/*
          Linha de baixo: "Lembrar de mim", "Criar conta" e o botão do Google. Fica fora do <form>: o campo de e-mail do
          modo de teste não pode disparar o envio do CPF com Enter. A caixa "Lembrar de mim" segue registrada no formulário.
        */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between xl:gap-8">
          <fieldset disabled={bloqueado} className="min-w-0 border-0 p-0">
            <CampoLembrarDeMim {...register('lembrar', { onChange: limparAviso })} />
          </fieldset>

          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
            {perfil === 'CLIENTE' ? (
              <p className="text-corpo text-sobre-preto-rotulo">
                {ACESSO_PERGUNTA_SEM_CONTA}{' '}
                <LinkGaragem to={CAMINHOS.cadastro} className="-my-3 ml-1 font-semibold">
                  {ACESSO_LINK_CRIAR_CONTA}
                </LinkGaragem>
              </p>
            ) : (
              <p className="text-corpo text-sobre-preto-rotulo">{ACESSO_EQUIPE_SEM_CADASTRO}</p>
            )}

            {/* Bloco do Google (N3, RF-51): só para Cliente e só quando a configuração permitir. */}
            <BlocoGoogle perfil={perfil} lembrar={lembrar === true} aoOcupadoChange={setOcupadoGoogle} />
          </div>
        </div>
      </div>
    </div>
  );
}
