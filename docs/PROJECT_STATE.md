# État du projet — point de reprise

Mis à jour le **2026-12-05**. Implémentation de référence : `c05ed49`, poussée sur `origin/main` (`xavierboisnon/fm1-midi`) ; `upstream` = `charlesvestal/fm1-ctl`. Vérifier `git status` à chaque reprise : cette mémoire n'affirme pas que le dossier est propre.

Preuves : **[C]** code ; **[T]** test observé ; **[F]** fichier utilisateur inspecté ; **[U]** déclaration utilisateur ; **[H]** non validé ; **[P]** proposition. Ne pas transformer une discussion en fonctionnalité acquise.

## Livré [C/T]

- 4 banques × 4 encodeurs, CC 0–119, canal Général ou 1–16, noms ASCII 8 caractères ; absolu, relatif offset 64 et complément à deux. SELECT/FX changent de banque par défaut.
- Accélération CTL/douce/désactivée ; interpolation absolue 0–2 000 ms, coalescée à 10 ms ; feedback configurable, banques inactives comprises.
- 27 touches et boutons : CC/Note momentané ou toggle, PC, macro, banque, profil, désactivé ou CTL original. HOME/REC réservés ; canal/numéro capturés pour le relâchement.
- LEDs auto/off/on/feedback ; 4 macros de 8 étapes CC/Note/PC, délais cumulés ≤30 s, une active, remplacement/panic/libération des notes et arrêt de sécurité après 31 s.
- 4 profils A/B, projet natif v5, migrations 2/3/4 avec padding réel ; codec FMC2 et transferts SysEx validés avant activation.
- Éditeur React/TypeScript : brouillons, JSON, lecture/écriture/relecture, profils, ports explicites, gestion des conflits/déconnexion ; simulateur MIDI virtuel et Web MIDI. Guide : [EDITOR.md](EDITOR.md).

## Aide de l’éditeur [C/T]

