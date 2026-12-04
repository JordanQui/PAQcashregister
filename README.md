# Caisse – Biscuiterie

Application Nuxt 4 + MongoDB pour noter les journées de caisse d'un commerce de biscuits bretons.

## Démarrer

```bash
npm install
cp .env.example .env   # puis renseigner les variables (voir ci-dessous)
npm run dev            # http://localhost:3000
```

Production : `npm run build` puis `node .output/server/index.mjs`.

| Variable | Rôle |
|---|---|
| `NUXT_MONGODB_URI` | chaîne de connexion MongoDB (Atlas : autoriser l'IP du serveur dans *Network Access*) |
| `NUXT_MONGODB_DB` | nom de la base (défaut `paqcash`) |
| `NUXT_APP_PASSWORD` | mot de passe d'accès à l'application |
| `NUXT_SESSION_SECRET` | clé aléatoire de 32 caractères min. pour chiffrer le cookie de session |

## Connexion

Toute l'application et l'API sont protégées par un mot de passe unique (`NUXT_APP_PASSWORD`). La session dure 30 jours (cookie chiffré, httpOnly).

## Pages

Plusieurs villes peuvent être travaillées le même jour : une « journée » = une date + une ville, avec sa propre caisse.

- **/** – calendrier mensuel : CA de chaque ville par jour (et total du jour quand il y en a plusieurs), couleur selon la normale de la ville, alerte en cas de manque, détail du jour.
- **/saisie** – formulaire (création / modification), avec « Enregistrer et ajouter une autre ville » pour enchaîner les villes d'un même jour. Fond du matin repris du fond du soir précédent dans la même ville, contrôle de caisse en direct, repères de la ville.
- **/stats** – statistiques filtrables par ville et période : KPIs, évolution + moyenne mobile, jour de semaine, saisonnalité, mois, comparaison des villes, meilleures / pires journées, écarts de caisse.

## Calcul de l'écart de caisse

```
attendu = fond matin + monnaie ajoutée + chiffre d'affaires − sorties d'argent
compté  = fond soir + cash + carte bleue
écart   = compté − attendu      (négatif = manque)
```

« Cash » = espèces retirées de la caisse le soir, **hors** fond de caisse laissé pour le lendemain.
Chaque sortie d'argent faite pendant la journée se saisit séparément avec un montant et une note facultative. Elle diminue le montant attendu en caisse.

## API

| Méthode | Route | |
|---|---|---|
| GET | `/api/journees?from&to&ville` | liste |
| POST | `/api/journees` | créer (une journée par date et par ville) |
| GET / PUT / DELETE | `/api/journees/:id` | lire / modifier / supprimer |
| GET | `/api/villes` | villes connues |
| GET | `/api/stats?ville&from&to` | statistiques |
