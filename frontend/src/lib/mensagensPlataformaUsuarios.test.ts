import { describe, expect, it } from 'vitest';
import {
  mensagemClienteAcao,
  mensagemClienteConfirmarBloqueio,
  mensagemFuncionarioAcao,
  mensagemFuncionarioConfirmarDesativacao,
  mensagemFuncionariosRodapeItens,
  mensagemVinculosResumo,
  mensagemVinculosAprovados,
  mensagemVinculosPendentes,
  mensagemVinculosRecusados,
  MENSAGEM_CLIENTES_BUSCA,
  MENSAGEM_CLIENTES_ORIENTACAO,
  MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO,
  MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO,
  MENSAGEM_CLIENTES_VAZIO,
  MENSAGEM_FUNCIONARIOS_AVISO_TETO,
  MENSAGEM_FUNCIONARIOS_DICA_BUSCA,
  MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO,
  MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO,
  MENSAGEM_FUNCIONARIOS_VAZIO,
  MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO,
  MENSAGEM_CLIENTES_DICA_BUSCA,
  TEXTO_SERVIDOR_CLIENTE_NAO_ENCONTRADO,
} from '@/lib/mensagensPlataformaUsuarios';
// Textos do back-end lidos como texto (Vite, ?raw): se a frase mudar lá, este teste falha.
import servidorCliente from '../../../backend/AutoVia.Helpers/ConstantsMessage.Cliente.cs?raw';
import servidorEquipe from '../../../backend/AutoVia.Helpers/ConstantsMessage.Equipe.cs?raw';
import servidorAutenticacao from '../../../backend/AutoVia.Helpers/ConstantsMessage.Autenticacao.cs?raw';

describe('espelho dos textos do servidor (origem: ConstantsMessage)', () => {
  it('o cliente não encontrado (404 da busca e do bloqueio) é o mesmo do servidor', () => {
    expect(servidorCliente).toContain(`"${TEXTO_SERVIDOR_CLIENTE_NAO_ENCONTRADO}"`);
  });

  it.each([
    'O funcionário informado não foi encontrado.',
    'Você não pode alterar o próprio acesso. Peça a outro administrador.',
    'A locadora precisa manter pelo menos um administrador ativo.',
  ])('reaproveitado da Equipe: "%s" continua igual no servidor', (texto) => {
    expect(servidorEquipe).toContain(`"${texto}"`);
  });

  it('o 429 (limite de requisições) é o mesmo do servidor', () => {
    expect(servidorAutenticacao).toContain('"Muitas tentativas. Aguarde alguns instantes e tente novamente."');
  });
});

describe('textos de tela de usuários (contrato plataforma-usuarios)', () => {
  it('funcionários: título, busca, dica e avisos', () => {
    expect([MENSAGEM_FUNCIONARIOS_DICA_BUSCA, MENSAGEM_FUNCIONARIOS_AVISO_TETO]).toEqual([
      'Digite pelo menos 3 letras do nome, o CPF completo ou o e-mail completo.',
      'A lista mostra no máximo 100 funcionários por consulta. Use a busca ou os filtros para achar os demais.',
    ]);
    expect([MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO, MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO]).toEqual([
      'Acesso desativado.',
      'Acesso reativado.',
    ]);
    expect([MENSAGEM_FUNCIONARIOS_VAZIO, MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO]).toEqual([
      'Nenhum funcionário encontrado.',
      'Nenhum funcionário encontrado com esses filtros.',
    ]);
  });

  it('clientes: campo, orientação, dica, avisos e vazio', () => {
    expect(MENSAGEM_CLIENTES_BUSCA).toBe('Buscar por CPF completo ou e-mail completo');
    expect(MENSAGEM_CLIENTES_ORIENTACAO).toBe(
      'Busque um cliente pelo CPF completo ou pelo e-mail completo. Os dados aparecem só depois da busca.',
    );
    expect(MENSAGEM_CLIENTES_DICA_BUSCA).toBe('Digite o CPF completo ou o e-mail completo.');
    expect([MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO, MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO]).toEqual([
      'Cliente bloqueado.',
      'Cliente desbloqueado.',
    ]);
    expect(MENSAGEM_CLIENTES_VAZIO).toBe('Nenhum cliente encontrado para esta busca.');
  });

  it('confirmações e nomes acessíveis com a pessoa', () => {
    expect(mensagemFuncionarioConfirmarDesativacao('Marina Souza')).toBe(
      'Desativar o acesso de Marina Souza? A pessoa não consegue mais entrar em até 1 minuto. Nada é apagado. Você pode reativar depois.',
    );
    expect(mensagemClienteConfirmarBloqueio('Ana Lima')).toBe(
      'Bloquear Ana Lima? A pessoa não consegue mais entrar nem recuperar a senha, em até 1 minuto. Reservas e locações já existentes não são canceladas. Você pode desbloquear depois.',
    );
    expect(mensagemFuncionarioAcao('Reativar acesso', 'Rafael Lima')).toBe('Reativar acesso de Rafael Lima');
    expect(mensagemClienteAcao('Bloquear', 'Ana Lima')).toBe('Bloquear cliente Ana Lima');
  });
});

describe('resumo dos vínculos numa linha', () => {
  it('só as contagens maiores que zero, separadas por " · "', () => {
    expect(mensagemVinculosResumo(2, 1, 0)).toBe('2 aprovadas · 1 pendente');
    expect(mensagemVinculosResumo(0, 0, 1)).toBe('1 recusada');
    expect(mensagemVinculosResumo(1, 0, 2)).toBe('1 aprovada · 2 recusadas');
    expect(mensagemVinculosResumo(1, 1, 1)).toBe('1 aprovada · 1 pendente · 1 recusada');
  });

  it('três zeros: null (a tela mostra "Nenhuma locadora")', () => {
    expect(mensagemVinculosResumo(0, 0, 0)).toBeNull();
  });
});

describe('rodapé da paginação de funcionários', () => {
  it('singular só com exatamente um; plural nos demais, inclusive zero', () => {
    expect([mensagemFuncionariosRodapeItens(0), mensagemFuncionariosRodapeItens(1), mensagemFuncionariosRodapeItens(2)]).toEqual([
      'funcionários',
      'funcionário',
      'funcionários',
    ]);
  });
});

describe('concordância das contagens de vínculos', () => {
  it('aprovadas: 1 no singular; zero e os demais no plural', () => {
    expect(mensagemVinculosAprovados(0)).toBe('0 aprovadas');
    expect(mensagemVinculosAprovados(1)).toBe('1 aprovada');
    expect(mensagemVinculosAprovados(2)).toBe('2 aprovadas');
  });

  it('pendentes e recusadas: a mesma regra', () => {
    expect([mensagemVinculosPendentes(0), mensagemVinculosPendentes(1), mensagemVinculosPendentes(3)]).toEqual([
      '0 pendentes',
      '1 pendente',
      '3 pendentes',
    ]);
    expect([mensagemVinculosRecusados(0), mensagemVinculosRecusados(1), mensagemVinculosRecusados(4)]).toEqual([
      '0 recusadas',
      '1 recusada',
      '4 recusadas',
    ]);
  });
});
