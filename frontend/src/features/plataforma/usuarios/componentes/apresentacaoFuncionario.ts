import { juntarPartes } from '@/features/plataforma/compartilhado/apresentacao';

/**
 * Segunda linha da célula Funcionário: "{matrícula}, {e-mail}" (sem e-mail, só a matrícula). Vírgula, e não o ponto do meio:
 * o protótipo não usa "·" em rótulos nem em dados (11/12/2026).
 */
export function linhaMatriculaEmail(matricula: string, email: string | null): string {
  return juntarPartes([matricula, email], ', ');
}
