# État du projet — point de reprise

Mis à jour le **2026-12-06**. Implémentation de référence : `f471e85` (« Add instrument selection with editor controls and Loopy feedback »), poussée sur `origin/main` (`xavierboisnon/fm1-midi`) ; `upstream` = `charlesvestal/fm1-ctl`. Les mises à jour documentaires ne modifient pas les sources applicatives validées. Vérifier `git status` à chaque reprise.

Preuves : **[C]** code ; **[T]** test observé ; **[F]** fichier utilisateur inspecté ; **[U]** déclaration utilisateur ; **[H]** non validé ; **[P]** proposition. Ne pas transformer une discussion en fonctionnalité acquise.

## Sélection d’instrument : clavier complet — 2026-12-06 [C/T]

Implémentation en source. Maintenir T1 (touche la plus à gauche) ouvre l’aide LCD ; chacune des 26 autres touches T2–T27 envoie une fois le CC commun avec sa valeur, sans message au relâchement. Toutes les touches sont proposées d’office, valeurs 1–26 par défaut, noms ASCII de cinq caractères. Les actions/sélecteurs de touches sont temporairement remplacés, les contrôles gardent leurs affectations. Pas de mode Instrument permanent. Chemin FM-1 uniquement, pas d’activation par le clavier SMK-37.

