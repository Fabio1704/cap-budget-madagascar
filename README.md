# Cap — budget, dépenses et épargne

Un espace personnel pour suivre l'argent : tableau de bord du mois, transactions
(dépenses et revenus), budgets par catégorie et objectifs d'épargne. Il tourne
sur Freebuff Sites avec la connexion Freebuff et D1 pour les données. Chaque
enregistrement est lié à l'utilisateur connecté. L'interface est en français et
les montants sont en ariary (MGA), stockés en ariary entiers.

## Run it

```sh
bun install
bun run dev        # http://localhost:5173 avec D1 local (Miniflare)
bun run build      # dist/client (assets) + dist/crm/index.js (Worker)
```

Sans compte, l'app crée un espace **mode démo** privé, lié à un cookie du
navigateur : les données sont réelles, enregistrées dans D1, et invisibles pour
les autres visiteurs. Elles sont perdues si le cookie est effacé. Un compte
Freebuff garde les données sur tous les appareils. Un nouvel espace démarre
vide, avec les catégories de départ à 0 Ar. Sur localhost sans
`FREEBUFF_CLIENT_ID`, l'app utilise un utilisateur local. Réglages permet de
tout vider.

## Connect it to Freebuff

1. `sites_create`, puis `sites_add_storage` pour une base D1 nommée `DB`.
2. `sites_enable_auth` (indiquez `http://localhost:5173` comme origine locale
   pendant le développement). Copiez les variables de développement dans
   `.dev.vars` (voir `.dev.vars.example`) pour utiliser un vrai compte.
3. `bun run build`, puis `sites_deploy` avec `deploy.json`.

Si la base manque, l'app le dit clairement au lieu de planter : Réglages montre
ce qui est connecté.

## Where things are

- `src/worker/` est l'API Hono. `db.ts` définit le schéma (créé à la première
  requête), `seed.ts` les catégories de départ à 0 Ar, `auth.ts` l'intégration Freebuff et
  l'utilisateur local, `routes/*` les endpoints (transactions, catégories,
  objectifs, espace et tableau de bord).
- `src/app/` est l'app React. `components/ui.tsx` contient les primitives
  (boutons, champs, dialogues, menus, toasts) ; `pages/*` les écrans ;
  `lib/api.ts` les hooks de données (TanStack Query).
- `src/shared/types.ts` est le contrat entre les deux.
- `src/styles.css` contient les jetons de design. Tout ce qui est arrondi est un
  squircle via `corner-shape` ; les vrais cercles utilisent la classe `round`.

## Backup

L'app n'exporte rien : la copie de la base D1 (comptes, transactions, budgets)
se fait depuis le tableau de bord d'hébergement.

## Mot de passe oublié

`/mot-de-passe-oublie` : la personne donne l'adresse de son compte et reçoit un
e-mail avec un lien valable une heure (`POST /api/auth/forgot`). Le lien revient
sur la même page avec `?token=…`, et `POST /api/auth/reset` remplace le mot de
passe. La base ne garde qu'une empreinte du jeton, le lien ne sert qu'une fois,
et un succès ferme toutes les sessions du compte. La réponse ne dit jamais si
l'adresse existe.

Les e-mails partent par Brevo, ou par Resend si seule la clé Resend est posée.
Dans Sites → Secrets :

- `BREVO_API_KEY` : la clé d'un compte Brevo (gratuit, 300 e-mails par jour).
- `MAIL_FROM` : l'adresse d'envoi, par exemple `Cap <mon.adresse@gmail.com>`.
  Cette adresse doit être vérifiée chez Brevo (Senders → Add a sender) ;
  aucun domaine n'est nécessaire.

Sans clé, la page répond 503 et ne change rien. Un compte Resend gratuit, lui,
n'écrit qu'à l'adresse du propriétaire tant qu'aucun domaine n'est vérifié.

Thème : `src/app/lib/theme.ts` (clair, sombre, système), enregistré dans le
navigateur et appliqué par la classe `dark` sur `<html>` (`src/styles.css`).

## Se connecter avec Google

Bouton « Continuer avec Google » sur `/connexion`. Il faut `GOOGLE_CLIENT_ID` et
`GOOGLE_CLIENT_SECRET` (Google Cloud → Identifiants → ID client OAuth, type
application Web). URI de redirection autorisé : `<site>/api/auth/google/callback`,
pour la production et pour l'aperçu.

Le compte est retrouvé par l'adresse confirmée par Google, ou créé sans mot de
passe (une valeur aléatoire), donc seul Google peut l'ouvrir ensuite.

## Security notes

Chaque route `/api/*` exige un utilisateur connecté et filtre par `owner_sub`.
Les mutations doivent être same-origin (`isSameOriginRequest`). Les réponses
personnelles sont `Cache-Control: private, no-store`.

## Brouillon de bienvenue Brew

`scripts/brew-welcome-draft.ts` est un client MCP minimal vers
`https://brew.new/api/mcp` (API par clé : `Authorization: Bearer`). Il lit
`BREW_API_KEY` (Brew → Settings → API, à poser dans `.env`), liste les outils et
la portée de la connexion, attend que la marque soit prête, crée **un** brouillon
d'e-mail de bienvenue avec `create_email`, suit la génération avec `get_email`
et affiche le lien de relecture Brew. Rien n'est envoyé, publié ni programmé.

```sh
bun run brew:draft   # BREW_BRAND_ID=... pour choisir la marque
```
