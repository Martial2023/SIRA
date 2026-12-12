import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, BadgeCheck, BookOpen, Clock, Heart, Layers, Lightbulb, PlayCircle, ShieldCheck } from 'lucide-react';
import { ContenuCarte, ContenuDetaille, contenusApi } from '../../../api/contenus';
import { THEMES_SANTE } from '../../../theme/themes-sante';
import { ServiceNonConnecteError } from '../../../lib/auth';
import { CompositionPictos } from '../../ui/Illustration';
import { useToast } from '../../ui/Superpositions';
import { iconHover, liftable } from '../../motion/primitives';

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export const libelleType = (c: ContenuCarte) =>
  c.type === 'capsule' ? `Capsule • ${c.nbDiapositives ?? (c as Partial<ContenuDetaille>).diapositives?.length ?? 0} diapositives` : c.type === 'video' ? 'Vidéo' : 'Article';

/** Illustration de thème (composition originale tant que les illustrations officielles ne sont pas fournies). */
export const IllustrationTheme: React.FC<{ c: ContenuCarte; className?: string }> = ({ c, className = '' }) => {
  const t = THEMES_SANTE[c.themeId];
  return (
    <div className={className}>
      <CompositionPictos principale={t.icone} satellites={[c.type === 'article' ? BookOpen : Layers, Lightbulb]} accent="#673AB7" pastilles={['#F5C84B', '#FFFFFF']} />
    </div>
  );
};

/** Bandeau de fiabilité : relecture réelle (serveur) ou avertissement de démonstration. */
export const BandeauFiabilite: React.FC<{ c: ContenuCarte; demonstration: boolean }> = ({ c, demonstration }) =>
  c.relecture ? (
    <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#DDF5F2] text-[0.9375rem]">
      <BadgeCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#25232B]" aria-hidden="true" />
      <p>
        <strong>Contenu relu</strong> par {c.relecture.par}, {c.relecture.fonction}, le {formatDate(c.relecture.le)}.
      </p>
    </div>
  ) : c.phaseTest ? (
    <div role="note" className="flex items-start gap-3 p-4 rounded-2xl border border-[#F39924] bg-[#FFF0DA] text-[0.9375rem]">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#25232B]" aria-hidden="true" />
      <p>
        <strong>En cours de relecture médicale.</strong> Ce contenu a été rédigé par l’équipe Care4All à partir des
        sources officielles citées en bas de page ; il n’a pas encore été validé par un professionnel de santé. Il ne
        remplace pas l’avis d’un soignant.
      </p>
    </div>
  ) : demonstration ? (
    <div role="note" className="flex items-start gap-3 p-4 rounded-2xl border border-[#F39924] bg-[#FFF0DA] text-[0.9375rem]">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#25232B]" aria-hidden="true" />
      <p>
        <strong>Contenu de démonstration, non relu par un professionnel de santé.</strong> Il sert uniquement à présenter
        l’interface et ne doit pas être utilisé comme information médicale.
      </p>
    </div>
  ) : null;

/**
 * Favoris : réservés aux comptes connectés. L'état ne change qu'après la confirmation du serveur ;
 * sans service connecté, un message l'explique et rien n'est enregistré.
 */
export function useFavoris() {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [enCours, setEnCours] = useState<string | null>(null);
  const toast = useToast();
  useEffect(() => {
    contenusApi.favoris().then((l) => setIds(new Set(l))).catch(() => undefined);
  }, []);
  const basculer = async (c: ContenuCarte) => {
    const estFavori = ids.has(c.id);
    setEnCours(c.id);
    try {
      if (estFavori) await contenusApi.retirerFavori(c.id);
      else await contenusApi.ajouterFavori(c.id);
      setIds((s) => {
        const n = new Set(s);
        if (estFavori) n.delete(c.id);
        else n.add(c.id);
        return n;
      });
      toast('succes', estFavori ? 'Retiré de vos favoris.' : 'Ajouté à vos favoris.');
    } catch (e) {
      toast('erreur', e instanceof ServiceNonConnecteError ? 'Les favoris seront disponibles avec votre compte, quand le service sera connecté. Rien n’a été enregistré.' : 'Impossible de modifier vos favoris. Réessayez.');
    } finally {
      setEnCours(null);
    }
  };
  return { estFavori: (id: string) => ids.has(id), basculer, enCours };
}

