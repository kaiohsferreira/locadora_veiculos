import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormularioOdometroProps } from './CartaoOdometroCombustivel';
import type { CamposVistoriaEntrada } from './validacaoVistoria';
import { ErroApi } from '@/types/api';
import { FormularioOdometro } from './CartaoOdometroCombustivel';

const ambiente = vi.hoisted(() => ({
  desmontar: [] as Array<() => void>,
  enviar: undefined as ((campos: CamposVistoriaEntrada) => Promise<void>) | undefined,
  registrar: vi.fn(), sucesso: vi.fn(), erro: vi.fn(), setError: vi.fn(),
}));

// Exercita o callback real de envio e sua limpeza, sem dependência de DOM no runner Node do projeto.
vi.mock('react', async importar => ({
  ...await importar<typeof import('react')>(),
  useRef: (inicial: unknown) => ({ current: inicial }),
  useEffect: (efeito: () => (() => void) | void) => {
    const limpar = efeito();
    if (limpar) ambiente.desmontar.push(limpar);
  },
}));
vi.mock('react-hook-form', () => ({
  useForm: () => ({
    register: vi.fn(() => ({})), control: {}, setError: ambiente.setError,
    formState: { errors: {}, isSubmitting: false },
    handleSubmit: (enviar: (campos: CamposVistoriaEntrada) => Promise<void>) => {
      ambiente.enviar = enviar;
      return vi.fn();
    },
  }),
  useWatch: () => '',
}));
vi.mock('../hooks/useVistoriaEntrada', () => ({
  useRegistrarVistoriaEntrada: () => ({ mutateAsync: ambiente.registrar, isPending: false, isError: false }),
}));
vi.mock('@/components/ui', async importar => ({
  ...await importar<typeof import('@/components/ui')>(),
  useAviso: () => ({ sucesso: ambiente.sucesso, erro: ambiente.erro }),
}));

const campos: CamposVistoriaEntrada = { kmRegistrado: '12100', nivelCombustivel: '0,5', observacoes: 'Locação A' };
function montar(): FormularioOdometroProps {
  const props: FormularioOdometroProps = {
    idLocacao: 15, kmSaida: 12000, formId: 'vistoria', atualizando: false,
    aoRegistrada: vi.fn(async () => undefined), aoRegistroRecusado: vi.fn(async () => undefined), aoRegistrando: vi.fn(),
  };
  FormularioOdometro(props);
  return props;
}
function enviar() {
  if (!ambiente.enviar) throw new Error('Envio não configurado');
  return ambiente.enviar(campos);
}
function desmontar() {
  for (const limpar of ambiente.desmontar) limpar();
}

describe('resposta pendente da vistoria após sair da locação', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ambiente.desmontar = [];
    ambiente.enviar = undefined;
  });

  it('não inicia envio de avarias nem publica sucesso após desmontar durante o POST', async () => {
    let concluir!: (resultado: { idVistoria: number }) => void;
    ambiente.registrar.mockReturnValueOnce(new Promise(resolve => { concluir = resolve; }));
    const props = montar();
    const pendente = enviar();
    expect(props.aoRegistrando).toHaveBeenCalledExactlyOnceWith(true);
    desmontar();
    concluir({ idVistoria: 21 });
    await pendente;
    expect(props.aoRegistrada).not.toHaveBeenCalled();
    expect(ambiente.sucesso).not.toHaveBeenCalled();
    expect(props.aoRegistrando).toHaveBeenCalledTimes(1);
  });

  it.each([400, 409, 500])('não publica erro %s ou recuperação na outra locação', async status => {
    let falhar!: (erro: Error) => void;
    ambiente.registrar.mockReturnValueOnce(new Promise((_resolve, reject) => { falhar = reject; }));
    const props = montar();
    const pendente = enviar();
    desmontar();
    falhar(new ErroApi({ status, mensagem: 'Falha da locação A' }));
    await pendente;
    expect(props.aoRegistroRecusado).not.toHaveBeenCalled();
    expect(ambiente.erro).not.toHaveBeenCalled();
    expect(ambiente.setError).not.toHaveBeenCalled();
    expect(props.aoRegistrando).toHaveBeenCalledTimes(1);
  });

  it('mantém sucesso e envio de avarias enquanto a locação continua montada', async () => {
    ambiente.registrar.mockResolvedValueOnce({ idVistoria: 21 });
    const props = montar();
    await enviar();
    expect(props.aoRegistrada).toHaveBeenCalledExactlyOnceWith(21);
    expect(ambiente.sucesso).toHaveBeenCalledTimes(1);
    expect(props.aoRegistrando).toHaveBeenLastCalledWith(false);
  });

  it.each([400, 409])('mantém o tratamento de erro %s na locação atual', async status => {
    ambiente.registrar.mockRejectedValueOnce(new ErroApi({ status, mensagem: 'Confira os dados' }));
    const props = montar();
    await enviar();
    expect(ambiente.erro).toHaveBeenCalledWith('Confira os dados');
    expect(props.aoRegistroRecusado).toHaveBeenCalledTimes(status === 409 ? 1 : 0);
    expect(props.aoRegistrando).toHaveBeenLastCalledWith(false);
  });
});
