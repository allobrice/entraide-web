# entraide-web

Front web de l'app de voisinage Entraide : React 19, TypeScript strict, Vite, React Router, Vitest + Testing Library. Consomme `entraide-api` (contrat : `openapi.yaml` du repo `allobrice/entraide-api`).

## Commandes

| Commande            | Rôle                                                   |
| ------------------- | ------------------------------------------------------ |
| `npm install`       | Dépendances                                            |
| `npm run dev`       | `http://localhost:5180` (API attendue sur `:3000`)     |
| `npm run typecheck` | `tsc --noEmit`                                         |
| `npm test`          | Vitest (jsdom)                                         |
| `npm run build`     | Build de production                                    |

Configuration : copier `.env.example` en `.env.local` (`VITE_API_URL`, `VITE_USER_ID`).

**Fin de chaque tâche : `npm run typecheck && npm test` au vert.**

## Conventions

- `src/api/` : types du contrat (`types.ts`, alignés à la main sur `openapi.yaml`), client `fetch` (`client.ts`), contexte (`ApiContext.tsx`). Toute route ajoutée au client a son type ici et son pendant dans `tests/fakeApi.ts`.
- `src/pages/` : une page par route, déclarée dans `AppRoutes` (`src/App.tsx`).
- Les pages ne font pas de `fetch` direct : elles passent par `useApi()`.
- Tests de pages avec le faux client `tests/fakeApi.ts`, jamais contre une vraie API.
- Pas d'`any`. Exports nommés. Imports relatifs avec l'extension `.ts` / `.tsx`.
- Textes de l'interface en français.
- Travail par branche et pull request ; jamais de push direct sur `main`.
