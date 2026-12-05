# Roadmap — travail restant

Mise à jour : 2026-12-05. Ce fichier décrit des **propositions [P]**, pas des fonctions livrées ni une autorisation de flash. Réalisations/preuves : [PROJECT_STATE.md](PROJECT_STATE.md) ; utilisation : [EDITOR.md](EDITOR.md).

## 1. Reprendre l'intégration Loopy

- Attendre/analyser l'export utilisateur avec un encodeur CC affecté au volume. Le mapping bouton est déjà identifié dans `Clammy Gum 2.lpproj` ; détails dans PROJECT_STATE.
- Définir les actions musicales souhaitées et une table FM-1 ↔ Loopy : canal/message, absolu/relatif, momentané/toggle et feedback.
- Préparer un outil de génération sur **copie** : préserver ressources/références, contrôler SQLite/JSON/ZIP, puis valider l'ouverture et les mappings dans Loopy.
- Identifier le port FM-1 sans réutiliser arbitrairement l'identité Launchkey de l'exemple. Distinguer profils du projet et profils globaux.

**Acceptation :** projet réimportable, bouton et encodeur fonctionnels, ancien projet intact ; pas de promesse d'automatisation complète sur la seule inspection du format.

## 2. Décider du modèle de banques

Options discutées, **non choisies** : garder 4 profils × 4 banques, ou privilégier un profil avec davantage de banques. Pour 8/16 banques : budget mémoire, persistance multisecteur ou objets répartis, migrations et nouvelle version du codec/éditeur. Le nombre de profils seul ne supprime pas la limite par objet.

Ajouter éventuellement une sélection de banque par MIDI entrant, avec canal/message configurables, valeurs invalides refusées et absence d'écho. Aucun canal/CC n'est réservé à ce jour.

**Acceptation :** navigation lisible, changement pendant note tenue sûr, rappel/reboot/import compatibles, tests C/WASM/navigateur ; taille matérielle mesurée.

## 3. Fiabiliser avant usage matériel

- Tester pression des files, saturation, coupure/reconnexion USB/BLE et reprise des Note Off ; le compteur USB actuel ne détecte pas immédiatement un débranchement.
- Étudier la séparation des valeurs de feedback et de l'autosave pour limiter les écritures flash ; envisager filtrage par port si nécessaire.
- Réassignation de SELECT/ALGORITHM/PRESET/MASTER et pickup MASTER : extensions optionnelles, avec navigation/panic toujours accessibles.

**Acceptation :** scénarios déterministes, sorties MIDI vérifiées, ancien mapping intact après échec de sauvegarde ; aucune régression CTL.

## 4. Validation réelle, sur autorisation distincte

Les packages USB/BLE compilent déjà ; voir [VALIDATION.md](VALIDATION.md) et les artefacts locaux `app/build/BUILD-REPORT.md`, `SHA256SUMS`. Recompiler et contrôler l'empreinte pour toute nouvelle source.

Relever versions iPadOS/Loopy, tester Web MIDI avec SysEx sur le navigateur choisi, USB/alimentation, feedback/relatif et mapping musical. Après accord explicite sur un package exact seulement : essai FM-1, LCD réel, rotations rapides, latence/pertes, LEDs, profils, macros, pile et pauses flash. Aucun bootloader modifié, jamais d'effacement total.

Les tests host/WASM/Chromium et les coupures de flash simulées ne remplacent pas ces essais.
