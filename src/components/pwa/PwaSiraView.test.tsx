import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PwaSiraView } from './PwaSiraView';

afterEach(cleanup);

const setup = () => {
  const onConfirm = vi.fn();
  const onOpenTab = vi.fn();
  render(
    <MemoryRouter>
      <PwaSiraView
        siraPortraitUrl={null}
        onConfirmActivityRegistration={onConfirm}
        onOpenTab={onOpenTab}
      />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Passer' }));
  return { onConfirm, onOpenTab };
};

const send = (text: string) => {
  fireEvent.change(screen.getByLabelText('Message pour Sira'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /envoyer/i }));
};

describe('PwaSiraView — agent de santé Sira (réponses pas encore actives)', () => {
  it('présente Sira comme l’agent de santé de Care4All', () => {
    setup();
    expect(screen.getByText('Agent de santé Sira de Care4All')).toBeTruthy();
  });

  // Cas qui produisaient auparavant une réponse inadaptée via le routage par mots-clés
  it.each([
    'Je subis une sextorsion à Cotonou',
    'Je suis en dépression',
    'J’ai besoin d’une aide médicale urgente',
    'Où donner mon sang ?',
  ])('ne génère aucune réponse ni action pour « %s »', (message) => {
    const { onConfirm } = setup();
    send(message);

    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.getByText(/votre message n’a été ni envoyé ni enregistré/)).toBeTruthy();
    expect(screen.queryByText(/collecte/i)).toBeNull();
    expect(screen.queryByText(/Récapitulatif avant action/)).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('oriente vers les rubriques disponibles', () => {
    const { onOpenTab } = setup();
    send('Bonjour');
    fireEvent.click(screen.getAllByRole('button', { name: 'Aide & Protection' })[0]);
    expect(onOpenTab).toHaveBeenCalledWith('protection');
  });

  it('n’envoie rien quand le message est vide', () => {
    setup();
    send('   ');
    expect(screen.queryByText(/ni envoyé ni enregistré/)).toBeNull();
  });

  it('désactive le micro tant que Sira n’est pas connectée', () => {
    setup();
    const mic = screen.getByRole('button', { name: /micro/i }) as HTMLButtonElement;
    expect(mic.disabled).toBe(true);
  });
});
