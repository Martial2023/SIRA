import { describe, expect, it } from 'vitest';
import { choisirVoix } from './voix';

const v = (name: string, lang = 'fr-FR', localService = true) => ({ name, lang, localService }) as SpeechSynthesisVoice;

describe('choisirVoix : Sira a une voix féminine', () => {
  it('écarte la voix masculine par défaut des Mac et iPhone', () => {
    expect(choisirVoix([v('Thomas'), v('Amélie', 'fr-CA')], 'fr-FR')?.name).toBe('Amélie');
    expect(choisirVoix([v('Microsoft Paul'), v('Microsoft Hortense')], 'fr-FR')?.name).toBe('Microsoft Hortense');
    expect(choisirVoix([v('Daniel', 'en-GB'), v('Samantha', 'en-US')], 'en-US')?.name).toBe('Samantha');
  });
  it('préfère une voix inconnue à une voix masculine connue', () => {
    expect(choisirVoix([v('Thomas'), v('français France')], 'fr-FR')?.name).toBe('français France');
  });
  it('garde une voix de l’appareil avant un service en ligne (texte de santé)', () => {
    expect(choisirVoix([v('Google français', 'fr-FR', false), v('Voix locale')], 'fr-FR')?.name).toBe('Voix locale');
  });
  it('ignore les autres langues', () => {
    expect(choisirVoix([v('Samantha', 'en-US')], 'fr-FR')).toBeUndefined();
  });
});
