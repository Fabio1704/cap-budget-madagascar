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
Freebuff garde les données sur tous les appareils et reçoit un jeu d'exemple.
Sur localhost sans `FREEBUFF_CLIENT_ID`, l'app utilise un utilisateur local.
Réglages permet de charger des données d'exemple ou de tout vider.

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
  requête), `seed.ts` les données d'exemple, `auth.ts` l'intégration Freebuff et
  l'utilisateur local, `routes/*` les endpoints (transactions, catégories,
  objectifs, espace et tableau de bord).
- `src/app/` est l'app React. `components/ui.tsx` contient les primitives
  (boutons, champs, dialogues, menus, toasts) ; `pages/*` les écrans ;
  `lib/api.ts` les hooks de données (TanStack Query).
- `src/shared/types.ts` est le contrat entre les deux.
- `src/styles.css` contient les jetons de design. Tout ce qui est arrondi est un
  squircle via `corner-shape` ; les vrais cercles utilisent la classe `round`.

## Backup

Réglages → **Sauvegarder mes données** downloads one JSON file for the space
that is signed in (`GET /api/export`). It holds the workspace name, the
categories (with their budgets), the transactions and the goals, plus the
account e-mail. It never holds a password hash or a session token, so the file
is safe to keep in a cloud drive.

The file is plain JSON: open it in any editor to read it. The app has no
importer yet, so the file is a copy, not a restore button. A full copy of the
database (every account, password hashes included) comes from the hosting
dashboard, not from the app.

## Security notes

Chaque route `/api/*` exige un utilisateur connecté et filtre par `owner_sub`.
Les mutations doivent être same-origin (`isSameOriginRequest`). Les réponses
personnelles sont `Cache-Control: private, no-store`.
