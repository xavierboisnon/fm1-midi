# État du projet — point de reprise

Mis à jour le **2026-12-06**. Base source : `db0e75e` (**v0.1.2**), avec l’ajout Expression non commité décrit ci-dessous. Le firmware installé reste la release 0.1.2 ; les modifications locales nécessitent leur propre validation physique. Vérifier `git status` à chaque reprise.

Preuves : **[C]** code ; **[T]** test observé ; **[F]** fichier utilisateur inspecté ; **[U]** déclaration utilisateur ; **[H]** non validé ; **[P]** proposition. Ne pas transformer une discussion en fonctionnalité acquise.

## Touches expressives par mode — 2026-12-06 [C/T]

Ajout en cours non commité : onglet **Expression**, 8×27 gestes indépendants des affectations ordinaires, héritage KEEP, reprise ordinaire et désactivation. Appui sans message/CC/Note/PC ; CC/Note momentané ou bascule ; valeur/vélocité fixe ou mesurée avec plage/courbe. Pression vers CC/poly AT/pression de canal/pitch bend dérivé, canal indépendant, plage inversable, courbe, lissage et retour immédiat/progressif/conservé. Exemple CC20 activation + CC21 intensité sans note. Les destinations restent capturées pendant les changements de mode ; scan forcé si les réglages tactiles classiques sont éteints, événements analogiques précoces/tardifs absorbés, panic et retours interrompus traités. Fonctionne sur toutes les pages du FM-1, dont séquenceur ; sélection d’instrument et sélecteurs prioritaires. Pas d’allocation MPE, de destinations multiples pour une pression ni d’extension du chemin SMK-37. Limite physique : 20 touches avec pression, sept avec vélocité seule.

