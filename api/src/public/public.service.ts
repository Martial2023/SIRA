import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CampagneDetail, CampagneResume, ContenuDetaille, ContenuResume, FicheOrganisation, LIENS_PWA, PageResultats, ResultatRecherche, ActeurResume } from '../contrats/public.contrats';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';
import { AnnuaireDto, CampagnesDto, ContenusDto, RechercheDto } from './requetes.dto';
import { page, vueActeur, vueCampagne, vueCampagneDetail, vueContenu, vueContenuDetaille, vueFiche } from './vues';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const insensible = (valeur: string) => ({ contains: valeur, mode: 'insensitive' as const });

/**
 * Règles de visibilité publiques — définies UNE fois ici et utilisées partout :
 * - organisation : Studio approuvée par la modération, OU référence publique au statut éditorial « publié »,
 *   OU (hors production) fiche de démonstration publiée ; dans tous les cas avec une page publiée ;
 * - campagne : publiée ET organisateur visible (Studio approuvé ou référence publique publiée) ;
 *   par défaut, uniquement celles qui ne sont pas terminées ;
 * - contenu : publié, donc relu (contrainte en base) — sauf « phase de test » (publié avant relecture,
 *   sources obligatoires), JAMAIS servi en production.
 */
export const organisateurVisible = (environnement = process.env.NODE_ENV): Prisma.OrganisationWhereInput => ({
  OR: [
    { origineProfil: 'studio', statutVerification: 'approuve' },
    { origineProfil: 'reference_publique', statutEditorial: 'publie' },
    // Fiches FICTIVES de démonstration : jamais servies en production (comme les contenus « phase de test »).
    ...(environnement === 'production' ? [] : [{ origineProfil: 'demonstration' as const, statutEditorial: 'publie' as const }]),
  ],
});
const ORGANISATEUR_VISIBLE = organisateurVisible();
export const ORGANISATION_VISIBLE: Prisma.OrganisationWhereInput = {
  AND: [ORGANISATEUR_VISIBLE, { page: { is: { publieLe: { not: null } } } }],
};
export const CAMPAGNE_VISIBLE: Prisma.CampagneWhereInput = {
  statut: 'publie',
  organisation: { is: ORGANISATEUR_VISIBLE },
};
export const contenuVisible = (environnement = process.env.NODE_ENV): Prisma.ContenuWhereInput =>
  environnement === 'production' ? { statut: 'publie', phaseTest: false } : { statut: 'publie' };
export const CONTENU_VISIBLE: Prisma.ContenuWhereInput = contenuVisible();

/** Campagne + organisateur + nombre de places occupées (jamais l'identité des inscrits). */
export const INCLURE_CAMPAGNE = {
  organisation: { select: { id: true, slug: true, nom: true, type: true, statutVerification: true, origineProfil: true } },
  _count: { select: { inscriptions: { where: { statut: { in: ['confirmee', 'presente'] } } } } },
} satisfies Prisma.CampagneInclude;

/** Durée pendant laquelle une campagne signalée sans date de fin publiée reste affichée après son début. */
export const DUREE_SIGNALEE_SANS_FIN_JOURS = 31;