export const BoutonFavori: React.FC<{ actif: boolean; chargement: boolean; onClick: () => void; titre: string; variante?: 'icone' | 'large' }> = ({ actif, chargement, onClick, titre, variante = 'icone' }) => (
  <motion.button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    disabled={chargement}
    whileTap={{ scale: 0.88 }}
    aria-pressed={actif}
    aria-label={`${actif ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${titre}`}
    className={
      variante === 'icone'
        ? 'inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/90 border border-[#E6DFD3] disabled:opacity-60'
        : 'inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-white border border-[#E6DFD3] font-semibold disabled:opacity-60'
    }
  >
    <Heart className={`w-5 h-5 ${actif ? 'fill-[#E94E91] text-[#E94E91]' : 'text-[#25232B]'}`} aria-hidden="true" />
    {variante === 'large' && (actif ? 'Dans vos favoris' : 'Ajouter aux favoris')}
  </motion.button>
);

/** Carte de contenu de la bibliothèque (style « ticket » coloré). */
export const CarteContenu: React.FC<{ c: ContenuCarte; onOuvrir: () => void; favori: ReturnType<typeof useFavoris>; demonstration: boolean; grande?: boolean }> = ({ c, onOuvrir, favori, demonstration, grande }) => {
  const t = THEMES_SANTE[c.themeId];
  const Icone = c.type === 'video' ? PlayCircle : t.icone;
  return (
    <motion.article {...liftable} className="relative h-full rounded-[1.75rem] overflow-hidden bg-white border border-[#E6DFD3] flex flex-col">
      <button type="button" onClick={onOuvrir} className="text-left flex-1 flex flex-col focus-visible:outline-offset-[-3px]" aria-label={`${c.titre} — ${libelleType(c)}, ${c.duree} minutes`}>
        <span className={`relative flex items-center justify-center ${grande ? 'h-44 sm:h-56' : 'h-32'}`} style={{ backgroundColor: t.fond }}>
          <span aria-hidden="true" className="absolute -right-8 -bottom-10 w-40 h-40 rounded-full" style={{ backgroundColor: t.plein, opacity: 0.25 }} />
          <motion.span variants={iconHover} className="relative inline-flex">
            <Icone className={grande ? 'w-20 h-20' : 'w-14 h-14'} strokeWidth={1.25} style={{ color: '#25232B' }} aria-hidden="true" />
          </motion.span>
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[0.8125rem] font-bold">{t.court}</span>
        </span>
        <span className="p-5 flex-1 flex flex-col gap-2">
          <span className="text-[0.8125rem] font-bold uppercase tracking-wider text-[#625C6B]">{libelleType(c)}</span>
          <span className={`font-display font-bold leading-snug ${grande ? 'text-xl sm:text-2xl' : 'text-lg'}`}>{c.titre}</span>
          <span className="text-[0.9375rem] text-[#625C6B] leading-relaxed">{c.resume}</span>
          <span className="mt-auto pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-[#625C6B]">
            <span className="inline-flex items-center gap-1"><Clock className="w-4 h-4" aria-hidden="true" /> {c.duree} min</span>
            <span>Mis à jour le {formatDate(c.misAJourLe)}</span>
          </span>
          {c.relecture ? (
            <span className="inline-flex items-center gap-1 text-sm font-semibold"><ShieldCheck className="w-4 h-4 text-[#16B5B5]" aria-hidden="true" /> Relu par un professionnel</span>
          ) : c.phaseTest ? (
            <span className="inline-flex self-start items-center rounded-full bg-[#FFF0DA] px-2.5 py-1 text-[0.8125rem] font-bold">En cours de relecture médicale</span>
          ) : demonstration ? (
            <span className="inline-flex self-start items-center rounded-full bg-[#FFF0DA] px-2.5 py-1 text-[0.8125rem] font-bold">Démonstration • non relu</span>
          ) : null}
        </span>
      </button>
      <span className="absolute top-3 right-3">
        <BoutonFavori actif={favori.estFavori(c.id)} chargement={favori.enCours === c.id} onClick={() => favori.basculer(c)} titre={c.titre} />
      </span>
    </motion.article>
  );
};
