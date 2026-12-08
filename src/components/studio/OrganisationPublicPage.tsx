import React from 'react';
import { motion } from 'motion/react';
import { BadgeCheck, Calendar, Globe, ImageIcon, Mail, MapPin, Phone, PlayCircle, Plus, Newspaper } from 'lucide-react';
import { COULEURS_ACCENT, OrganisationPublique } from '../../api/studio/contrats';
import { theme } from '../../theme/theme';

const p = theme.palette;

interface Props {
  organisation: OrganisationPublique;
  /** Largeur simulée de l'aperçu (éditeur) ; sur la PWA, la page s'adapte seule. */
  format?: 'mobile' | 'desktop';
  /** Aperçu dans Studio : le bouton « Suivre » est inactif. */
  apercu?: boolean;
}

const Vide: React.FC<{ texte: string }> = ({ texte }) => (
  <p className="text-sm italic" style={{ color: p.muted }}>{texte}</p>
);

const Section: React.FC<{ titre: string; icon: typeof Calendar; children: React.ReactNode }> = ({ titre, icon: Icon, children }) => (
  <section className="space-y-3">
    <h3 className="flex items-center gap-2 font-display font-bold text-lg">
      <Icon className="w-5 h-5" style={{ color: p.primary }} aria-hidden="true" />
      {titre}
    </h3>
    {children}
  </section>
);

/**
 * Page publique d'une organisation, telle qu'elle apparaîtra dans la PWA Care4All.
 * N'affiche que les données du contrat `OrganisationPublique` (contenus approuvés, contacts publics) :
 * aucun justificatif ni donnée privée. Le badge « Vérifiée » dépend uniquement de `verifiee` (backend).
 */
