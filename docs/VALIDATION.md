# Validation avant essai matériel

## État vérifié et blocages

**[V-test]** Les builds host/web, tests du modèle et du stockage et le parcours Chromium fonctionnent sur le Mac Apple Silicon de développement. Après autorisation explicite, le SDK AC79 et la toolchain JieLi épinglés ont été récupérés dans `base/.toolchain/`. Les packages FM-1 USB et Bluetooth sont compilés via Docker isolé et passent les contrôles du builder. Le rapport, les tailles et SHA-256 sont dans `app/build/BUILD-REPORT.md` (artefact local ignoré par Git). Aucun test sur appareil n'est revendiqué.

**[H]** Les informations Puya P25Q80 `0x856014`, 1 MiB, bootloader `m-bootloader 2.4-395e6cc` et logo M-VAVE récent viennent de l'utilisateur. La révision LCD reste inconnue ; ni flash ID ni logo ne permettent de la choisir. Le backup d'origine est documenté dans [BACKUP.md](BACKUP.md).

## Préparation logicielle à terminer

1. **Réalisé** : SDK et toolchain aux versions épinglées, téléchargements et conteneur autorisés. Toute nouvelle opération externe non couverte reste soumise aux consignes du dépôt.
2. **Réalisé** : builds avec et sans BLE, contrôles image/RAM/pool/accès registres, placement des profils et tests de stockage. La consommation maximale de pile et les pauses physiques restent à mesurer.
3. **Vérifié dans le code** : pilotes des deux LCD et détection existante conservés ; bootloader et calibration non modifiés. **À tester** : rendu sur la révision réelle, toujours inconnue.
4. **Réalisé** : 34 groupes applicatifs et parcours Chromium sur la source finale ; journaux dans `app/build/`.
5. **Réalisé** : packages, empreintes SHA-256, état source et tailles consignés dans `app/build/BUILD-REPORT.md`. Les résultats attendus figurent dans la matrice ci-dessous.
6. Présenter ce résultat concret à l'utilisateur pour une **autorisation explicite de flash de ce package**. Aucun accord sur le développement ou sur ce document ne vaut autorisation.

## Matrice d'essai à remplir après autorisation

| Essai | Résultat attendu | Résultat réel |
| --- | --- | --- |
| Démarrage / écran | Affichage lisible sur la révision identifiée ; calibration conservée | Non testé |
| CC absolu / relatif | Octets attendus aux limites, inversion et rotations rapides | Non testé |
| Note / toggle / PC | Canaux et numéros exacts ; aucune note bloquée au relâchement | Non testé |
| Banque pendant note tenue | Note Off sur canal/numéro d'origine | Non testé |
| Macros | Ordre/délais ; arrêt REC, remplacement, fin et déconnexion | Non testé |
| Profils | Sauvegarde/reboot/rappel, erreur visible, notes anciennes libérées | Non testé |
| Feedback | Valeurs/LED correctes, banque inactive, pas d'écho vers l'origine | Non testé |
| USB et BLE sous charge | Mesurer latence, pertes, saturation et retour après reconnexion | Non testé |
| Loopy Pro USB | Mapping, format relatif et retour MIDI établis sur un projet de référence | Non testé |
| iPad / navigateur | Relever versions, alimentation et permission Web MIDI SysEx | Non testé |

Commencer avec une copie d'un projet musical de test. Conserver les captures MIDI et les versions exactes. Un test de coupure pendant sauvegarde sur appareil exige une autorisation distincte ; les tests actuels de coupure utilisent uniquement une flash simulée.

**Interdictions permanentes : ne jamais modifier le bootloader, ne jamais effacer la flash entière et ne jamais flasher sans autorisation explicite.**
