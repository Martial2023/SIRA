import { Brain, Droplets, HeartHandshake, HeartPulse, Microscope, ShieldCheck, Sprout, Bug, type LucideIcon } from 'lucide-react';
import { ThemeId } from '../api/contenus';

/**
 * Thèmes de Santé & Conseils : chaque thème a sa teinte (fond pastel + aplat) et son pictogramme.
 * Teintes prises dans la palette officielle ; texte toujours #25232B sauf sur violet.
 */
export const THEMES_SANTE: Record<ThemeId, { label: string; court: string; icone: LucideIcon; fond: string; plein: string; encre: string }> = {
  puberte: { label: 'Puberté & croissance', court: 'Puberté', icone: Sprout, fond: '#FDF3D6', plein: '#F5C84B', encre: '#25232B' },
  'sante-sexuelle': { label: 'Santé sexuelle & reproductive', court: 'Santé sexuelle', icone: HeartPulse, fond: '#DDF5F2', plein: '#16B5B5', encre: '#25232B' },
  'ist-vih': { label: 'IST & VIH', court: 'IST & VIH', icone: Microscope, fond: '#F2ECFA', plein: '#673AB7', encre: '#FFFFFF' },
  paludisme: { label: 'Paludisme', court: 'Paludisme', icone: Bug, fond: '#FFF0DA', plein: '#F39924', encre: '#25232B' },
  'sante-mentale': { label: 'Santé mentale', court: 'Santé mentale', icone: Brain, fond: '#F2ECFA', plein: '#673AB7', encre: '#FFFFFF' },
  'don-de-sang': { label: 'Don de sang', court: 'Don de sang', icone: Droplets, fond: '#FCE5EF', plein: '#E94E91', encre: '#25232B' },
  prevention: { label: 'Prévention', court: 'Prévention', icone: ShieldCheck, fond: '#DDF5F2', plein: '#16B5B5', encre: '#25232B' },
  vbg: { label: 'Violences & sextorsion', court: 'VBG & sextorsion', icone: HeartHandshake, fond: '#FCE5EF', plein: '#E94E91', encre: '#25232B' },
};

export const ORDRE_THEMES: ThemeId[] = ['puberte', 'sante-sexuelle', 'ist-vih', 'paludisme', 'sante-mentale', 'don-de-sang', 'prevention', 'vbg'];
