import { describe, expect, it } from 'vitest';
import { linhaMatriculaEmail } from './apresentacaoFuncionario';

describe('segunda linha da célula Funcionário', () => {
  it('"{matrícula}, {e-mail}"; sem e-mail, só a matrícula, sem vírgula sobrando', () => {
    expect(linhaMatriculaEmail('0007', 'marina@locadora.example')).toBe('0007, marina@locadora.example');
    expect(linhaMatriculaEmail('0007', null)).toBe('0007');
    expect(linhaMatriculaEmail('0007', '   ')).toBe('0007');
  });
});
