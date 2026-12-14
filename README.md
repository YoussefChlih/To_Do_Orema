# Orema

[![Licence MIT](https://img.shields.io/badge/licence-MIT-105345)](LICENSE)
[![Compilation](https://github.com/YoussefChlih/To_Do_Orema/actions/workflows/ci.yml/badge.svg)](https://github.com/YoussefChlih/To_Do_Orema/actions/workflows/ci.yml)
[![Contrôles du dépôt](https://github.com/YoussefChlih/To_Do_Orema/actions/workflows/security.yml/badge.svg)](https://github.com/YoussefChlih/To_Do_Orema/actions/workflows/security.yml)

**Orema aide les étudiants à organiser leurs révisions et à travailler en groupe.** Chaque membre planifie ses tâches par matière, lance des sessions de concentration et choisit ce qu’il partage. Le groupe dispose de salons de discussion, de défis et d’un classement par points d’expérience (XP).

[Installation](#installation) · [Configuration Supabase](#configuration-supabase) · [Tests](#tests) · [Déploiement](#déploiement) · [Contribuer](#contribuer)

## Première séance

1. Crée un compte par e-mail et confirme ton adresse si le projet Supabase le demande.
2. Dans **Révisions**, ajoute « Résoudre un cas de crédit documentaire » au module « Trade Finance ». Choisis une échéance et une difficulté. La tâche reste privée tant que tu ne coches pas le partage.
3. Dans **Focus**, lance une séance de 25 minutes pour ce module. Termine la séance pour la retrouver dans ton historique.
4. Dans **Révisions**, passe la tâche au statut **Terminée**. Consulte ensuite **Classement** pour voir tes XP. La fin du chronomètre ne valide pas automatiquement la tâche.

## Fonctionnalités disponibles

| Espace | Ce que permet la version actuelle |
| --- | --- |
| Révisions | Création de tâches, priorité, échéance et vues par date ou statut |
| Groupe | Consultation des tâches partagées et attribution de tâches par les administrateurs |
| Discussions | Salons Annonces, Général, Objectifs, Entraide et Réussites |
| Défis | Création, inscription et retrait. Les administrateurs peuvent lancer un sprint de révision |
| Classement | Résultats du jour, de la semaine, du mois, de l’année et depuis l’inscription |
| Profil | Modification du pseudo et de la biographie, consultation des notifications |

Les salles de concentration synchronisées, le Kanban par glisser-déposer, les ligues et l’interface multilingue font partie des évolutions envisagées.

### Calcul des XP

La migration initiale attribue **5 XP** pour une tâche facile, **15 XP** pour une tâche moyenne, **30 XP** pour une tâche difficile et **50 XP** pour un objectif majeur. Une remise en retard retire 5 XP à la récompense. Rouvrir la tâche annule les points associés.

Le classement par période retient au maximum 300 XP par jour, selon le fuseau `Africa/Casablanca`. Le classement général conserve le cumul sans ce plafond. Les autres membres voient les totaux sans accéder au détail des tâches privées.

## Installation

Utilise Node.js 24, la version utilisée par la CI, avec npm et Git. La branche ci-dessous contient la version Supabase.

```sh
git clone --branch feature/orema-supabase https://github.com/YoussefChlih/To_Do_Orema.git
cd To_Do_Orema
npm ci
```

> **Avant de démarrer**, procure-toi l’accès à un projet Supabase déjà configuré ou la migration initiale pour créer ta propre base de développement. Les fichiers SQL et les variables locales sont volontairement exclus de Git.

## Configuration Supabase

### 1. Préparer la base

- **Projet déjà configuré** — utilise les paramètres publics fournis par son responsable. Ne réexécute pas la migration initiale.
- **Projet vierge** — demande au responsable du dépôt le fichier `001_orema.sql`. Place-le dans `supabase/migrations/001_orema.sql`, puis exécute son contenu une seule fois dans le SQL Editor du nouveau projet. Le script crée notamment les tables, les politiques d’accès par ligne (RLS), les déclencheurs et la fonction de classement.

Le schéma distingue les rôles `member`, `admin` et `superadmin`. L’inscription crée un profil membre. Les autorisations sont contrôlées dans PostgreSQL.

### 2. Configurer le client

Crée un fichier `.env` à la racine, au même niveau que `package.json`. Remplace les deux valeurs d’exemple par celles du **même projet**.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_votre_cle_publique
```

[La configuration Vite](vite.config.js) lit explicitement ces deux noms malgré le préfixe `NEXT_PUBLIC_`. Le navigateur reçoit les deux valeurs. N’y place jamais une clé `service_role`, une clé secrète ou un mot de passe de base de données.

### 3. Configurer la connexion

Dans Supabase Auth, active le fournisseur e-mail et ajoute `http://127.0.0.1:4174/` aux URL de redirection autorisées. Pour utiliser Google, configure également le fournisseur Google dans Supabase. Le bouton reste désactivé lorsque ce fournisseur est indisponible.

### 4. Lancer Orema

```sh
npm run dev
```

Ouvre [Orema en local](http://127.0.0.1:4174/). Redémarre le serveur après chaque modification de `.env`. Les opérations réalisées depuis l’application locale écrivent dans le projet Supabase sélectionné. Utilise une base de développement pour tes essais.

## Tests

| Commande | Vérification |
| --- | --- |
| `npm test` | Exécute les [tests RLS](supabase/tests/rls.mjs) dans une base PGlite isolée avec des identités simulées |
| `npm run build` | Compile dans `dist/` et copie la licence dans `dist/LICENSE.txt` |
| `npm audit --audit-level=high` | Signale les vulnérabilités connues et échoue à partir du niveau élevé |

Les tests RLS nécessitent la copie locale du fichier SQL. Ils couvrent notamment la séparation des comptes, les rôles, les tâches partagées et l’attribution des XP. Ils ne valident pas les connexions OAuth ni la configuration du projet distant.

Sur GitHub, [la CI](.github/workflows/ci.yml) vérifie la syntaxe et compile avec des paramètres fictifs. [Le second workflow](.github/workflows/security.yml) contrôle les dépendances et refuse les fichiers SQL ou d’environnement suivis par Git. La migration privée n’est pas disponible dans la CI.

## Déploiement

Le fichier [vercel.json](vercel.json) configure Vite, l’installation par `npm ci`, la compilation par `npm run build` et la publication du dossier `dist`.

1. Dans Vercel, sélectionne le dépôt et vérifie que la branche à déployer contient la version Supabase.
2. Définis les deux variables publiques pour les environnements concernés, puis lance le déploiement. Toute modification de ces valeurs exige une nouvelle compilation.
3. Dans Supabase Auth, renseigne l’URL de production comme adresse du site et ajoute les URL de redirection autorisées.
4. Vérifie sur le domaine publié la connexion, la création d’une tâche privée, le classement et la réception d’un message depuis un deuxième compte de test.

En développement, Vite relaie les appels Auth et REST, et les salons sont actualisés toutes les cinq secondes. En production, le navigateur contacte directement Supabase et les salons utilisent Realtime. Vérifie que la table `messages` est incluse dans la publication `supabase_realtime`.

## Dépannage

| Symptôme | Vérification |
| --- | --- |
| Configuration Supabase manquante | Vérifie le nom du fichier `.env`, les deux variables et le préfixe `sb_publishable_` |
| Port 4174 occupé | Arrête l’ancienne instance avant de relancer le serveur. Le port est fixe |
| Erreur `ENOENT` pendant les tests | Vérifie le chemin local de `001_orema.sql` et lance la commande depuis la racine |
| Retour sur le mauvais domaine après connexion | Vérifie les redirections de Supabase Auth et le domaine du déploiement |

## Contribuer

Crée une branche dédiée, limite chaque modification à un objectif et ouvre une pull request. Indique les tests effectués et les éventuelles limites. Pour une modification visuelle, joins une capture sur mobile et sur ordinateur.

Le client est écrit en JavaScript sans framework. [app.js](app.js) contient les écrans et les appels Supabase, [style.css](style.css) la présentation et [server.mjs](server.mjs) le démarrage local. Transmets séparément les migrations SQL au responsable du projet. Ne joins aucune clé privée ni donnée réelle d’étudiant.

## Licence

Copyright © 2026 Youssef Chlih. Orema est distribué sous [licence MIT](LICENSE). Le texte intégral est également fourni dans la version compilée.
