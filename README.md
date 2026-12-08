# Infinite Calc

Une calculatrice qui évalue des expressions sur des entiers de taille illimitée, écrite en deux versions. Elle gère n'importe quel nombre d'opérations (`+`, `-`, `*`, `/`, `%`, `^`), les priorités habituelles, les parenthèses et le moins unaire.

| Dossier | Version | Technologies |
| --- | --- | --- |
| [`cli/`](cli) | Ligne de commande | C, Makefile, Clang, Criterion, gcovr, clang-tidy |
| [`gui/`](gui) | Page web | TypeScript, React, Vite, Vitest, ESLint |

Les deux versions ont le même usage et les mêmes algorithmes (les nombres sont des chaînes de chiffres décimaux, sans grands entiers natifs).

Chaque push est vérifié par une pipeline GitHub Actions, et seul le code valide arrive sur le dépôt miroir de production : voir [Intégration continue](#intégration-continue-chocolatine).

## Version ligne de commande (`cli/`)

Prérequis : `clang`, `make`, `libcriterion-dev`, `gcovr`, `llvm` (pour `llvm-cov`), `libclang-rt-dev`, `clang-tidy`.

| Commande | Rôle |
| --- | --- |
| `make` | Compile l'exécutable `infinite_calc` |
| `make tests_run` | Compile et lance les tests unitaires |
| `make coverage` | Affiche la couverture de code du dernier `make tests_run` |
| `make lint` | Vérifie la qualité du code avec `clang-tidy` |
| `make clean` / `make fclean` / `make re` | Règles de nettoyage habituelles |

Utilisation :

```sh
./infinite_calc "(2 + 3) * 4 - 10 / 3"
./infinite_calc 123456789123456789 x 987654321987654321 + 1
```

Les arguments sont joints par des espaces : l'expression peut donc être entre guillemets ou non. Mets-la entre guillemets si elle contient `*` ou des parenthèses, car le shell les interprète ; `x` peut remplacer `*`.
`/` est la division entière, tronquée vers zéro, et `%` son reste (du même signe que le dividende). `^` est la puissance : elle a la plus haute priorité et est associative à droite (`2 ^ 3 ^ 2` vaut `2 ^ 9`, `-2 ^ 2` vaut `-4`) ; les exposants négatifs sont refusés.
Le programme quitte avec le code `84` en cas d'erreur (expression invalide, division par zéro, exposant négatif).

## Version web (`gui/`)

Prérequis : Node.js 24 (LTS).

| Commande | Rôle |
| --- | --- |
| `npm ci` | Installe les dépendances depuis `package-lock.json` |
| `npm run build` | Vérifie les types et construit le site dans `dist/` |
| `npm test` | Lance les tests unitaires |
| `npm run coverage` | Lance les tests unitaires et affiche la couverture de code |
| `npm run lint` | Vérifie la qualité du code avec ESLint |
| `npm run dev` | Démarre un serveur local pour utiliser la calculatrice |

## Intégration continue (Chocolatine)

Le workflow se trouve dans [`.github/workflows/chocolatine.yml`](.github/workflows/chocolatine.yml).

```text
push / pull request
        │
        ├── cli  (C)           outils → build → test rapide → tests unitaires → couverture → lint
        ├── gui  (TypeScript)  npm ci → build → tests unitaires → lint
        │
        └── mirror   nécessite cli ET gui en succès → pousse la branche validée vers le dépôt miroir
```

### Déclencheurs

| Événement | Vérifications | Miroir |
| --- | --- | --- |
| `push` sur n'importe quelle branche | oui | oui |
| `pull_request` | oui | non (le code n'est pas encore fusionné) |
| `workflow_dispatch` (lancement manuel depuis l'onglet Actions) | oui | oui |

Les branches dont le nom commence par `ga-ignore-` sont ignorées : elles permettent de pousser du travail en cours sans lancer la pipeline.

### Vérifications

Chaque version est vérifiée dans son propre job, et les deux jobs tournent en parallèle. Chaque job lance les commandes documentées plus haut : la CI vérifie exactement ce qu'un développeur lance en local.

| | Build | Tests | Lint |
| --- | --- | --- | --- |
| `cli` | `make` (+ l'exécutable doit exister, calculer `(2 + 3) * 4 - 10 / 3 = 17`, et quitter avec `84` sur `1 / 0`) | `make tests_run` (+ `make coverage` dans le résumé du run) | `make lint` (clang-tidy, chaque avertissement est une erreur) |
| `gui` | `npm run build` (vérification des types + bundle) | `npm test` | `npm run lint` (ESLint) |

Le build, les tests et le lint s'exécutent même si une vérification précédente a échoué : un seul run signale **tous** les problèmes. Le job échoue quand même si une vérification échoue, et dans ce cas rien n'est envoyé au miroir.

### Miroir

Le job `mirror` dépend de `cli` et de `gui` : il ne se lance que si toutes les vérifications ont réussi. Il utilise [`yesolutions/mirror-action`](https://github.com/yesolutions/mirror-action) pour pousser **uniquement la branche qui vient d'être validée** (`PUSH_ALL_REFS: "false"`). Une branche cassée ne peut donc jamais arriver sur le miroir.

#### Configuration (une seule fois)

1. Créer le dépôt miroir (personnel et privé), vide.
2. Générer une paire de clés SSH dédiée à la CI, sans phrase de passe :
   `ssh-keygen -t ed25519 -C "chocolatine-mirror" -N "" -f chocolatine_mirror`
3. Dans le dépôt **miroir** : *Settings → Deploy keys → Add deploy key*, coller `chocolatine_mirror.pub` et cocher **Allow write access**.
4. Dans **ce** dépôt, *Settings → Secrets and variables → Actions* :
   - **Secrets** → `GIT_SSH_PRIVATE_KEY` : le contenu de `chocolatine_mirror` (la clé privée).
   - **Variables** → `MIRROR_URL` : l'URL SSH du miroir, par exemple `git@github.com:<utilisateur>/<miroir>.git`.
   - **Variables** → `GIT_SSH_KNOWN_HOSTS` : les clés SSH publiques de GitHub, obtenues avec `ssh-keyscan github.com`, après les avoir comparées aux [empreintes publiées par GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints).
5. Supprimer les fichiers de clé locaux : la clé privée ne doit exister que sous forme de secret.

Le job `mirror` est ignoré quand `MIRROR_URL` n'est pas définie. C'est le cas dans le dépôt miroir lui-même : il reçoit aussi le fichier du workflow, et ne doit pas essayer de se pousser vers lui-même.

### Choix techniques

- **Uniquement les actions autorisées** : `actions/checkout`, `actions/cache`, `yesolutions/mirror-action`. Node.js 24 vient de l'image Docker officielle `node:24` au lieu de `actions/setup-node`.
- **Aucun secret dans le dépôt** : la clé privée est un secret GitHub (chiffré, masqué dans les logs). L'URL du miroir et les clés publiques de GitHub ne sont pas sensibles : ce sont des variables.
- **Vérification de l'identité du serveur** : `GIT_SSH_KNOWN_HOSTS` est utilisé à la place de `GIT_SSH_NO_VERIFY_HOST`, qui accepterait n'importe quel serveur (attaque de l'homme du milieu).
- **Deploy key plutôt qu'un token personnel** : elle ne donne accès qu'au dépôt miroir, pas à tout le compte.
- **Droits minimaux** : `permissions: contents: read` pour le `GITHUB_TOKEN`.
- **Environnement reproductible** : le runner est fixé (`ubuntu-24.04`, pas `ubuntu-latest`), Node.js est fixé à la version majeure exigée par le README, et `npm ci` installe exactement le contenu de `package-lock.json`.
- **Rapidité** : les deux versions sont vérifiées en parallèle ; le cache de téléchargement de npm est conservé avec `actions/cache`, avec une clé basée sur `package-lock.json`. `node_modules` n'est pas mis en cache, pour que `npm ci` reparte toujours d'un état propre.
- **Pas de runs inutiles** : `concurrency` annule une pipeline en cours quand un nouveau commit est poussé sur la même branche, et chaque job a un `timeout-minutes`.
- **Fins de ligne** : `.gitattributes` impose LF, pour que les fichiers modifiés sous Windows ne cassent pas le Makefile ni les scripts.

### Corrections apportées au code

La pipeline échouait d'abord sur le code d'origine. Les corrections ci-dessous la font passer :

| Version | Fichier | Problème | Détecté par |
| --- | --- | --- | --- |
| CLI | `Makefile` | `src/bignom.c` au lieu de `src/bignum.c` | build |
| CLI | `src/bignum.c` | `;` manquant après `int carry = 0` | build |
| CLI | `src/main.c` | appel de `bignum_eval` au lieu de `bignum_evaluate` | build |
| CLI | `src/bignum.c` | l'addition perdait sa dernière retenue (`999 + 1`), les zéros en tête n'étaient pas retirés (`007`), la division perdait son signe (`-7 / 2`) | tests |
| CLI | `src/eval.c` | `^` était associatif à gauche (`2 ^ 3 ^ 2`), `-` associatif à droite (`1 - 2 - 3`) | tests |
| CLI | `tests/test_bignum.c` | mauvaises valeurs attendues : `10 - 3`, `12 * 12`, `100 / 7`, `2 ^ 10` | tests |
| CLI | `src/bignum.c`, `src/main.c` | nombres magiques, `if` sans accolades, variable inutilisée, comparaison signé/non signé, résultat de `fprintf` ignoré, noms d'une lettre | lint / qualité du code |
| CLI | `src/main.c` | les erreurs s'affichaient sur la sortie standard, le résultat n'était jamais libéré | relecture |
| GUI | `src/App.tsx` | faute de frappe `evalute`, `number` passé là où une `string` est attendue | build |
| GUI | `src/bignum.ts` | regex non ancrée (`12a` était valide), `sub` renvoyait `2` pour `3 - 5`, `mod` prenait le signe du diviseur, `0 * 123` donnait `000` | tests |
| GUI | `src/evaluate.ts` | `/` avait la priorité de `+` et `-` | tests |
| GUI | `src/*.test.ts` | mauvaises valeurs attendues : `-2 + 5`, `-4 * -5`, `9 / 3`, `-2 ^ 2` (voir la section CLI plus haut) | tests |
| GUI | `src/App.tsx`, `src/bignum.ts` | `var`, `==`, `any`, variable inutilisée, dépendance manquante dans `useEffect` | lint |
