import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Botao } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import {
  BlocoFormulario,
  MoldituraFormulario,
  RodapeFormulario,
  TrilhoCadastro,
} from '@/features/clientes/cadastro/estrutura';
import {
  MENSAGEM_CADASTRO_ETAPAS_ROTULO,
  MENSAGEM_CADASTRO_LINK_LOGIN,
  MENSAGEM_LOCADORA_BOTAO_CONTINUAR,
  MENSAGEM_LOCADORA_CONTEXTO_EMPRESA,
  MENSAGEM_LOCADORA_ETAPA_1_TITULO,
  MENSAGEM_LOCADORA_LINK_JA_POSSUI_CADASTRO,
  MENSAGEM_LOCADORA_SUBTITULO_EMPRESA,
  MENSAGEM_LOCADORA_TITULO_EMPRESA,
  MENSAGEM_LOCADORA_TITULO_ENDERECO,
  MENSAGEM_LOCADORA_TITULO_PAGINA_EMPRESA,
} from '@/lib/mensagens';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { CamposEnderecoSede, CamposIdentificacaoEmpresa } from '@/features/locadoras/cadastro/CamposEmpresa';
import { useCadastroLocadora } from '@/features/locadoras/cadastro/ContextoCadastroLocadora';
import { ETAPAS_LOCADORA_EMPRESA, ITENS_APOIO_LOCADORA } from '@/features/locadoras/cadastro/trilhoLocadora';
import {
  CAMPOS_EMPRESA,
  calcularCnpjValido,
  DADOS_EMPRESA_INICIAL,
  ESQUEMA_EMPRESA,
  type FormularioEmpresa,
} from '@/features/locadoras/cadastro/esquemaLocadora';
import {
  CAMPO_API_POR_CAMPO_LOCADORA,
  camposBloqueadosAoAvancar,
  cnpjConferidoPelaVerificacao,
  ehCampoVerificavelLocadora,
  estadoVigenteLocadora,
  mensagemDeDuplicidadeLocadora,
  normalizarValorVerificacaoLocadora,
  precisaConsultarLocadora,
  TIPO_ERRO_DUPLICADO_LOCADORA,
  valorVerificavelLocadora,
  type CampoVerificavelLocadora,
  type RegistroVerificacaoLocadora,
  type ResultadoVerificacaoLocadora,
} from '@/features/locadoras/cadastro/verificacaoLocadora';
import { useVerificarLocadora } from '@/features/locadoras/hooks/useVerificarLocadora';
import {
  camposEmConflitoLocadora,
  errosDaEtapaLocadora,
} from '@/features/locadoras/cadastro/mapeamentoErroLocadora';

/** O que a tela lembra de cada verificação (CNPJ e e-mail): para qual valor vale e em que ponto está. */
type RegistrosVerificacaoEmpresa = Partial<Record<CampoVerificavelLocadora, RegistroVerificacaoLocadora>>;

/**
 * P10-FE-01 · Cadastro da locadora, etapa 1: dados da empresa (RF-53, desenho LocadoraEmpresa). Só valida e guarda os
 * dados em memória (provedor das etapas). A única chamada à API é a verificação de CNPJ e e-mail já cadastrados (ao
 * sair do campo e ao continuar), que nunca bloqueia por falha: só um `existe` impede de avançar.
 * A senha não é desta etapa. Em 1360 px o trilho escuro fica à esquerda e o formulário à direita; em telas estreitas
 * o trilho desce para cima do formulário.
 */
