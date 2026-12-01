import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';
import { StudioView } from './StudioView';
import { StudioRoleId } from '../../types/care4all';

afterEach(cleanup);

const Harness = () => {
  const [role, setRole] = useState<StudioRoleId>('inscription-expert');
  return <StudioView activeRole={role} onChangeRole={setRole} />;
};

describe('StudioView — inscription Expert, étape 3', () => {
  it('enregistre la spécialité telle que saisie, sans ajout parasite', () => {
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: '3. Profession & affiliation' }));

    const specialty = screen.getByLabelText('Spécialité') as HTMLInputElement;
    fireEvent.change(specialty, { target: { value: 'Pédiatrie' } });
    fireEvent.change(specialty, { target: { value: 'Pédiatrie communautaire' } });
    expect(specialty.value).toBe('Pédiatrie communautaire');

    const years = screen.getByLabelText('Années d’expérience') as HTMLInputElement;
    fireEvent.change(years, { target: { value: '8 ans' } });
    expect(years.value).toBe('8 ans');
    expect(specialty.value).toBe('Pédiatrie communautaire');
  });
});
