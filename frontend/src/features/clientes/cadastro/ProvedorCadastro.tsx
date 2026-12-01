import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Outlet } from 'react-router-dom';
import { CadastroContexto, type CadastroContextoValor } from './ContextoCadastro';
import { etapaDoCampo, type ErroCampoCadastro, type EtapaCadastro } from './etapasCadastro';
import type { DadosPessoaisCadastro, DocumentosCadastro } from './esquemaCadastro';
import type { ArquivosDocumento } from '@/lib/documentosCliente';
import { CHAVE_VERIFICACAO_CADASTRO } from './verificacaoCadastro';

/** Estado em memória do cadastro. Some quando a pessoa sai das duas telas (o provedor desmonta). */
interface EstadoCadastro {
  dadosPessoais: DadosPessoaisCadastro | null;
  documentos: DocumentosCadastro | null;
  veioDoGoogle: boolean;
  arquivosDocumentos: ArquivosDocumento;
  validadeCnhSugerida: boolean;
  errosServidor: readonly ErroCampoCadastro[];
}

const ESTADO_INICIAL: EstadoCadastro = {
  dadosPessoais: null,
  documentos: null,
  veioDoGoogle: false,
  arquivosDocumentos: {},
  validadeCnhSugerida: false,
  errosServidor: [],
};

/**
 * Rota-pai das duas telas do cadastro: guarda, só em memória, os dados da etapa 1, a CNH e o endereço
 * da etapa 2 e os erros da API que apontam para o campo de outra tela. Não guarda a senha.
 * Ao desmontar, apaga da memória as consultas da verificação de cadastro (valores consultados).
 */
export function ProvedorCadastro() {
  const [estado, setEstado] = useState<EstadoCadastro>(ESTADO_INICIAL);
  const queryClient = useQueryClient();

  // CPF, e-mail e CNH consultados na verificação de cadastro são dado pessoal: não ficam em memória
  // depois que a pessoa sai das telas do cadastro.
  useEffect(() => {
    return () => {
      queryClient.removeQueries({ queryKey: [CHAVE_VERIFICACAO_CADASTRO] });
    };
  }, [queryClient]);

  const salvarDadosPessoais = useCallback((dados: DadosPessoaisCadastro, veioDoGoogle: boolean) => {
    setEstado((atual) => ({ ...atual, dadosPessoais: dados, veioDoGoogle }));
  }, []);

  const salvarDocumentos = useCallback((documentos: DocumentosCadastro) => {
    setEstado((atual) => ({ ...atual, documentos }));
  }, []);

  const salvarArquivosDocumentos = useCallback((atualizar: (atual: ArquivosDocumento) => ArquivosDocumento) => {
    setEstado((atual) => ({ ...atual, arquivosDocumentos: atualizar(atual.arquivosDocumentos) }));
  }, []);

  const salvarValidadeCnhSugerida = useCallback((sugerida: boolean) => {
    setEstado((atual) => (atual.validadeCnhSugerida === sugerida ? atual : { ...atual, validadeCnhSugerida: sugerida }));
  }, []);

  const definirErrosServidor = useCallback((erros: readonly ErroCampoCadastro[]) => {
    setEstado((atual) => ({ ...atual, errosServidor: erros }));
  }, []);

  const removerErrosServidor = useCallback((etapa: EtapaCadastro) => {
    setEstado((atual) => {
      const restantes = atual.errosServidor.filter((erro) => etapaDoCampo(erro.campo) !== etapa);
      return restantes.length === atual.errosServidor.length ? atual : { ...atual, errosServidor: restantes };
    });
  }, []);

  const valor = useMemo<CadastroContextoValor>(
    () => ({
      ...estado,
      salvarDadosPessoais,
      salvarDocumentos,
      salvarArquivosDocumentos,
      salvarValidadeCnhSugerida,
      definirErrosServidor,
      removerErrosServidor,
    }),
    [
      estado,
      salvarDadosPessoais,
      salvarDocumentos,
      salvarArquivosDocumentos,
      salvarValidadeCnhSugerida,
      definirErrosServidor,
      removerErrosServidor,
    ],
  );

  return (
    <CadastroContexto.Provider value={valor}>
      <Outlet />
    </CadastroContexto.Provider>
  );
}
