# Santé IA

App iPhone perso qui lit **Santé** (sommeil, pas, activité, entraînements, FC au repos), calcule tes indicateurs de la semaine et te donne un **bilan + 3 conseils** chaque soir. Le texte est rédigé par l'**IA locale d'Apple** (Apple Intelligence, sur l'iPhone) : aucune donnée ne quitte le téléphone. Sans Apple Intelligence, l'app rédige le bilan avec ses propres règles.

**Coût : 0 €. Pas de Mac.** Le code est compilé sur un Mac de GitHub, et SideStore l'installe avec ton Apple ID gratuit.

---

## Comment ça marche

```
iPad (Safari / github.dev)  →  GitHub (dépôt public)  →  Mac de GitHub Actions compile
                                                          → SanteIA.ipa publié en Release
iPhone : Safari télécharge SanteIA.ipa → SideStore le signe (Apple ID gratuit) → l'app est installée
         SideStore renouvelle la signature tout seul avant les 7 jours
```

---

## Installation, étape par étape

### 1. Le build (automatique)

À chaque modification poussée sur `main`, l'onglet **Actions** du dépôt lance « Build iOS » (20 à 30 min). À la fin, l'onglet **Releases** contient `SanteIA.ipa`.

Lien fixe vers la dernière version (remplace `TON-PSEUDO`) :

```
https://github.com/TON-PSEUDO/sante-ia/releases/latest/download/SanteIA.ipa
```

Le dépôt doit rester **public** : les Mac de GitHub ne sont gratuits et illimités que pour les dépôts publics. Le code est visible, **tes données non** (elles ne sont jamais dans le dépôt).

### 2. Installer SideStore (une seule fois, il faut un ordi 10 minutes)

N'importe quel ordi fait l'affaire (Windows, Mac ou Linux, même emprunté).

1. **Sur l'iPhone** : installe **LocalDevVPN** depuis l'App Store.
2. **Sur l'ordi** : installe iTunes si c'est un PC Windows, puis télécharge **iloader** depuis sa page officielle uniquement : <https://github.com/nab138/iloader/releases>.
3. Branche l'iPhone en USB, déverrouille-le, tape **Se fier à cet ordinateur**.
4. Dans iloader : connecte-toi avec ton Apple ID, puis **Install SideStore (Stable)**.
5. **Sur l'iPhone** : Réglages › Général › **VPN et gestion de l'appareil** › ton Apple ID › **Faire confiance**.
6. Réglages › Confidentialité et sécurité › **Mode développeur** → active-le, l'iPhone redémarre, confirme **Activer**.
7. Ouvre **LocalDevVPN** → **Connect**. Ouvre **SideStore** et connecte-toi avec le même Apple ID.

L'ordi n'est plus nécessaire ensuite. Garde LocalDevVPN connecté quand SideStore installe ou renouvelle une app.

### 3. Installer Santé IA

1. Sur l'iPhone, ouvre le lien de la dernière Release dans **Safari** et télécharge `SanteIA.ipa`.
2. Ouvre SideStore › **Mes apps** › **+** › choisis `SanteIA.ipa` (dans Fichiers › Téléchargements).
3. Lance **Santé IA** › Réglages › **Autoriser Santé** → coche tout → l'app lit tes 8 derniers jours.
4. Accepte les notifications : bilan chaque soir à 21 h (heure réglable).

Pour mettre à jour : télécharge la nouvelle Release et refais l'étape 2 (tes données sont conservées).

### 4. Limites du compte Apple gratuit

- **3 apps maximum** installées via SideStore, SideStore compris.
- Signature valable **7 jours** : SideStore la renouvelle en arrière-plan (LocalDevVPN connecté). Si l'app refuse de s'ouvrir, ouvre SideStore › **Rafraîchir tout**.
- 10 identifiants d'app par semaine : ne réinstalle pas en boucle sous des noms différents.

---

## Si « Autoriser Santé » échoue : le raccourci « Pont Santé »

Lors de la signature gratuite, le droit HealthKit peut sauter. Dans ce cas, c'est **l'app Raccourcis** qui lit Santé et transmet les chiffres à l'app. Tout reste sur l'iPhone.

Crée un raccourci nommé exactement **Pont Santé** :

1. **Rechercher des échantillons de santé** : Type *Analyse du sommeil*, *Date de début* est dans les *2 derniers jours*, tri par *Date de début* croissant, sans limite.
2. **Répéter avec chacun** (sur ces échantillons) :
   - **Formater la date** : *Date de début* de l'élément → format **ISO 8601**, avec l'heure.
   - **Formater la date** : *Date de fin* de l'élément → **ISO 8601**, avec l'heure.
   - **Texte** : `[date de début formatée]~[date de fin formatée]~[Valeur de l'élément]`
   - *Fin de la répétition*
3. **Combiner le texte** : *Résultats de la répétition*, séparateur personnalisé `;` → puis **Encoder l'URL** → variable `Sommeil`.
4. **Rechercher des échantillons de santé** : Type *Pas*, *Date de début* est *aujourd'hui*, **Regrouper par : Jour** → **Encoder l'URL** → variable `Pas`.
5. Pareil pour *Énergie active* → `Kcal`, et *Minutes d'exercice* → `Exercice`.
6. **Rechercher des échantillons de santé** : Type *Fréquence cardiaque au repos*, tri par date décroissant, limite 1 → **Encoder l'URL** → variable `FC`.
7. **Ouvrir les URL** :
   ```
   santeia://import?v=1&sleep=[Sommeil]&steps=[Pas]&kcal=[Kcal]&exercise=[Exercice]&rhr=[FC]
   ```

Ensuite : Santé IA › Réglages › **Lancer « Pont Santé »**. Pour l'automatiser : Raccourcis › Automatisation › **Heure de la journée** (ex. 20 h 55) › **Exécuter immédiatement** › *Pont Santé*.

L'app comprend les libellés français ou anglais de Santé (« Endormi », « Profond », « Paradoxal », « Éveillé », « Au lit »…) et les nombres écrits à la française (« 8 432 », « 412,5 kcal »).

---

## Modifier l'app depuis l'iPad

- **github.dev** : sur la page du dépôt, remplace `github.com` par `github.dev` dans l'adresse → éditeur VS Code dans Safari → modifie → *Commit & Push* sur `main` → un nouveau build démarre.
- Ou demande à Claude : il modifie le code et le pousse directement.

Avant de pousser, le build vérifie les types et lance les tests des calculs. S'ils échouent, aucun `.ipa` n'est publié.

## Ce que calcule l'app

| Indicateur | Vert | Orange | Rouge |
|---|---|---|---|
| Nuit dernière | ≥ objectif − 30 min | ≥ 6 h | < 6 h |
| Dette de sommeil (7 j) | < 2 h | 2 à 5 h | > 5 h |
| Régularité du coucher (écart-type) | < 30 min | 30 à 60 min | > 60 min |
| Pas (moyenne 6 j) | ≥ 8 000 | ≥ 5 000 | < 5 000 |
| Activité (7 j, repère OMS) | ≥ 150 min | ≥ 75 min | < 75 min |
| FC au repos vs ta moyenne | < +4 bpm | +4 à +6 | ≥ +7 |

Les calculs se font dans le code (`src/lib/metrics.ts`, `src/lib/rules.ts`). L'IA ne reçoit que les résultats et les met en mots : un petit modèle local se trompe sur les chiffres, pas sur la formulation. Ce sont des repères généraux, **pas un avis médical**.

## Structure

```
App.tsx                  onglets, liens santeia://, relecture au retour dans l'app
src/useSante.ts          état : synchro Santé, bilan, notifications, réglages
src/lib/healthkit.ts     lecture de Santé (@kingstinct/react-native-healthkit)
src/lib/sleep.ts         nuits : fusion iPhone + montre, phases, nuit = jour du réveil
src/lib/metrics.ts       moyennes, dette, régularité, coucher conseillé
src/lib/rules.ts         seuils, conseils, bilan sans IA
src/lib/ai.ts            IA locale (Foundation Models via @react-native-ai/apple)
src/lib/bridge.ts        import depuis le raccourci « Pont Santé »
src/lib/notifications.ts notification locale du soir
src/screens/             Aujourd'hui, Semaine, Réglages
tests/                   tests des calculs (npm test)
.github/workflows/       build iOS non signé + Release
```

Pile : Expo SDK 58 (React Native 0.88), TypeScript. Le dossier `ios/` est généré au build (`expo prebuild`), il n'est pas dans le dépôt.