export const OrganisationPublicPage: React.FC<Props> = ({ organisation, format = 'desktop', apercu = false }) => {
  const { contenu } = organisation;
  const accent = COULEURS_ACCENT[contenu.identite.couleurAccent];
  const mobile = format === 'mobile';
  const nom = contenu.identite.nomPublic || 'Nom de l’organisation';

  return (
    <article className="bg-white" style={{ color: p.ink }}>
      {/* Bannière */}
      <div className={`relative ${mobile ? 'h-28' : 'h-44'} overflow-hidden`} style={{ backgroundColor: contenu.identite.banniere ? undefined : accent }}>
        {contenu.identite.banniere ? (
          <img src={contenu.identite.banniere.url} alt={contenu.identite.banniere.alt} className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-white/80 text-sm font-semibold gap-2">
            <ImageIcon className="w-5 h-5" aria-hidden="true" /> Bannière
          </div>
        )}
      </div>

      <div className={mobile ? 'px-4 pb-6' : 'px-8 pb-8'}>
        {/* Logo + identité */}
        {/* Seul le logo chevauche la bannière ; le nom reste toujours sous la bannière */}
        <div className={`flex ${mobile ? 'flex-col items-start' : 'items-end'} gap-4`}>
          <div
            className={`relative z-10 -mt-10 ${mobile ? 'w-20 h-20' : 'w-24 h-24'} rounded-2xl border-4 border-white bg-white overflow-hidden flex items-center justify-center shadow-md shrink-0`}
            style={{ backgroundColor: contenu.identite.logo ? '#FFFFFF' : p.tintViolet }}
          >
            {contenu.identite.logo ? (
              <img src={contenu.identite.logo.url} alt={contenu.identite.logo.alt} className="w-full h-full object-contain" />
            ) : (
              <span className="font-display font-extrabold text-2xl" style={{ color: p.primary }}>{nom.charAt(0)}</span>
            )}
          </div>
          <div className="flex-1 min-w-0 pt-2">
            <h2 className={`font-display font-extrabold ${mobile ? 'text-xl' : 'text-2xl'} leading-tight flex flex-wrap items-center gap-2`}>
              <span className="break-words">{nom}</span>
              {organisation.verifiee && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full" style={{ backgroundColor: p.tintTurquoise }}>
                  <BadgeCheck className="w-4 h-4" style={{ color: p.ink }} aria-hidden="true" /> Vérifiée
                </span>
              )}
            </h2>
            {contenu.identite.accroche && <p className="mt-1 text-sm" style={{ color: p.muted }}>{contenu.identite.accroche}</p>}
            {(contenu.localisation.ville || contenu.localisation.pays) && (
              <p className="mt-1 text-sm flex items-center gap-1" style={{ color: p.muted }}>
                <MapPin className="w-4 h-4" aria-hidden="true" />
                {[contenu.localisation.ville, contenu.localisation.pays].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
          <motion.button
            type="button"
            disabled={apercu}
            whileTap={apercu ? undefined : { scale: 0.96 }}
            title={apercu ? 'Inactif dans l’aperçu' : undefined}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-70"
            style={{ backgroundColor: p.primary }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Suivre
          </motion.button>
        </div>

        <div className={`mt-6 grid gap-6 ${mobile ? '' : 'grid-cols-3'}`}>
          <div className={`space-y-6 ${mobile ? '' : 'col-span-2'}`}>
            <section className="space-y-2">
              <h3 className="font-display font-bold text-lg">Mission</h3>
              {contenu.presentation.mission ? <p className="text-[0.95rem] leading-relaxed">{contenu.presentation.mission}</p> : <Vide texte="Mission non renseignée." />}
            </section>
            {contenu.presentation.domaines.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Domaines d’action">
                {contenu.presentation.domaines.map((d) => (
                  <li key={d} className="text-sm font-semibold px-3 py-1 rounded-full" style={{ backgroundColor: p.tintViolet, color: p.primary }}>{d}</li>
                ))}
              </ul>
            )}
            <section className="space-y-2">
              <h3 className="font-display font-bold text-lg">Présentation</h3>
              {contenu.presentation.description ? <p className="text-[0.95rem] leading-relaxed whitespace-pre-line">{contenu.presentation.description}</p> : <Vide texte="Présentation non renseignée." />}
            </section>
            <Section titre="Campagnes" icon={Calendar}>
              {organisation.campagnes.length ? (
                <ul className="space-y-2">{organisation.campagnes.map((c) => <li key={c.id} className="p-3 rounded-xl border" style={{ borderColor: p.border }}>{c.titre}</li>)}</ul>
              ) : (
                <Vide texte="Aucune campagne publiée pour le moment." />
              )}
            </Section>
            <Section titre="Publications" icon={Newspaper}>
              {organisation.publications.length ? (
                <ul className="space-y-2">{organisation.publications.map((x) => <li key={x.id}>{x.titre}</li>)}</ul>
              ) : (
                <Vide texte="Aucune publication pour le moment." />
              )}
            </Section>
            <Section titre="Lives & vidéos" icon={PlayCircle}>
              {organisation.lives.length ? (
                <ul className="space-y-2">{organisation.lives.map((x) => <li key={x.id}>{x.titre}</li>)}</ul>
              ) : (
                <Vide texte="Aucun live ni vidéo pour le moment." />
              )}
            </Section>
            <Section titre="Galerie" icon={ImageIcon}>
              {contenu.galerie.length ? (
                <div className="grid grid-cols-3 gap-2">
                  {contenu.galerie.map((m) => (
                    <img key={m.id} src={m.url} alt={m.alt} className="aspect-square w-full object-cover rounded-xl" />
                  ))}
                </div>
              ) : (
                <Vide texte="Aucune image pour le moment." />
              )}
            </Section>
          </div>

          <aside className="space-y-3">
            <div className="p-4 rounded-2xl space-y-2" style={{ backgroundColor: p.bg }}>
              <h3 className="font-display font-bold">Contacts professionnels</h3>
              {contenu.contacts.email || contenu.contacts.telephone || contenu.contacts.siteWeb ? (
                <ul className="space-y-1.5 text-sm break-all">
                  {contenu.contacts.email && <li className="flex items-center gap-2"><Mail className="w-4 h-4 shrink-0" style={{ color: p.primary }} />{contenu.contacts.email}</li>}
                  {contenu.contacts.telephone && <li className="flex items-center gap-2"><Phone className="w-4 h-4 shrink-0" style={{ color: p.primary }} />{contenu.contacts.telephone}</li>}
                  {contenu.contacts.siteWeb && <li className="flex items-center gap-2"><Globe className="w-4 h-4 shrink-0" style={{ color: p.primary }} />{contenu.contacts.siteWeb}</li>}
                </ul>
              ) : (
                <Vide texte="Aucun contact public." />
              )}
            </div>
            {contenu.localisation.zonesAction.length > 0 && (
              <div className="p-4 rounded-2xl space-y-2" style={{ backgroundColor: p.bg }}>
                <h3 className="font-display font-bold">Zones d’action</h3>
                <p className="text-sm">{contenu.localisation.zonesAction.join(', ')}</p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </article>
  );
};