**[C/T] Retour Loopy ajouté :** réception du même canal/CC que la sélection, valeur → instrument. USB/BLE/TRS pris en charge ; valeur inconnue ignorée, répétition sans nouvelle annonce, doublons : choix courant s’il correspond puis première touche. Pendant T1, le bandeau et la touche suivent immédiatement ; hors maintien, annonce brève du nom sans ouvrir l’aide. Le CC est consommé avant contrôles/synthé/MIDI thru pour éviter les rebonds USB/BLE. Aucun nouvel envoi de sélection ni dirty/autosave. Fonction désactivée : routage ordinaire restauré. Aucun changement de format ni nouveau réglage ; Loopy doit envoyer les valeurs attendues. Procédure : [EDITOR.md](EDITOR.md#retour-de-sélection-depuis-loopy).

Éditeur : 26 champs de nom directs et stables, valeurs affichées en lecture seule, canal/CC commun, activation et aperçu complet. Plus de sélecteur d’entrée ni d’affectation de touche. Cliquer une touche ou un nom vertical de l’aperçu place le curseur dans son champ. LCD révisé après retour utilisateur : deux octaves F–E sur deux rangées, noms verticaux agrandis et gras directement dans les touches, sans clavier miniature séparé. Bandeau contrasté de 32 pixels : dernier choix en grands caractères (nom ou Tn si vide). T1–T24 sont dessinées ; T25–T27 restent actives et éditables, leur sélection affiche leur nom dans le bandeau. La grille puis la vue à 26 petites colonnes ont été remplacées. Usage : [EDITOR.md](EDITOR.md#sélection-dinstrument) ; besoin : [SELECTION_INSTRU.md](SELECTION_INSTRU.md).

**[U]** Loopy gère déjà la sélection exclusive sur un CC commun à valeurs distinctes ; l’export minimal inspecté ne borne pas la configuration utilisateur. L’utilisateur a confirmé le fonctionnement dans l’émulateur et approuvé la disposition finale à deux octaves (« parfait comme ça »). Cela ne valide pas le nouveau firmware sur le FM-1 physique.

Format courant natif v9/FMP9 (10 120 octets FM-1, 10 156 SMK-37), FMC6/JSON v6 (10 031 octets), identité `fm1-midi/6;configuration/6`. Migrations natives 2–8, FMC2–5 et JSON v1–5 conservées. Les huit anciennes entrées FMP8/FMC5/JSON5 sont replacées par touche physique : valeurs préservées, noms abrégés aux cinq premiers caractères, autres touches initialisées à 1–26. Les formats précédant la sélection la laissent désactivée. Carte flash et limite compressée 3 840 octets conservées. Détails : [ARCHITECTURE.md](ARCHITECTURE.md#persistance-et-protocole-ct).

**[T]** Les sources applicatives de `f471e85` ont passé 36 groupes de la suite (`app/build/instruments-feedback-tests.log`) : host FM-1/USB/SMK37, stockage, codecs/migrations, profils, typecheck/build React, WASM et scénarios. Simulations OTA/update-loader rejouées sur le nouveau package après compilation : réussies. Chrome réel : édition des 26 noms, envoi/relecture, choix local et reçu sur câble virtuel, maintien Maj+clic, vues ordinateur/mobile sans débordement horizontal. Le clic artificiel doit durer le temps d’un scan UI (100 ms dans le test). Tests framebuffer : cinquième lettre visible de la première noire et de la dernière blanche dessinée ; une sélection T27 modifie le bandeau sans ajouter de touche au dessin. Les artefacts peuvent être absents dans un autre clone ; les commandes de reprise sont en bas. Aucun test relancé pour ce checkpoint documentaire.

**[T]** Build matériel BLE standard avec deux octaves et retour Loopy réussi : `82C00658`, package `app/build/ctl.fwsc`, SHA-256 `de3d13522caa46b61333675b9829f679fae0a101e917afe1f6d337f3bacde9b6`. Image 535 008 octets, RAM données 92 800/98 304, pool 279 048/344 064 ; contrôles linker/registres et simulations OTA/update-loader réussis. Log : `app/build/instruments-feedback-hardware.log`. Ce package remplace les artefacts locaux antérieurs ; il n’identifie pas le firmware installé sur l’appareil.

**[T]** Tests spécifiques au retour : valeur 0 et 127, canal explicite/général, autre canal/CC/type ignoré, répétition, valeur inconnue, doublons stables, sélection reçue aide fermée puis réouverture, rafraîchissement du choix visible ou T27 non dessinée, pas de sortie MIDI sur USB/BLE/TRS, pas de modification des encodeurs même avec un CC partagé et aucune sauvegarde après attente d’autosave. Désactivation : MIDI thru normal. Harness C sous AddressSanitizer/UndefinedBehaviorSanitizer réussi. Chrome : CC entrant via le câble virtuel → framebuffer strictement identique au choix local, sans retour de CC. Capture : `app/build/tests/emulator-instrument-feedback.png`. Les essais physiques iPad/Loopy restent à faire ; aucun projet Loopy utilisateur modifié.

**Prochaine étape :** configurer dans Loopy une action Send MIDI Message vers le FM-1 à chaque choix, avec le canal/CC commun et la valeur affichée dans l’éditeur. Procédure : [EDITOR.md](EDITOR.md#retour-de-sélection-depuis-loopy). Pour reprendre en simulation : recharger l’émulateur et `/editor/` sans cache, connecter le simulateur, relire, configurer puis envoyer ; Maj+clic sur T1 verrouille le maintien, nouveau Maj+clic le libère. Validation physique du LCD, de l’ergonomie et du retour USB/BLE après autorisation spécifique au package/appareil/hash seulement. Aucun blocage logiciel identifié ; pas d’accès direct à l’iPad dans cette session. L’affectation des contrôles aux instruments reste reportée et la reconnexion ne demande pas automatiquement l’état courant à Loopy.

## Huit modes de contrôles [C/T]

Livrés par `5571816`, conservés dans `f471e85`. Huit overlays indépendants des quatre banques, sélecteurs globaux appui/maintien/hybride, couches ordonnées, LEDs, propriété des Note Off et pickup MASTER. Paramètres des encodeurs alignés sur le classique ; anneaux LCD résolus selon l’affectation effective. Utilisation : [EDITOR.md](EDITOR.md#huit-modes-de-contrôles) ; architecture et formats courants : [ARCHITECTURE.md](ARCHITECTURE.md). Les régressions sont incluses dans les 36 groupes ci-dessus ; cela ne valide pas leur fonctionnement matériel.

Le firmware installé sur l’appareil reste celui de la section BLE ci-dessous. La copie de restauration du build `4B355ABD` est hors dépôt : `../firmware-backups/FM-1_600_BLE_4B355ABD_sources-813ffb9/`. Ne pas identifier un package récent avec un ancien rapport de build ; utiliser l’empreinte de la section courante.

## Livré [C/T]

- 4 banques × 4 encodeurs, CC 0–119, canal Général ou 1–16, noms ASCII 8 caractères ; absolu, relatif offset 64 et complément à deux. SELECT/FX changent de banque par défaut.
- Accélération CTL/douce/désactivée ; interpolation absolue 0–2 000 ms, coalescée à 10 ms ; feedback configurable, banques inactives comprises.
- 27 touches et boutons : CC/Note momentané ou toggle, PC, macro, banque, profil, désactivé ou CTL original. HOME/REC réservés ; canal/numéro capturés pour le relâchement.
- LEDs auto/off/on/feedback ; 4 macros de 8 étapes CC/Note/PC, délais cumulés ≤30 s, une active, remplacement/panic/libération des notes et arrêt de sécurité après 31 s.
- 4 profils A/B ; format courant et migrations décrits dans ARCHITECTURE ; transferts SysEx validés avant activation.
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
- Les rôles CTL restent le socle ; les modes peuvent réassigner les rotations SELECT/ALGORITHM/PRESET dans Play et MASTER avec pickup. Pas de sélection de banque par MIDI entrant ; le retour d’instrument Loopy est pris en charge sur son canal/CC configuré, sans demande automatique d’état à la reconnexion.
- Feedback commun aux ports par canal/message, thru CTL conservé ; pas de couleurs LED arbitraires. Autosave CTL des valeurs reçues encore présent.
- `plat_midi_out_link()` signale une nouvelle connexion USB, pas un débranchement immédiat ni une perte BLE. Livraison des Note Off sous coupure/saturation, débit réel, piles, LCD et pauses flash à tester.
- Huit modes implémentés ci-dessus ; plus de huit et profil unique non adoptés. Ne pas réserver CC 119 : c'était un exemple de commande distante, non décidé/implémenté.

## Reproduire sans réexplorer

Guide opératoire : [GUIDE_TEST_FM1.md](GUIDE_TEST_FM1.md) — prérequis, rebuild/refresh de l'émulateur, packages USB/BLE, installation locale et premier mapping Loopy. Ajout documentaire uniquement ; aucun nouveau build, test firmware ou flash effectué pour ce guide.

Depuis la racine, avec dépendances déjà installées :

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh
npm --prefix editor run build
.venv/bin/python -m http.server 8000 --bind 127.0.0.1 --directory app/build/emu
```

Émulateur `/`, **Switch on**, éditeur `/editor/`, même origine ; recharger sans cache après rebuild. Test navigateur : `CHROME_BIN='/chemin/vers/Chrome' node tests/host/editor_browser_test.mjs` (serveur/profil temporaires). Build matériel : définir aussi `JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain"`, `FM1B_ISOLATE=1`, puis `PYTHON=.venv/bin/python ./build.sh` ou `--no-ble`. Autorisations externes selon `AGENTS.md`. Préparation des dépendances/détails : [../BUILDING.md](../BUILDING.md).
