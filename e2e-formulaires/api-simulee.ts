import { test as base, type Page, type Request, type Route } from '@playwright/test';

/**
 * API NestJS simulée, fidèle aux réponses réelles :
 * - erreurs : `{ statusCode, code?, message }` ;
 * - 202 de « mot de passe oublié » et 204 de réinitialisation : corps VIDE (comme NestJS).
 * Chaque test remplace les réponses qui l'intéressent ; toute requête non prévue répond 404
 * et est consignée dans `nonPrevues` (le test peut vérifier qu'aucune requête inattendue n'est partie).
 */
export type Reponse = { status: number; body?: unknown } | 'coupure';
export type Gestionnaire = (req: Request, url: URL) => Reponse | Promise<Reponse>;

export const UTILISATEUR = {
  id: '00000000-0000-4000-8000-000000000001',
  prenom: 'Aïcha',
  nom: 'Test',
  email: 'aicha@example.org',
  emailVerifie: true,
  roles: ['citoyen'],
  organisations: [] as unknown[],
};
export const ORG = { id: '00000000-0000-4000-8000-0000000000a1', nom: 'ONG Test (fictive)', type: 'ong', statutVerification: 'approuve', role: 'proprietaire' };
export const GESTIONNAIRE = { ...UTILISATEUR, id: '00000000-0000-4000-8000-000000000002', prenom: 'Mariam', email: 'gestion@ong-test.org', roles: ['citoyen', 'membre_organisation'], organisations: [ORG] };

export const erreur = (status: number, code: string | undefined, message: string): Reponse => ({ status, body: { statusCode: status, ...(code ? { code } : {}), message } });
const PAGE_VIDE = { elements: [], total: 0, page: 1, limite: 12, pages: 0 };

export class ApiSimulee {
  /** Clé : « MÉTHODE /chemin » (chemin sans le préfixe /api) ou « MÉTHODE /chemin/* » pour un préfixe. */
  private routes = new Map<string, Gestionnaire>();
  readonly requetes: { methode: string; chemin: string; corps: unknown }[] = [];
  readonly nonPrevues: string[] = [];
  session: typeof UTILISATEUR | null = null;

  constructor() {
    this.sur('GET /moi', () => (this.session ? { status: 200, body: this.session } : erreur(401, undefined, 'Non authentifié')));
    this.sur('GET /public/*', () => ({ status: 200, body: PAGE_VIDE }));
    this.sur('GET /moi/inscriptions', () => ({ status: 200, body: [] }));
    this.sur('POST /auth/deconnexion', () => ({ status: 204 }));
  }

  sur(cle: string, g: Gestionnaire | Reponse) {
    this.routes.set(cle, typeof g === 'function' ? g : () => g);
    return this;
  }

  /** Requêtes envoyées à un chemin donné (méthode facultative). */
  envoyees(chemin: string, methode?: string) {
    return this.requetes.filter((r) => r.chemin === chemin && (!methode || r.methode === methode));
  }

  async installer(page: Page) {
    await page.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
    await page.route('**/api/**', (route) => this.repondre(route));
  }

  private trouver(methode: string, chemin: string): Gestionnaire | undefined {
    const exacte = this.routes.get(`${methode} ${chemin}`);
    if (exacte) return exacte;
    let meilleure: [string, Gestionnaire] | undefined;
    for (const [cle, g] of this.routes) {
      const [m, motif] = cle.split(' ');
      if (m === methode && motif.endsWith('/*') && chemin.startsWith(motif.slice(0, -1)) && (!meilleure || motif.length > meilleure[0].length)) meilleure = [motif, g];
    }
    return meilleure?.[1];
  }

  private async repondre(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const chemin = url.pathname.replace(/^\/api/, '');
    let corps: unknown;
    try {
      corps = req.postDataJSON();
    } catch {
      corps = req.postData();
    }
    this.requetes.push({ methode: req.method(), chemin, corps });
    const g = this.trouver(req.method(), chemin);
    if (!g) {
      this.nonPrevues.push(`${req.method()} ${chemin}`);
      return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ statusCode: 404, message: 'Non simulé' }) });
    }
    const r = await g(req, url);
    if (r === 'coupure') return route.abort('internetdisconnected');
    return route.fulfill({
      status: r.status,
      ...(r.body === undefined ? { body: '' } : { contentType: 'application/json', body: JSON.stringify(r.body) }),
    });
  }
}

export const test = base.extend<{ api: ApiSimulee }>({
  api: async ({ page }, use) => {
    const api = new ApiSimulee();
    await api.installer(page);
    await use(api);
  },
});
export { expect } from '@playwright/test';
