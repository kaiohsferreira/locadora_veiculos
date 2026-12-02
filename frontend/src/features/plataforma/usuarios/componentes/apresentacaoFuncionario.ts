import { juntarPartes } from '@/features/plataforma/compartilhado/apresentacao';

/** Segunda linha da célula Funcionário: "{matrícula} · {e-mail}" (sem e-mail, só a matrícula). */
export function linhaMatriculaEmail(matricula: string, email: string | null): string {
  return juntarPartes([matricula, email]);
}