Formats courants : natif **v10/FMPA** (15 304 octets FM-1, 15 340 SMK-37), **FMC7/JSON7** (15 215 octets), identité `fm1-midi/7;configuration/7`. Anciens formats importés sans expression active. Stockage compressé limité à 3 840 octets, refus sans activation si trop rempli. Projet actif placé dans PLAT_POOL et cinq candidats de configuration/profils mutualisés pour préserver les marges mémoire. Guide et détails de fonctionnement : [EDITOR.md](EDITOR.md#touches-expressives), [ARCHITECTURE.md](ARCHITECTURE.md#expression--runtime-ct).

[T] Suite finale : **38 groupes réussis**, aucun groupe sauté (`app/build/expression-tests.log`), dont harness FM-1/SMK-37, migrations FMP9/FMC6/JSON6, codecs C/JS, profils, refus atomiques, builds host/web, OTA/update-loader et test WASM du vrai scan avec vélocité/aftertouch classiques éteints, pression sans note, priorité instrument, propriété après changement de mode et page séquenceur. Chrome : édition du preset, transfert/relecture SysEx, activation et pression sans Note On, retour progressif et absence de débordement à 390 px ; suite navigateur entière réussie (`expression-browser.log`). Capture `app/build/tests/editor-expression.png` inspectée.

[T] Builds matériels finaux Bluetooth et USB réussis, build **3CB16187** ; contrôles linker/registres et SHA-256 contre sidecars réussis. Bluetooth : image 537520 B; RAM code .ram_text 7604 B of 32768; RAM .data+.bss 82728 B of 98304; pool 276232 B of 344064. USB : image 395796 B; RAM code .ram_text 3408 B of 32768; RAM .data+.bss 32424 B of 98304; pool 251648 B of 344064. Logs `app/build/expression-hardware-ble.log` et `expression-hardware-usb.log`. Paquets de développement locaux, pas une release publiée. Les simulations OTA/update-loader de la suite utilisent les paquets disponibles au lancement de la suite ; aucun essai physique de ces nouveaux paquets.

Firmware installé inchangé : **0.1.2 BLE CC197DC6**, décrit dans la section release ci-dessous. Le nouvel éditeur exige le nouveau firmware configuration/7 et refuse l’ancien. Aucun commit, publication ou flash effectué pour l’expression. Prochaine étape : recharger l’émulateur et l’éditeur sans cache, essayer les gestes ; préparer ensuite une release et un essai Loopy physique sur autorisation distincte d’installation. Les anciens paragraphes de validation ci-dessous décrivent leurs versions historiques.

## XKontrol : démarrage et versions — 2026-12-06 [C/T]

`APP_NAME` = XKontrol ; `app_splash()` affiche uniquement le nom (casse préservée par FONT_B doublée) et la version précédée de v, sans phrase ni soulignement. La version est unique dans `app/version.h` : **0.1.0**. **[U/C]** Pendant 0.x : MINOR pour fonctions ou ruptures, PATCH pour correctifs compatibles ; 1.0.0 décidé explicitement. Les détails et commandes appartiennent à [VERSIONING.md](VERSIONING.md).

`tools/version.py` calcule le Git describe du tag exact de la version courante, ignore les anciens tags CTL et ajoute dirty pour les modifications suivies/non suivies/sous-modules. Avant le premier tag : `0.1.0-dev-g<commit>`. Identifiant actuel observé : `v0.1.0-dev-g2c70128-dirty`. `build.sh --version` affiche l’identifiant sans compilation. `tools/build_xkontrol.py` alimente le builder fm1-base inchangé et génère `app/build_version.h` (ignoré, intégré au build ID). Écritures atomiques avec temporaires uniques pour les builds concurrents. Le firmware, host, web et RFM1 utilisent la même valeur ; chaque artefact a un sidecar `.version.json` avec version, commit, dirty/release, build ID, révisions base/BSP, options de cible et SHA-256.

Une release exige trois composantes 0–99, correspondance avec `app/version.h`, dépôt propre et tag exact à HEAD. Aucun commit/tag/push/publication n’est créé par les builds. Les tests de release manipulent uniquement des dépôts temporaires. La CI a été adaptée pour les tags à trois composantes, les noms RFM1 et les sidecars de firmware ; aucune exécution GitHub Actions ni publication effectuée. Les tags historiques CTL-1 restent intacts. Le format de configuration reste v9/FMC6 ; aucun changement de carte flash ou d’identité de paquet.

**[T]** 37 groupes applicatifs réussis (`app/build/version-tests.log`), dont sept tests de versionnage en Git isolé : tags/distance, tags CTL ignorés, dirty/non suivi, release propre/tag exact/version cohérente, prochaine version mineure, limites et écriture concurrente. Builds host, web et RFM1 réussis. Test SysEx WASM : version companion strictement égale au sidecar et SHA-256 du WASM vérifié. Capture native du splash inspectée : `app/build/tests/splash-xkontrol/startup.png`. Refus réel de `--release 0.1.0 --host` sur le dépôt de travail non propre vérifié, sans compiler une release.

**[T]** Build matériel BLE versionné réussi : **8B5667A2**, `app/build/ctl.fwsc`, SHA-256 `055aef6a40eae684adb33368a4dfb2eaea8135b8a40a4bfc78b5449d81218911`. Image 535 136 octets, RAM données 92 800/98 304, pool 279 048/344 064 ; contrôles linker/registres réussis. Métadonnées vérifiées contre les artefacts host/web/firmware, plus RFM1. Simulations OTA/update-loader rejouées sur ce package : réussies. Logs : `app/build/version-hardware.log`, `version-ota.log`, `version-loader.log`. Ce package remplace l’artefact local 82C00658 ci-dessous. Aucun essai physique pour ces changements et aucune installation effectuée.

**Prochaine étape :** recharger l’émulateur sans cache et poursuivre les essais en 0.1.0-dev. Une prochaine release numérotée ou un passage à 1.0.0 reste une décision explicite ; les changements en cours doivent être commités avant un éventuel tag. Pour reprendre : `PYTHON=.venv/bin/python sh build.sh --version`, puis les commandes de build/test en bas de ce document. Le splash est capturé par le host mais effacé pendant `boot()` avant le premier rendu visible du navigateur ; ne pas interpréter son absence à l’écran de l’émulateur comme un échec du versionnage.

## Release 0.1.2 publiée et installée — 2026-12-06 [T]

Correctifs autosave et runtime embarqué commités dans ff4012e ; version-only db0e75e20ffdfc90c6fd0314a4045e91231e2640. Tag annoté v0.1.2 poussé sur origin ; main distante non poussée (quatre commits locaux en avance). Release publique : https://github.com/xavierboisnon/fm1-midi/releases/tag/v0.1.2. Workflow 47668424759 terminé avec succès (compilations USB/BLE/RFM1, tests, signatures, vérifications et publication). Ancien brouillon v0.1.1 conservé, tag immuable.

Paquet Bluetooth publié téléchargé dans app/build/published-0.1.2/ctl-0.1.2.fwsc (616 816 octets), build CC197DC6, identité FM-1_6000102, SHA-256 8864875c2554d586c9f0929ab5565beacae1924f24e1f508547a5b813ae5e09a. Empreinte comparée au sidecar et SHA256SUMS ; version 0.1.2, release propre, commit et dépendances épinglées vérifiés. gh attestation verify réussi sur ce paquet avec workflow zvenson/fm1-build/.github/workflows/build.yml, source-ref refs/tags/v0.1.2 et source-digest exact ; rapport ignoré app/build/published-0.1.2/attestation.json.

USB physique avant confirmation : FM-1_6000100 [running], port Felucca. Même matériel et backup confirmé, support LCD inchangé. Installation du paquet publié et du SHA-256 ci-dessus explicitement approuvée puis effectuée le 2026-12-06 : écriture 100 %, redémarrage réussi, `done: the FM-1 runs FM-1_6000102`. Vérification USB : FM-1_6000102 [running], port Felucca. Lecture companion physique : XKontrol 0.1.2, protocole 3, éditeur fm1-midi/6 et configuration/6 ; version égale au sidecar approuvé. Comportement des encodeurs et LEDs ainsi que splash à confirmer par observation utilisateur après plus de dix secondes dans un même mode. Métriques skills release-flash/flash : aucune exécution enregistrée au moment de lecture.

## Corrections réunies pour 0.1.2 — 2026-12-06 [C/T]

À la demande de l’utilisateur, reprise de la publication après correction du blocage CI. app/modes.c remplace l’appel au memmove absent du runtime embarqué par un décalage explicite des structures, dans le sens compatible avec leur chevauchement. Les scénarios de modes couvrent le retrait hors ordre et le dernier maintien. La CI défaillante compilait d’abord USB-only ; les installations locales précédentes utilisaient BLE : leur succès ne validait pas cette variante USB-only.

Correctif autosave des encodeurs de modes inclus ; test de non-régression WASM pour les sept rôles. Suite applicative complète 37 groupes réussie après les deux corrections, app/build/release-fix-tests.log. Préparation prévue en 0.1.2, sans déplacement du tag v0.1.1 en brouillon. FM-1 encore en 0.1.0, aucune nouvelle autorisation appareil/paquet/hash reçue.

## Ralentissement et LEDs après quatre secondes dans un mode — 2026-12-06 [U/C/T]

[U] Sur le FM-1 encore en 0.1.0, les encodeurs fonctionnent à l’activation du mode puis deviennent lents avec toutes les LEDs scintillantes après environ cinq secondes ; le défaut persiste jusqu’au changement de mode, qui accorde de nouveau quelques secondes normales.

[C] Cause identifiée dans input() : le chemin des quatre encodeurs de mode appelait mark_dirty() puis continue, sautant ui.act_t. Dès AUTOSAVE_QUIET (4000 ms), chaque rotation rendait donc la configuration dirty sans signaler l’activité, autorisant project_save à chaque frame de rotation. Les valeurs de modes sont pourtant runtime-only. Les trois autres encodeurs de modes ne rafraîchissaient pas non plus ui.act_t. Correction : helper mode_encoder_turn commun aux sept rôles, activité et indication de touche rafraîchies, aucune mise en dirty pour une valeur temporaire. Pas de changement de format ni de réglage appareil.

[T] Test WASM via protocole réel : les sept rôles ne salissent pas la configuration ; une modification persistante distincte reste dirty pendant plus de huit secondes de rotations, puis est sauvegardée après quatre secondes de repos. Test échouant contre ui.c précédent et réussi après restauration du correctif. Suite complète 37 groupes réussie, log app/build/mode-activity-tests.log ; builds host/web inclus. Le premier correctif de calcul par cran est distinct et ne suffit pas à résoudre ce cycle d’autosave. Aucun flash pour ce changement ; FM-1 toujours en 0.1.0. Publication encore bloquée par memmove côté build matériel, voir ci-dessous. Nouveaux changements non commités.

## Publication 0.1.1 bloquée par la CI — 2026-12-06 [T]

Correctif accélération commité avec autorisation : `86f4f9d`. Version-only commit `c743d6ef9a8bc96806635d7239d92e6505a54716`, version 0.1.1 ; tag annoté `v0.1.1` poussé uniquement sur origin (xavierboisnon/fm1-midi). Branche main locale en avance de deux commits, branche distante non poussée. Sept tests de versionnage rejoués avec succès ; suite 37 groupes précédente réutilisée pour le correctif inchangé.

Aucun lancement automatique après le push du tag observé ; workflow déclenché explicitement sur le même tag, run `47667567040` : https://github.com/xavierboisnon/fm1-midi/actions/runs/47667567040. Préparation réussie, release v0.1.1 créée en brouillon ; build matériel en échec avant tests/signatures/publication : `undefined reference to memmove` dans modes_switch, app/modes.c:121, puis `relocation truncated to fit: R_PI32V2_LONG_JUMP_23M2` et `build: pi32v2/bin/ld failed`. Log conservé dans app/build/release-0.1.1-ci-failed.log (ignoré). Aucun paquet publié ni téléchargé, aucune nouvelle installation. USB observé avant préparation : FM-1_6000100 [running], port Felucca ; firmware installé reste XKontrol 0.1.0 BLE.

Workflow arrêté conformément au skill release-flash sur échec CI, sans repli sur un build local. Prochaine correction nécessaire : remplacer le déplacement chevauchant de mode_holds par une copie compatible avec le runtime embarqué, valider les retraits de modes et les builds matériels USB/BLE, puis préparer une nouvelle release sans déplacer le tag v0.1.1 existant.

## Correctif accélération CTL — 2026-12-06 [C/T/U]

[U] Après installation 0.1.0, l’utilisateur rapporte plusieurs tours nécessaires pour atteindre les extrêmes, contrairement au précédent firmware. [T] Lecture companion sans écriture de la configuration physique : encodeurs absolus, accélération rapide CTL, interpolation nulle ; modes activés, quatre premières affectations du mode initial en CC absolu rapide. Copie privée ignorée dans app/build/tests ; aucun réglage appareil modifié.

[C/T] Défaut reproduit : advanced_turn et modes_turn_exact mesuraient le délai entre lots de crans sans le diviser par leur nombre, contrairement à accel() dans ui.c. Quatre crans reçus en 40 ms doivent utiliser 10 ms par cran (multiplicateur CTL x6), pas 40 ms (x2). Correctif appliqué aux deux chemins ; types relatifs et bypass exact conservent leur comportement. Ce défaut existe aussi dans le chemin classique antérieur ; le regroupement réel des crans sur l’appareil n’a pas été mesuré, donc le lien causal complet avec la différence entre les deux firmwares reste à confirmer physiquement.

[T] Nouveau test classique échouant avant correction puis réussi ; tests de lots positifs/négatifs, mode doux, désactivé et bypass exact pour les overlays. Harness FM-1 et SMK37 réussis, suite applicative complète réussie (app/build/acceleration-tests.log), incluant builds host/web et scénarios. Simulations de mise à jour de la suite utilisent le paquet 0.1.0 existant, pas un firmware matériel corrigé. Aucun nouveau build matériel ni flash pour ce correctif. Prochaine étape : commiter le correctif puis préparer une nouvelle release et la valider sur le FM-1 avec approbation du paquet exact.

## Release locale 0.1.0 préparée — 2026-12-06 [T]

Tag annoté local `v0.1.0` sur `f5ea7d1cec08953f6e3cf5e55325cc7a9938e84b` ; aucune publication ni push. Package FM-1 BLE `app/build/ctl-0.1.0.fwsc`, identité `FM-1_6000100`, build `A0D18D82`, SHA-256 `a4f8deab7c2f10fd1f5084fb9cbba581f970722930ef8e545b29f47251297071`. Sidecar vérifié : release propre, version 0.1.0, commit et dépendances épinglées. Image 535 088 octets, RAM données 92 800/98 304, pool 279 048/344 064 ; contrôles linker/registres réussis. Deux avertissements de compilation : déclaration implicite de memmove et variable supply_t inutilisée ; aucune source modifiée.

Sept tests de versionnage rejoués avec succès ; validation applicative/émulateur précédente réutilisée pour les mêmes sources. Simulations OTA et update-loader réussies sur ce paquet exact (alias canonique `ctl.fwsc` actualisé). Logs : `app/build/release-version-tests.log`, `release-0.1.0-hardware.log`, `release-0.1.0-ota.log`, `release-0.1.0-loader.log`. USB observé avant préparation : `FM-1_600 [running]`, port Felucca. Référence matérielle et accessibilité du backup réutilisées selon AGENTS.md. Compatibilité LCD conservée via le BSP inchangé. **Installation approuvée puis effectuée le 2026-12-06** : écriture 100 %, redémarrage, résultat `done: the FM-1 runs FM-1_6000100`. Vérification USB : `FM-1_6000100 [running]`, port Felucca. Lecture companion physique : **XKontrol 0.1.0**, protocole 3, éditeur fm1-midi/6 et configuration/6. La version runtime correspond au sidecar approuvé ; écran de démarrage et comportement MIDI/Loopy restent à observer par l’utilisateur. Aucun push ni publication GitHub.

## Sélection d’instrument : clavier complet — 2026-12-06 [C/T]

Implémentation en source. Maintenir T1 (touche la plus à gauche) ouvre l’aide LCD ; chacune des 26 autres touches T2–T27 envoie une fois le CC commun avec sa valeur, sans message au relâchement. Toutes les touches sont proposées d’office, valeurs 1–26 par défaut, noms ASCII de cinq caractères. Les actions/sélecteurs de touches sont temporairement remplacés, les contrôles gardent leurs affectations. Pas de mode Instrument permanent. Chemin FM-1 uniquement, pas d’activation par le clavier SMK-37.

**[C/T] Retour Loopy ajouté :** réception du même canal/CC que la sélection, valeur → instrument. USB/BLE/TRS pris en charge ; valeur inconnue ignorée, répétition sans nouvelle annonce, doublons : choix courant s’il correspond puis première touche. Pendant T1, le bandeau et la touche suivent immédiatement ; hors maintien, annonce brève du nom sans ouvrir l’aide. Le CC est consommé avant contrôles/synthé/MIDI thru pour éviter les rebonds USB/BLE. Aucun nouvel envoi de sélection ni dirty/autosave. Fonction désactivée : routage ordinaire restauré. Aucun changement de format ni nouveau réglage ; Loopy doit envoyer les valeurs attendues. Procédure : [EDITOR.md](EDITOR.md#retour-de-sélection-depuis-loopy).

Éditeur : 26 champs de nom directs et stables, valeurs affichées en lecture seule, canal/CC commun, activation et aperçu complet. Plus de sélecteur d’entrée ni d’affectation de touche. Cliquer une touche ou un nom vertical de l’aperçu place le curseur dans son champ. LCD révisé après retour utilisateur : deux octaves F–E sur deux rangées, noms verticaux agrandis et gras directement dans les touches, sans clavier miniature séparé. Bandeau contrasté de 32 pixels : dernier choix en grands caractères (nom ou Tn si vide). T1–T24 sont dessinées ; T25–T27 restent actives et éditables, leur sélection affiche leur nom dans le bandeau. La grille puis la vue à 26 petites colonnes ont été remplacées. Usage : [EDITOR.md](EDITOR.md#sélection-dinstrument) ; besoin : [SELECTION_INSTRU.md](SELECTION_INSTRU.md).

**[U]** Loopy gère déjà la sélection exclusive sur un CC commun à valeurs distinctes ; l’export minimal inspecté ne borne pas la configuration utilisateur. L’utilisateur a confirmé le fonctionnement dans l’émulateur et approuvé la disposition finale à deux octaves (« parfait comme ça »). Cela ne valide pas le nouveau firmware sur le FM-1 physique.

Format antérieur à l’expression : natif v9/FMP9 (10 120 octets FM-1, 10 156 SMK-37), FMC6/JSON v6 (10 031 octets), identité `fm1-midi/6;configuration/6`. Migrations natives 2–8, FMC2–5 et JSON v1–5 conservées. Les huit anciennes entrées FMP8/FMC5/JSON5 sont replacées par touche physique : valeurs préservées, noms abrégés aux cinq premiers caractères, autres touches initialisées à 1–26. Les formats précédant la sélection la laissent désactivée. Carte flash et limite compressée 3 840 octets conservées. Détails : [ARCHITECTURE.md](ARCHITECTURE.md#persistance-et-protocole-ct).

**[T]** Les sources applicatives de `f471e85` ont passé 36 groupes de la suite (`app/build/instruments-feedback-tests.log`) : host FM-1/USB/SMK37, stockage, codecs/migrations, profils, typecheck/build React, WASM et scénarios. Simulations OTA/update-loader rejouées sur le nouveau package après compilation : réussies. Chrome réel : édition des 26 noms, envoi/relecture, choix local et reçu sur câble virtuel, maintien Maj+clic, vues ordinateur/mobile sans débordement horizontal. Le clic artificiel doit durer le temps d’un scan UI (100 ms dans le test). Tests framebuffer : cinquième lettre visible de la première noire et de la dernière blanche dessinée ; une sélection T27 modifie le bandeau sans ajouter de touche au dessin. Les artefacts peuvent être absents dans un autre clone ; les commandes de reprise sont en bas. Aucun test relancé pour ce checkpoint documentaire.

**[T]** Build matériel précédent pour deux octaves/retour Loopy, remplacé localement par le build versionné ci-dessus : `82C00658`, package `app/build/ctl.fwsc`, SHA-256 `de3d13522caa46b61333675b9829f679fae0a101e917afe1f6d337f3bacde9b6`. Image 535 008 octets, RAM données 92 800/98 304, pool 279 048/344 064 ; contrôles linker/registres et simulations OTA/update-loader réussis. Log : `app/build/instruments-feedback-hardware.log`. Ce package remplace les artefacts locaux antérieurs ; il n’identifie pas le firmware installé sur l’appareil.

**[T]** Tests spécifiques au retour : valeur 0 et 127, canal explicite/général, autre canal/CC/type ignoré, répétition, valeur inconnue, doublons stables, sélection reçue aide fermée puis réouverture, rafraîchissement du choix visible ou T27 non dessinée, pas de sortie MIDI sur USB/BLE/TRS, pas de modification des encodeurs même avec un CC partagé et aucune sauvegarde après attente d’autosave. Désactivation : MIDI thru normal. Harness C sous AddressSanitizer/UndefinedBehaviorSanitizer réussi. Chrome : CC entrant via le câble virtuel → framebuffer strictement identique au choix local, sans retour de CC. Capture : `app/build/tests/emulator-instrument-feedback.png`. Les essais physiques iPad/Loopy restent à faire ; aucun projet Loopy utilisateur modifié.

**Prochaine étape :** configurer dans Loopy une action Send MIDI Message vers le FM-1 à chaque choix, avec le canal/CC commun et la valeur affichée dans l’éditeur. Procédure : [EDITOR.md](EDITOR.md#retour-de-sélection-depuis-loopy). Pour reprendre en simulation : recharger l’émulateur et `/editor/` sans cache, connecter le simulateur, relire, configurer puis envoyer ; Maj+clic sur T1 verrouille le maintien, nouveau Maj+clic le libère. Validation physique du LCD, de l’ergonomie et du retour USB/BLE après autorisation spécifique au package/appareil/hash seulement. Aucun blocage logiciel identifié ; pas d’accès direct à l’iPad dans cette session. L’affectation des contrôles aux instruments reste reportée et la reconnexion ne demande pas automatiquement l’état courant à Loopy.

## Huit modes de contrôles [C/T]

Livrés par `5571816`, conservés dans `f471e85`. Huit overlays indépendants des quatre banques, sélecteurs globaux appui/maintien/hybride, couches ordonnées, LEDs, propriété des Note Off et pickup MASTER. Paramètres des encodeurs alignés sur le classique ; anneaux LCD résolus selon l’affectation effective. Utilisation : [EDITOR.md](EDITOR.md#huit-modes-de-contrôles) ; architecture et formats courants : [ARCHITECTURE.md](ARCHITECTURE.md). Les régressions sont incluses dans les 36 groupes ci-dessus ; cela ne valide pas leur fonctionnement matériel.

Le firmware installé sur l’appareil est désormais XKontrol 0.1.2 BLE, build CC197DC6, décrit dans la section release publiée ci-dessus. La copie de restauration du build `4B355ABD` est hors dépôt : `../firmware-backups/FM-1_600_BLE_4B355ABD_sources-813ffb9/`. Ne pas identifier un package récent avec un ancien rapport de build ; utiliser l’empreinte de la section courante.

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