export default function CadastroLocadoraEmpresaPagina() {
  useTituloDocumento(MENSAGEM_LOCADORA_TITULO_PAGINA_EMPRESA);
  const navigate = useNavigate();
  const { autenticado } = useAutenticacao();
  const { verificar } = useVerificarLocadora();
  const { dadosEmpresa, salvarDadosEmpresa, errosServidor, removerErrosServidor, conflitos } = useCadastroLocadora();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    control,
    subscribe,
    getFieldState,
    getValues,
    clearErrors,
    formState: { errors },
  } = useForm<FormularioEmpresa>({
    // Dados já digitados (ao voltar de uma etapa seguinte) vencem; senão, o formulário vazio.
    defaultValues: dadosEmpresa ?? DADOS_EMPRESA_INICIAL,
    resolver: zodResolver(ESQUEMA_EMPRESA),
  });

  // Editar um campo com duplicidade apontada pela verificação limpa o erro daquele campo (a validação normal segue).
  useEffect(() => {
    return subscribe({
      formState: { values: true },
      callback: ({ name, type }) => {
        if (type !== 'change' || name === undefined || !ehCampoVerificavelLocadora(name)) return;
        const tipoErro = getFieldState(name).error?.type;
        if (tipoErro === TIPO_ERRO_DUPLICADO_LOCADORA || tipoErro === 'server') clearErrors(name);
      },
    });
  }, [subscribe, getFieldState, clearErrors]);

  // Erros que o envio da etapa 2 devolveu para esta tela (CNPJ, e-mail da empresa ou dados da sede). Aplicados
  // uma vez, no campo certo, com o foco no primeiro.
  useEffect(() => {
    const erros = errosDaEtapaLocadora(1, errosServidor);
    if (erros.length === 0) return;
    for (const erro of erros) {
      const campo = CAMPOS_EMPRESA.find((nome) => nome === erro.campo);
      if (campo !== undefined) setError(campo, { type: 'server', message: erro.mensagem });
    }
    const primeiro = CAMPOS_EMPRESA.find((campo) => erros.some((erro) => erro.campo === campo));
    if (primeiro !== undefined) setFocus(primeiro);
    removerErrosServidor(1);
  }, [errosServidor, removerErrosServidor, setError, setFocus]);

  // Verificação de CNPJ e e-mail já cadastrados. O registro diz para qual valor (normalizado) a resposta
  // vale: resposta de valor antigo é descartada. A ref guarda o mesmo dado de forma síncrona (o estado só
  // serve para redesenhar o indicador de "conferido").
  const [registros, setRegistros] = useState<RegistrosVerificacaoEmpresa>({});
  const registrosRef = useRef<RegistrosVerificacaoEmpresa>({});
  const emAndamento = useRef<Partial<Record<CampoVerificavelLocadora, Promise<ResultadoVerificacaoLocadora>>>>({});
  const montada = useRef(false);
  const [verificandoAvanco, setVerificandoAvanco] = useState(false);
  const avancoEmCurso = useRef(false);

  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
    };
  }, []);

  const guardarRegistro = useCallback((campo: CampoVerificavelLocadora, registro: RegistroVerificacaoLocadora) => {
    registrosRef.current = { ...registrosRef.current, [campo]: registro };
    setRegistros(registrosRef.current);
  }, []);

  /** Mostra o erro de duplicidade no campo, se o valor digitado ainda é o que foi verificado. */
  const marcarDuplicado = useCallback(
    (campo: CampoVerificavelLocadora, valor: string) => {
      if (normalizarValorVerificacaoLocadora(campo, getValues(campo)) !== valor) return;
      setError(campo, { type: TIPO_ERRO_DUPLICADO_LOCADORA, message: mensagemDeDuplicidadeLocadora(campo) });
    },
    [getValues, setError],
  );

  /**
   * Verifica o valor do campo se ele passa no esquema do próprio campo e se ainda não foi verificado: o mesmo
   * valor não se repete, e uma verificação em andamento do mesmo valor é aproveitada. Devolve o resultado (ou
   * null quando o valor não é verificável) e nunca lança.
   */
  const verificarCampo = useCallback(
    async (
      campo: CampoVerificavelLocadora,
      valorDigitado: string,
      tentarNovamenteIndisponivel = false,
    ): Promise<ResultadoVerificacaoLocadora | null> => {
      const valor = valorVerificavelLocadora(campo, valorDigitado);
      if (valor === null) return null;

      const registro = registrosRef.current[campo];
      if (!precisaConsultarLocadora(registro, valor, tentarNovamenteIndisponivel)) {
        if (registro?.estado === 'verificando') return emAndamento.current[campo] ?? null;
        if (registro?.estado === 'existe') marcarDuplicado(campo, valor);
        return registro?.estado ?? null;
      }

      guardarRegistro(campo, { valor, estado: 'verificando' });
      const promessa = verificar(CAMPO_API_POR_CAMPO_LOCADORA[campo], valor).then((resultado) => {
        if (registrosRef.current[campo]?.valor === valor) {
          guardarRegistro(campo, { valor, estado: resultado });
          if (resultado === 'existe') marcarDuplicado(campo, valor);
        }
        return resultado;
      });
      emAndamento.current[campo] = promessa;
      return promessa;
    },
    [verificar, guardarRegistro, marcarDuplicado],
  );

  const aoSairCnpj = useCallback(() => {
    void verificarCampo('cnpj', getValues('cnpj'));
  }, [verificarCampo, getValues]);

  const aoSairEmail = useCallback(() => {
    void verificarCampo('email', getValues('email'));
  }, [verificarCampo, getValues]);

  const valores = useWatch({ control });
  const cnpjDigitado = valores.cnpj ?? '';
  const cnpjConferido = cnpjConferidoPelaVerificacao(
    calcularCnpjValido(cnpjDigitado),
    estadoVigenteLocadora(registros.cnpj, 'cnpj', cnpjDigitado),
  );

  /**
   * Envio já validado pelo esquema. Antes de abrir a próxima etapa, verifica na hora o CNPJ e o e-mail que
   * ainda não foram verificados (em paralelo, aproveitando a chamada em andamento). Só `existe` do valor atual
   * impede de avançar (erro no campo, foco no primeiro); falha da verificação segue em frente.
   */
  async function continuar(dados: FormularioEmpresa) {
    if (avancoEmCurso.current) return;

    // CNPJ ou e-mail que o servidor já recusou no envio (409) continuam bloqueados até o valor mudar.
    const emConflito = camposEmConflitoLocadora(dados, conflitos);
    if (emConflito.length > 0) {
      for (const campo of emConflito) {
        setError(campo, { type: TIPO_ERRO_DUPLICADO_LOCADORA, message: mensagemDeDuplicidadeLocadora(campo) });
      }
      setFocus(emConflito[0]);
      return;
    }
    avancoEmCurso.current = true;
    setVerificandoAvanco(true);
    try {
      const [resultadoCnpj, resultadoEmail] = await Promise.all([
        verificarCampo('cnpj', dados.cnpj, true),
        verificarCampo('email', dados.email, true),
      ]);
      if (!montada.current) return;

      // A pessoa editou algum campo enquanto esperava: não avança com dados que já não são os da tela.
      const atuais = getValues();
      if (CAMPOS_EMPRESA.some((campo) => atuais[campo] !== dados[campo])) return;

      const bloqueados = camposBloqueadosAoAvancar(resultadoCnpj, resultadoEmail);
      if (bloqueados.length > 0) {
        setFocus(bloqueados[0]);
        return;
      }

      salvarDadosEmpresa(dados);
      navigate(CAMINHOS.cadastroLocadoraResponsavel);
    } finally {
      avancoEmCurso.current = false;
      if (montada.current) setVerificandoAvanco(false);
    }
  }

  // Quem já tem sessão não precisa de cadastro.
  if (autenticado) {
    return <Navigate to={CAMINHOS.inicio} replace />;
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,72px)] pb-[88px] pt-9">
      <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
        <TrilhoCadastro
          escuro
          titulo={MENSAGEM_LOCADORA_TITULO_EMPRESA}
          descricao={MENSAGEM_LOCADORA_SUBTITULO_EMPRESA}
          etapas={ETAPAS_LOCADORA_EMPRESA}
          atual={0}
          rotuloLista={MENSAGEM_CADASTRO_ETAPAS_ROTULO}
          apoio={ITENS_APOIO_LOCADORA}
        />

        <MoldituraFormulario
          titulo={MENSAGEM_LOCADORA_ETAPA_1_TITULO}
          contexto={MENSAGEM_LOCADORA_CONTEXTO_EMPRESA}
          rotuloFormulario={MENSAGEM_LOCADORA_ETAPA_1_TITULO}
          noValidate
          onSubmit={(evento) => {
            void handleSubmit(continuar)(evento);
          }}
        >
          <CamposIdentificacaoEmpresa
            registrar={register}
            erros={errors}
            cnpjConferido={cnpjConferido}
            aoSairCnpj={aoSairCnpj}
            aoSairEmail={aoSairEmail}
          />

          <BlocoFormulario id="sede" titulo={MENSAGEM_LOCADORA_TITULO_ENDERECO}>
            <CamposEnderecoSede registrar={register} erros={errors} />
          </BlocoFormulario>

          <RodapeFormulario>
            <Link
              to={CAMINHOS.entrar}
              className="flex min-h-11 items-center rounded-controle text-corpo text-texto-secundario transition-colors hover:text-preto"
            >
              <span>
                {MENSAGEM_LOCADORA_LINK_JA_POSSUI_CADASTRO}{' '}
                <strong className="font-semibold text-preto underline underline-offset-[3px]">
                  {MENSAGEM_CADASTRO_LINK_LOGIN}
                </strong>
              </span>
            </Link>

            <Botao
              type="submit"
              tamanho="garagem"
              carregando={verificandoAvanco}
              className="w-full sm:w-auto"
            >
              {MENSAGEM_LOCADORA_BOTAO_CONTINUAR}
            </Botao>
          </RodapeFormulario>
        </MoldituraFormulario>
      </div>
    </div>
  );
}