Onglet Aide en français (démarrage, exemples accélération/interpolation, glossaire MIDI, boutons/macros/profils) et infobulles contextuelles ouvrables au survol, au clic et au clavier. Sources : `editor/src/main.tsx`, `style.css` ; guide : [EDITOR.md](EDITOR.md#aide-intégrée). **[T]** Typecheck, 3 tests de modèle et build éditeur réussis le 2026-12-05 ; fichiers servis dans `app/build/emu/editor` reconstruits. **[H]** Rendu navigateur, tactile et lecteur d’écran non vérifiés ; prochain contrôle : recharger `/editor/` puis essayer Aide et les boutons ?. Aucun firmware modifié ni flash effectué.

## Éditeur local sur iPad

Procédure Mac → iPad, mise à jour des trois fichiers compilés, serveur local a-Shell et lancement dans MIDIWeb : [EDITOR.md](EDITOR.md#éditeur-autonome-sur-ipad--transfert-mise-à-jour-et-lancement). **[U]** Le 2026-12-05, `touch ~/Documents/test.txt` a rendu le dossier a-Shell visible dans Fichiers ; il était déjà visible dans le sélecteur `pickFolder`. La cause interne de cette différence n’est pas établie. **[H]** Lancement complet et transferts USB/SysEx lecture/écriture/relecture sur iPad restent à confirmer. Ajout documentaire uniquement, aucun nouveau test matériel, build ou flash pour cette documentation.

## Ajout en cours : édition par BLE, USB musical conservé

**[U]** L’utilisateur a installé un build sur son FM-1 : commandes Loopy fonctionnelles, puis feedback LED confirmé fonctionnel après vérification de configuration. Le package exact et les versions iPadOS/Loopy ne sont pas relevés. Cet essai précède l’installation BLE décrite ci-dessous.

**[C]** Nouveau transport companion capability/fichiers sur BLE périphérique (pile JieLi standard), réponses vers le port demandeur, assemblage borné/timeout, fragmentation sortante, exclusion des commandes updater et protection des écritures concurrentes USB/BLE. Sources dans le sous-module `base`, fork `xavierboisnon/fm1-base`, branche `fm1-midi-ble`, commit `72f6e43`, y compris `device/companion_ble.c`. Éditeur : délai 4 s et libellé USB/Bluetooth. Procédure : [EDITOR.md](EDITOR.md#usb-vers-ipad-éditeur-sur-mac-par-bluetooth).

**[T]** Package BLE `app/build/ctl.fwsc` (build `4B355ABD`, SHA-256 `6977eeff293ece788dca6380b3a881373eb018e7fb81bc064ee239d9a417f758`) installé par l’agent le 2026-12-05 après confirmation explicite : écriture 100 %, redémarrage, résultat `done: the FM-1 runs FM-1_600`, puis `--info` : `FM-1_600 [running]`, port Felucca. Première tentative sans appareil détecté, aucune écriture ; nouvelle tentative après reconnexion réussie. **[H]** Tester maintenant écran/commandes, Mac Bluetooth + iPad USB, reconnexion, lecture/écriture/relecture et LEDs. Pile expérimentale `ble_stack = "own"` exclue de ce transport.

## Travail en cours : préparation de Loopy Pro

**[U]** Usage prévu : USB vers iPad, Loopy Pro annoncé à jour et iPadOS version précédente ; versions exactes à relever. Aucun accès direct à l'iPad dans cette session.

**[F]** Exports inspectés en lecture seule : `~/Downloads/Clammy Gum.lpproj` et `Clammy Gum 2.lpproj`. ZIP avec SQLite/JSON, donc analysables. Mapping observé : Launchkey Note 60/canal 10 → bouton #54 → lecture/arrêt boucle #8. Chemins JSON, paramètres et différences annexes : [ARCHITECTURE.md](ARCHITECTURE.md#exports-loopy-inspectés-f).

**Prochaine entrée attendue [U]** : export avec un encodeur CC associé au volume d'une boucle. **[P/H]** Préparer ensuite une copie configurée et valider son import ; port FM-1, mapping continu et feedback restent non validés. Aucun générateur Loopy implémenté. Garder les exports privés et intacts.

## Validation du transport BLE [T]

Au 2026-12-05 : **35 groupes applicatifs réussis**, incluant le nouveau test companion BLE ; après finalisation du codec, test ciblé rejoué avec AddressSanitizer/UndefinedBehaviorSanitizer (transfert 3 134 octets, relecture, MTU 20, réessai, routage USB/BLE, propriétaire/expiration, bornes/timeout et commandes refusées), codec BLE avec 20 050 événements aléatoires et régression companion existante réussis. Build matériel BLE final et empreinte : `app/build/BLE-CONFIG-REPORT.md`, `SHA256SUMS-BLE-CONFIG`. Installation physique réussie décrite ci-dessus ; échanges de configuration réels Mac BLE + iPad USB et navigateur par BLE non vérifiés. Les 35 groupes incluent le typecheck/build React et le WASM, pas un nouveau parcours Chromium automatisé.

## Dernière validation antérieure [T]

Au 2026-12-05 : **34 groupes applicatifs réussis**, incluant simulations OTA/update-loader ; typecheck/build React et parcours Chromium deux onglets → SysEx → WASM → relecture, CC/Note, profil, conflit et déconnexion réussis. L'audit initial fm1-base comptait séparément 193 groupes réussis ; il n'a pas été rejoué pour chaque modification.

SDK/toolchain épinglés récupérés **avec autorisation**, sous `base/.toolchain/` ; packages USB/BLE compilés via Docker isolé, contrôles mémoire/registres réussis. Détails et empreintes : `app/build/BUILD-REPORT.md`, `SHA256SUMS` ; journaux `final-tests.log`, `final-browser.log`, `hardware-usb.log`, `hardware-ble.log`. Artefacts ignorés, éventuellement absents dans un clone neuf. Ces résultats valent pour la source testée, pas pour de futurs changements.

## Limites / non validé [C/H]

- Installation et essai FM-1/Loopy rapportés par l’utilisateur ; installation BLE par l’agent décrite ci-dessus ; aucun remplacement du bootloader. Matériel rapporté et règles impératives : `AGENTS.md` ; backup : [BACKUP.md](BACKUP.md).
- SELECT/ALGORITHM/PRESET/MASTER restent CTL ; pas de pickup MASTER, sélection de banque par MIDI entrant ou synchronisation automatique Loopy.
- Feedback commun aux ports par canal/message, thru CTL conservé ; pas de couleurs LED arbitraires. Autosave CTL des valeurs reçues encore présent.
- `plat_midi_out_link()` signale une nouvelle connexion USB, pas un débranchement immédiat ni une perte BLE. Livraison des Note Off sous coupure/saturation, débit réel, piles, LCD et pauses flash à tester.
- Plus de banques et profil unique ont seulement été discutés. Ne pas réserver CC 119 : c'était un exemple de commande distante, non décidé/implémenté.

## Reproduire sans réexplorer

Guide opératoire : [GUIDE_TEST_FM1.md](GUIDE_TEST_FM1.md) — prérequis, rebuild/refresh de l'émulateur, packages USB/BLE, installation locale et premier mapping Loopy. Ajout documentaire uniquement ; aucun nouveau build, test firmware ou flash effectué pour ce guide.

Depuis la racine, avec dépendances déjà installées :

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh
npm --prefix editor run build
.venv/bin/python -m http.server 8000 --bind 127.0.0.1 --directory app/build/emu
```

Émulateur `/`, **Switch on**, éditeur `/editor/`, même origine ; recharger sans cache après rebuild. Test navigateur : `CHROME_BIN='/chemin/vers/Chrome' node tests/host/editor_browser_test.mjs` (serveur/profil temporaires). Build matériel : définir aussi `JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain"`, `FM1B_ISOLATE=1`, puis `PYTHON=.venv/bin/python ./build.sh` ou `--no-ble`. Autorisations externes selon `AGENTS.md`. Préparation des dépendances/détails : [../BUILDING.md](../BUILDING.md).
