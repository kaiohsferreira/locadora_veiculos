import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo } from '@/components/ui';
import { CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM } from '@/components/ui/estilosCampo';
import { MENSAGEM_COMPRAS_ABRIR, MENSAGEM_COMPRAS_CODIGO_EXEMPLO } from '@/lib/mensagens';
import { lerCodigoDaBusca } from './codigoDeBusca';
import { criarEsquemaCodigoPlataforma, type ValoresCodigoPlataforma } from './esquemasPlataforma';

export interface AbrirPorCodigoProps {
  /** Rótulo do campo, ex.: "Abrir reserva pelo código". */
  rotulo: string;
  /** true na reserva (aceita AV-00123); false nas demais abas (só o número). */
  aceitaPrefixo: boolean;
  /** Chamado só com um número válido. A tela busca o detalhe por id. */
  aoAbrir: (id: number) => void;
  /** Texto do servidor (ex.: o 404 do detalhe) mostrado junto ao campo. A gaveta não abre. */
  erroServidor?: string;
  /** Enquanto o detalhe carrega, o botão fica bloqueado. */
  abrindo?: boolean;
}

/**
 * Campo "Abrir ... pelo código". O Zod confere o formato antes de qualquer chamada: formato errado mostra o erro junto do
 * campo e NÃO chama o servidor. O texto digitado nunca vai para a mensagem: a frase é fixa.
 */
export function AbrirPorCodigo({ rotulo, aceitaPrefixo, aoAbrir, erroServidor, abrindo = false }: AbrirPorCodigoProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresCodigoPlataforma>({
    resolver: zodResolver(criarEsquemaCodigoPlataforma(aceitaPrefixo)),
    defaultValues: { codigo: '' },
  });
  /** O erro do servidor some quando a pessoa digita de novo; volta só com um erro novo. */
  const [erroAnterior, definirErroAnterior] = useState(erroServidor);
  const [erroServidorEscondido, definirErroServidorEscondido] = useState(false);
  if (erroServidor !== erroAnterior) {
    definirErroAnterior(erroServidor);
    definirErroServidorEscondido(false);
  }

  function aoEnviar(valores: ValoresCodigoPlataforma) {
    const numero = lerCodigoDaBusca(valores.codigo, aceitaPrefixo);
    if (numero === null) return;
    aoAbrir(numero);
  }

  return (
    <form noValidate onSubmit={handleSubmit(aoEnviar)} className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-2">
      <div className="w-full sm:w-56">
        <Campo
          rotulo={rotulo}
          altura="filtro"
          placeholder={aceitaPrefixo ? MENSAGEM_COMPRAS_CODIGO_EXEMPLO : undefined}
          erro={errors.codigo?.message ?? (erroServidorEscondido ? undefined : erroServidor)}
          {...register('codigo', { onChange: () => definirErroServidorEscondido(true) })}
        />
      </div>
      <Botao
        type="submit"
        variante="secundario"
        tamanho="medio"
        carregando={abrindo}
        className={`w-full sm:w-auto ${CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}`}
      >
        {MENSAGEM_COMPRAS_ABRIR}
      </Botao>
    </form>
  );
}
