# Roadmap — travail restant

Mise à jour : 2026-12-06, après `f471e85`. Ce fichier décrit des **propositions [P]**, pas des fonctions livrées ni une autorisation de flash. Réalisations/preuves : [PROJECT_STATE.md](PROJECT_STATE.md) ; utilisation : [EDITOR.md](EDITOR.md).

## 1. Reprendre l'intégration Loopy

- Attendre/analyser l'export utilisateur avec un encodeur CC affecté au volume. Le mapping bouton est déjà identifié dans `Clammy Gum 2.lpproj` ; détails dans PROJECT_STATE.
- Définir les actions musicales souhaitées et une table FM-1 ↔ Loopy : canal/message, absolu/relatif, momentané/toggle et feedback.
- Préparer un outil de génération sur **copie** : préserver ressources/références, contrôler SQLite/JSON/ZIP, puis valider l'ouverture et les mappings dans Loopy.
- Identifier le port FM-1 sans réutiliser arbitrairement l'identité Launchkey de l'exemple. Distinguer profils du projet et profils globaux.

**Acceptation :** projet réimportable, bouton et encodeur fonctionnels, ancien projet intact ; pas de promesse d'automatisation complète sur la seule inspection du format.

## Sélection d’instrument : validation physique restante

Implémentation : [EDITOR.md](EDITOR.md#sélection-dinstrument). Essayer le maintien T1 et les choix à la main gauche, la lisibilité des 26 libellés de cinq caractères, les valeurs CC du mapping Loopy, le retour du choix depuis Loopy par USB/BLE (sans écho), l’initialisation après reconnexion, les notes tenues/sustain et le retour à l’écran précédent. L’affectation des contrôles aux instruments est reportée à une demande ultérieure. L’export Loopy minimal inspecté n’est pas une description exhaustive de la configuration utilisateur.

## 2. Valider les huit modes sur le matériel

Implémentation et sémantique livrées en source : [EDITOR.md](EDITOR.md#huit-modes-de-contrôles). Vérifier sur le FM-1 : repérage des touches, LEDs, appui court/maintien, maintiens superposés, feedback et rattrapage MASTER, rappel des profils et reboot. Le build ne vaut pas autorisation de flash.

Extensions proposées : plus de huit modes, garantie de capacité pour toutes les configurations entièrement remplies. La sélection de banque/mode par MIDI entrant reste à définir ; le retour d’instrument utilise déjà son canal/CC configuré, sans numéro réservé globalement.

## Touches expressives : validation physique restante

Implémentation en source et tests : [EDITOR.md](EDITOR.md#touches-expressives). Vérifier sur le FM-1 les frappes douces/rapides, pression des 20 touches analogiques, vélocité des sept autres, effet sans note dans chaque mode/page, bascule, note tenue pendant changement de mode, lissage et retour. Dans Loopy, associer séparément l’activation et le paramètre continu. MPE automatique et plusieurs destinations simultanées pour une même pression restent proposés, non implémentés. Pas d’autorisation de flash dans cette demande.

## Prototype de pression stable : prochaine validation [P/H]

Implémentation locale : [EDITOR.md](EDITOR.md#pression-à-référence-stable--prototype-local). Après approbation explicite d’un paquet, vérifier et ajuster quelques touches par leur ADC léger/ferme. Comparer frappe douce/rapide pour un même maintien final, allègement/réappui, dérive sur plusieurs secondes, bruit et pics d’attaque. Tester sensibilité physique K4, retour historique, ADC des 20 touches, absence de pression des sept autres, profils et reboot. Les bornes 896/530 ne sont pas des mesures de l’exemplaire utilisateur. Ne pas publier ni installer sans nouvel accord. Une éventuelle procédure de capture automatique de calibration reste une extension non implémentée.

## 3. Fiabiliser avant usage matériel

- Tester pression des files, saturation, coupure/reconnexion USB/BLE et reprise des Note Off ; le compteur USB actuel ne détecte pas immédiatement un débranchement.
- Étudier la séparation des valeurs de feedback et de l'autosave pour limiter les écritures flash ; envisager filtrage par port si nécessaire.
- Vérifier sur appareil les réassignations SELECT/ALGORITHM/PRESET/MASTER et le pickup MASTER implémentés dans les modes ; navigation/panic toujours accessibles.

**Acceptation :** scénarios déterministes, sorties MIDI vérifiées, ancien mapping intact après échec de sauvegarde ; aucune régression CTL.

## 4. Validation réelle, sur autorisation distincte

Les packages USB/BLE compilent déjà ; voir [VALIDATION.md](VALIDATION.md) et les artefacts locaux `app/build/BUILD-REPORT.md`, `SHA256SUMS`. Recompiler et contrôler l'empreinte pour toute nouvelle source.

Relever versions iPadOS/Loopy, tester Web MIDI avec SysEx sur le navigateur choisi, USB/alimentation, feedback/relatif et mapping musical. Après accord explicite sur un package exact seulement : essai FM-1, LCD réel, rotations rapides, latence/pertes, LEDs, profils, macros, pile et pauses flash. Aucun bootloader modifié, jamais d'effacement total.

Les tests host/WASM/Chromium et les coupures de flash simulées ne remplacent pas ces essais.
