# Centre d'encadrement d'Excellence Le Grand Aigle — Gestion du centre

Application web mobile (PWA) pour le suivi du centre : inscriptions, appels de présence, retards, paiements, dépenses et tableau de bord en ligne du propriétaire.

## Deux espaces, une seule base

| Espace | Adresse | Accès | Rôle |
|---|---|---|---|
| Gestionnaire | `gestion/index.html` | Code gestionnaire | Inscriptions, élèves, appels, paiements, dépenses, réglages |
| Propriétaire | `proprietaire/index.html` | Code propriétaire | Tableau de bord en lecture seule, actualisé toutes les minutes |

Chaque espace est installable sur l'écran d'accueil Android ou iPhone (Chrome : « Ajouter à l'écran d'accueil »).

## Fonctions

- **Élèves et inscriptions** : liste dédiée aux inscriptions en attente, validation en un geste, fiche élève, recherche, classes de la 3e à la Terminale (3e ; 2nde A, B, C ; 1ère A, C, D ; Terminale A, C, D).
- **Appel** : par classe et par date ; chaque élève est marqué présent ou absent ; pour un présent, l'heure d'arrivée est enregistrée et comparée à l'heure limite de sa classe pour calculer le retard et les minutes de retard.
- **Paiements** : frais d'inscription et mensualités par mois ; paiements partiels acceptés ; reste, arriérés et statut calculés automatiquement.
- **Argent** : encaissements, dépenses, autres entrées, recettes du mois, solde.
- **Réglages** : heure limite de ponctualité, frais d'inscription et mensualité pour chacune des dix classes. Les montants sont en FCFA.
- **Tableau de bord propriétaire** : total encaissé, dépenses, solde, recettes du mois, effectifs, taux de présence, taux de ponctualité, retard moyen, graphique recettes/dépenses sur six mois, présences et retards sur quatorze jours, répartition des paiements du mois, élèves à relancer, recouvrement par classe, dernières opérations.

## Sécurité et données

- Les données du centre sont stockées dans une ligne dédiée (`id = 2`) de la table `aigle` du projet Supabase du Grand Aigle, distincte de la ligne `id = 1` du site vitrine.
- Le contenu est **chiffré côté téléphone** (AES-GCM 256 bits). La clé de données est enveloppée deux fois : une copie pour le code gestionnaire, une copie pour le code propriétaire (PBKDF2-SHA256, 210 000 itérations). Le serveur ne reçoit que du texte chiffré.
- Les codes ne figurent jamais dans le code source ni dans la base. Un code erroné ne permet pas de déchiffrer.
- Le tableau de bord propriétaire est strictement en lecture seule.
- L'enregistrement est automatique après chaque action ; le témoin en haut de l'écran indique « À jour », « Enregistrement… » ou « Non enregistré ».

## Technique

- HTML, CSS et JavaScript sans dépendance ni compilation.
- Hébergement statique : GitHub Pages.
- PWA : manifeste, icônes et service worker par espace (`gestion/sw.js`, `proprietaire/sw.js`).
- Le service worker met en cache l'interface ; les appels à Supabase restent toujours en réseau (l'application demande donc Internet pour lire et enregistrer).
- Sauvegarde complète exportable en JSON depuis Réglages.

## Fichiers

- `js/core.js` : calculs (retards, mensualités, impayés, statistiques, séries de graphiques).
- `js/vault.js` : chiffrement, déchiffrement et échange avec Supabase.
- `js/manager.js` : espace gestionnaire.
- `js/owner.js` : tableau de bord propriétaire.
- `css/app.css` : feuille de style commune, adaptée aux écrans de téléphone.
- `assets/` : logo du Grand Aigle et icônes des deux applications.

Créé par docteur Salomon – 06 872 42 25.