/** Campagnes non terminées à l'instant `maintenant`. */
export const nonTerminee = (maintenant: Date): Prisma.CampagneWhereInput => ({
  OR: [
    { fin: { gte: maintenant } },
    { fin: null, debut: { gte: new Date(maintenant.getTime() - 24 * 3600_000) } },
    // Campagne signalée dont l'organisateur n'a pas publié de date de fin : affichée un mois après son début.
    { fin: null, sourceUrl: { not: null }, debut: { gte: new Date(maintenant.getTime() - DUREE_SIGNALEE_SANS_FIN_JOURS * 24 * 3600_000) } },
  ],
});

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------------------------------------------------------------- Annuaire */

  async annuaire(f: AnnuaireDto): Promise<PageResultats<ActeurResume>> {
    const where: Prisma.OrganisationWhereInput = {
      AND: [
        ORGANISATION_VISIBLE,
        f.type ? { type: f.type } : {},
        f.ville ? { ville: { equals: f.ville, mode: 'insensitive' } } : {},
        f.pays ? { pays: { equals: f.pays, mode: 'insensitive' } } : {},
        f.domaine ? { domaines: { has: f.domaine } } : {},
        f.en_avant ? { enAvant: true } : {},
        f.q ? { OR: [{ nom: insensible(f.q) }, { specialite: insensible(f.q) }, { domaines: { has: f.q } }, { services: { has: f.q } }] } : {},
      ],
    };
    const [total, orgs] = await this.prisma.$transaction([
      this.prisma.organisation.count({ where }),
      this.prisma.organisation.findMany({
        where,
        include: { page: { select: { contenuPublie: true, publieLe: true } } },
        orderBy: [{ enAvant: 'desc' }, { nom: 'asc' }],
        skip: (f.page - 1) * f.limite,
        take: f.limite,
      }),
    ]);
    return page(orgs.map(vueActeur), total, f.page, f.limite);
  }

  async organisation(slug: string): Promise<FicheOrganisation> {
    const org = await this.prisma.organisation.findFirst({
      where: { AND: [ORGANISATION_VISIBLE, { slug }] },
      include: { page: { select: { contenuPublie: true, publieLe: true } } },
    });
    if (!org) throw erreurApi(404, 'INTROUVABLE', 'Fiche introuvable.');
    const campagnes = await this.prisma.campagne.findMany({
      where: { AND: [CAMPAGNE_VISIBLE, nonTerminee(new Date()), { organisationId: org.id }] },
      include: INCLURE_CAMPAGNE,
      orderBy: { debut: 'asc' },
      take: 6,
    });
    return vueFiche(org, campagnes.map(vueCampagne));
  }

  /* ---------------------------------------------------------------- Campagnes */

  async campagnes(f: CampagnesDto): Promise<PageResultats<CampagneResume>> {
    const maintenant = new Date();
    const where: Prisma.CampagneWhereInput = {
      AND: [
        CAMPAGNE_VISIBLE,
        f.du ? { OR: [{ fin: { gte: new Date(f.du) } }, { fin: null, debut: { gte: new Date(f.du) } }] } : nonTerminee(maintenant),
        f.au ? { debut: { lte: new Date(f.au) } } : {},
        f.type ? { type: f.type } : {},
        f.theme ? { theme: f.theme } : {},
        f.ville ? { ville: { equals: f.ville, mode: 'insensitive' } } : {},
        f.organisation ? { organisation: { is: { slug: f.organisation } } } : {},
        f.q ? { OR: [{ titre: insensible(f.q) }, { description: insensible(f.q) }, { lieu: insensible(f.q) }] } : {},
      ],
    };
    if (f.du && f.au && new Date(f.au) < new Date(f.du)) throw erreurApi(400, 'VALIDATION', 'La date « au » doit suivre la date « du ».');
    const [total, liste] = await this.prisma.$transaction([
      this.prisma.campagne.count({ where }),
      this.prisma.campagne.findMany({ where, include: INCLURE_CAMPAGNE, orderBy: [{ debut: 'asc' }, { titre: 'asc' }], skip: (f.page - 1) * f.limite, take: f.limite }),
    ]);
    return page(liste.map(vueCampagne), total, f.page, f.limite);
  }

  async campagne(idOuSlug: string): Promise<CampagneDetail> {
    const c = await this.prisma.campagne.findFirst({
      where: { AND: [CAMPAGNE_VISIBLE, UUID.test(idOuSlug) ? { id: idOuSlug } : { slug: idOuSlug }] },
      include: INCLURE_CAMPAGNE,
    });
    if (!c) throw erreurApi(404, 'INTROUVABLE', 'Campagne introuvable.');
    return vueCampagneDetail(c);
  }

  /* ---------------------------------------------------------------- Contenus */

  async contenus(f: ContenusDto): Promise<PageResultats<ContenuResume>> {
    const where: Prisma.ContenuWhereInput = {
      AND: [
        CONTENU_VISIBLE,
        f.theme ? { theme: f.theme } : {},
        f.type ? { type: f.type } : {},
        f.une ? { enUne: true } : {},
        f.q ? { OR: [{ titre: insensible(f.q) }, { resume: insensible(f.q) }, { motsCles: { has: f.q.toLowerCase() } }] } : {},
      ],
    };
    const orderBy: Prisma.ContenuOrderByWithRelationInput[] = f.tri === 'titre' ? [{ titre: 'asc' }] : [{ publieLe: 'desc' }, { titre: 'asc' }];
    const [total, liste] = await this.prisma.$transaction([
      this.prisma.contenu.count({ where }),
      this.prisma.contenu.findMany({ where, orderBy, skip: (f.page - 1) * f.limite, take: f.limite }),
    ]);
    return page(liste.map(vueContenu), total, f.page, f.limite);
  }

  async contenu(slug: string): Promise<ContenuDetaille> {
    const c = await this.prisma.contenu.findFirst({ where: { AND: [CONTENU_VISIBLE, { slug }] } });
    if (!c) throw erreurApi(404, 'INTROUVABLE', 'Contenu introuvable.');
    return vueContenuDetaille(c);
  }

  /* ---------------------------------------------------------------- Recherche unifiée (préparation Sira) */

  async recherche(f: RechercheDto): Promise<ResultatRecherche[]> {
    const types = new Set(f.types?.length ? f.types : ['organisation', 'professionnel', 'structure', 'campagne', 'contenu']);
    const typesOrg = (['organisation', 'professionnel', 'structure'] as const).filter((t) => types.has(t));
    const versType = { organisation: 'ong', professionnel: 'expert', structure: 'structure' } as const;
    const resultats: ResultatRecherche[] = [];

    if (typesOrg.length) {
      const orgs = await this.annuaire(Object.assign(new AnnuaireDto(), { q: f.q, ville: f.ville, limite: f.limite * typesOrg.length, page: 1 }));
      for (const o of orgs.elements) {
        const kind = typesOrg.find((t) => versType[t] === o.type);
        if (kind) resultats.push({ kind, id: o.id, slug: o.slug, titre: o.nom, resume: o.accroche || o.specialite, ...(o.ville ? { ville: o.ville } : {}), lien: LIENS_PWA.organisation(o.slug) });
      }
    }
    if (types.has('campagne')) {
      const camps = await this.campagnes(Object.assign(new CampagnesDto(), { q: f.q, ville: f.ville, limite: f.limite, page: 1 }));
      for (const c of camps.elements) {
        resultats.push({ kind: 'campagne', id: c.id, slug: c.slug, titre: c.titre, resume: `${c.organisateur.nom} — ${c.lieu}`, ville: c.ville, themeId: c.themeId, debut: c.debut, ...(c.fin ? { fin: c.fin } : {}), lien: LIENS_PWA.campagne(c.slug) });
      }
    }
    if (types.has('contenu')) {
      const conts = await this.contenus(Object.assign(new ContenusDto(), { q: f.q, limite: f.limite, page: 1 }));
      for (const c of conts.elements) resultats.push({ kind: 'contenu', id: c.id, slug: c.slug, titre: c.titre, resume: c.resume, themeId: c.themeId, lien: LIENS_PWA.contenu(c.slug) });
    }
    return resultats;
  }
}
