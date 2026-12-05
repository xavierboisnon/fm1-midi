# Architecture : FM-1 comme contrôleur MIDI personnalisable

Audit local du 5 décembre 2026. Objectif : préparer un contrôleur universel destiné principalement à Loopy Pro, sans changer le firmware existant.

## Périmètre et niveau de preuve

- **[V-code]** : constat dans les sources présentes, avec chemins de référence. Un commentaire matériel constitue une information de l'amont, pas une mesure sur notre appareil.
- **[V-test]** : commande exécutée pendant cet audit et résultat observé sur ce Mac.
- **[H]** : hypothèse ou comportement à valider, notamment sur FM-1 et iPad.
- **[P]** : proposition pour le futur firmware ; non implémentée.

Révisions examinées : CTL-1 `57fac24b5c1c6f1d013f655cdc703e17ca0120f9`, fm1-base `d5d27c66a29020ba902832b9a3f64f1d0cccf3d5`, felucca-bsp `a3516dff5c892cf8cee690c288e8160fe6b2048d`. Les sous-modules sont initialisés. L'analyse couvre les couches, interfaces, chemins actifs et services optionnels ; elle ne constitue pas une revue ligne par ligne des piles radio et du synthétiseur tiers.

Aucun appareil n'a été flashé, aucun bootloader modifié, aucun SDK téléchargé, aucun conteneur lancé. Seuls ces documents et les sorties locales de compilation/tests sont produits. Les navigateurs, Loopy Pro, la radio et les variantes physiques du FM-1 ne sont pas validés par les tests logiciels.

## Organisation et dépendances

| Couche | Fichiers et rôle vérifiés [V-code] | Intérêt pour le projet |
| --- | --- | --- |
| Application CTL-1 | [`app/app.h`](../app/app.h), [`app/app.c`](../app/app.c), [`app/fm1.toml`](../app/fm1.toml) : contrat, configuration, assemblage | Point de départ fonctionnel |
| Réglages | [`app/project.c`](../app/project.c) : défauts, validation, chargement/sauvegarde | Remplacer progressivement le modèle figé par des profils versionnés |
| UI et contrôle | [`app/ui.c`](../app/ui.c) : entrées, MIDI entrant, pages, LEDs, autosave, annonces | Réutilisable, mais fortement couplé ; principal chantier de séparation |
| Moteur musical | [`app/engine.c`](../app/engine.c) : horloge, arpégiateur, séquenceur euclidien quatre pistes, modulation | Optionnel pour un contrôleur Loopy ; conserver au début pour éviter les régressions |
| Son local | [`app/dsp/gm.c`](../app/dsp/gm.c), `app/dsp/eas/` : Sonivox EAS et banque GM | Utile pour diagnostiquer ; pas nécessaire au routage MIDI |
| Plateforme fm1-base | [`base/include/plat.h`](../base/include/plat.h), `base/device/` | Abstraction des commandes, MIDI, écran, temps, stockage, radio |
| BSP | `base/bsp/chip/`, `base/bsp/boards/fm1/` | Registres, interruptions, USB, scan physique, flash, audio, LCD |
| Simulation | [`base/host/plat_host.c`](../base/host/plat_host.c), [`app/host.c`](../app/host.c) | Même application exécutée sur Mac et WASM avec entrées simulées |
| Web | `base/web/emu/`, `app/web/emu/`, [`tools/emu_page.py`](../tools/emu_page.py) | Page commune, AudioWorklet, transport MIDI et personnalisation CTL-1 |
| Outillage | [`build.sh`](../build.sh), [`base/tools/build.py`](../base/tools/build.py), `tests/`, `base/tests/` | Génération, compilation, vérifications et packaging |
| Distribution | `web/`, `tools/make_pages.py`, `tools/publish_pages.sh`, `.github/workflows/` | Installateur, documentation et publication ; hors exécution de cet audit |

**[V-code]** Le firmware matériel est un assemblage C « unity » : `base/device/unity.c` inclut les couches BSP/plateforme, puis `app.c`, qui inclut `project.c`, `engine.c` et `ui.c`. Le DSP est compilé séparément à `-O2`. Les fonctions graphiques et certains utilitaires sont visibles par ordre d'inclusion : ce ne sont pas tous des modules C indépendants. Extraire un fichier exige de déclarer ses dépendances et d'éviter les collisions de symboles statiques.

**[V-code]** `app.h` définit les callbacks : initialisation, audio, UI, entrées seules et, ici, tick à 1 kHz. `main_fm1.c` appelle l'UI à intervalle d'au moins 16 ms, les entrées entre les images ; le rendu audio et le tick sont des chemins interruptibles. Le bloc audio CTL-1 vaut 256 échantillons, environ 5,8 ms à 44,1 kHz. `plat_lock()` protège les données partagées. L'éditeur, le stockage et le dessin doivent rester hors interruption.

**[V-code]** Dépendances actives : fm1-base et BSP épinglés par sous-modules ; Pillow pour les polices ; Sonivox pour le GM ; pile BLE du SDK JieLi sélectionnée par `ble = true`, `ble_central = true`. Les builds host/web utilisent un substitut Bluetooth et n'incorporent pas les bibliothèques JieLi. Le mode matériel sans BLE évite ces bibliothèques mais nécessite encore les fichiers SDK de packaging.

**[V-code]** fm1-base contient aussi `bt/` (pile propre optionnelle), `wifi/`, `link/`, FatFs/SD, USB host, console, backup, mirror et companion. Leur présence dans l'arbre ne signifie pas leur activation par CTL-1. Ne pas ajouter ces fonctionnalités comme dépendances du contrôleur par défaut. Les licences et crédits sont décrits dans [`LICENSING.md`](../LICENSING.md), `base/LICENSING.md`, `base/bsp/LICENSING.md` et les notices des composants. Conserver ces notices et vérifier les licences par fichier avant toute distribution ou activation d'une autre pile.

## Commandes physiques et limites matérielles

| Ressource FM-1 | Fait vérifié dans le code [V-code] | Conséquence / limite |
| --- | --- | --- |
| Encodeurs | Sept rôles `EN_SELECT`, `EN_ALGO`, `EN_PRESET`, `EN_K1..4` dans `plat.h` | Sept encodeurs accessibles ; CTL-1 n'offre que quatre encodeurs de banque, les trois autres pilotent banque/page, canal et programme |
| Boutons | Quatorze rôles `B_*` | Assignation future possible, avec une commande d'accès à la configuration et au panic à conserver |
| Clavier | 27 touches, F3 à G5, états binaires et sensing analogique via `APP_TOUCH` | Notes, vélocité et pression existantes ; qualité réelle à mesurer sur l'appareil |
| MASTER | Potentiomètre absolu exposé sur 0..4096 | Pas un encodeur ; un changement de profil exige une politique de reprise de valeur |
| Écran | LCD classe ST7789, 240 × 240, RGB565, SPI/DMA | Noms courts et rafraîchissement partiel ; écran non tactile dans l'interface disponible |
| LEDs | Masques boutons/touches ; PLAY possède une seconde LED verte | Pas d'API RGB arbitraire ni d'anneaux d'encodeurs dans le FM-1 décrit par le code |
| MIDI | USB bidirectionnel, BLE, TRS **entrée uniquement** | Impossible d'ajouter une sortie MIDI DIN/TRS logicielle sur ce jack FM-1 ; le SMK-37 est différent |
| Flash | Politique par défaut 1 MiB ; Puya et UC25HQ80 autorisées par `device/fm1_flash_ok.h` | La capacité de profils dépend des régions réellement allouées, pas du total flash |
| Mémoire | Carte par défaut : RAMTEXT 32 KiB, RAM 96 KiB, POOL `0x54000` = 336 KiB, piles et NOINIT séparés | Ce sont des budgets linker, pas la mémoire libre mesurée du futur contrôleur |

Sources matérielles : [`panel.c`](../base/device/panel.c), [`plat_fm1.c`](../base/device/plat_fm1.c), [`fm1_input.h`](../base/bsp/boards/fm1/fm1_input.h), [`lcd.c`](../base/device/lcd.c), [`app.ld`](../base/device/app.ld). Aucun de ces constats n'est une nouvelle mesure matérielle.

**[V-code]** Le mapping de calibration `panel_t` associe labels physiques, indices de matrice et directions, dans `OBJ_PANEL`. Il doit rester distinct du mapping MIDI utilisateur. Modifier une assignation MIDI ne doit pas changer la calibration.

**[V-code]** Le scan par défaut tourne à 10 kHz, onze colonnes, soit 1,1 ms par trame. Les constantes correspondent à deux trames de validation d'appui et environ 8,8 ms de validation de relâchement. Le BSP documente la perte possible de pas à rotation rapide ; les chiffres de débit de son commentaire viennent d'un modèle de test, pas de notre FM-1. Réduire `input_hz` affecterait résolution temporelle et LEDs : inutile pour le premier incrément.

**[V-code]** `plat_enc()` consomme un delta de crans depuis la dernière lecture. `accel()` dans `ui.c` applique ×1/×2/×4/×6 selon l'intervalle de rotation pour les plages suffisamment grandes. La commande de test host `spin` impose des pas exacts et désactive cette accélération. Le filtrage du MASTER est distinct : moyenne progressive et seuil de changement. Ce n'est pas une interpolation MIDI générale des encodeurs.

**[V-code]** `gfx.c` dessine dans un canvas par bandes, par défaut 240 × 144 × 2 = 69 120 octets dans le pool, puis envoie par DMA. Un framebuffer complet ferait 115 200 octets. `lcd_sync()` protège la durée de vie des buffers. CTL-1 compare des signatures pour éviter les dessins inutiles. Le code mentionne des variantes de panneau et l'absence de ligne TE ; le rendu web ne valide ni le tearing ni le débit SPI réel. Les polices générées ont une couverture de glyphes à vérifier avant de promettre des noms Unicode libres.

**[V-code]** Les LEDs sont multiplexées avec les entrées ; `plat_lights()` expose allumé/faible/éteint, `plat_lights_mid()` un niveau intermédiaire. Le niveau faible est partagé. Le sensing analogique impose aussi des précautions de courant LED dans les colonnes. **[P]** Les règles utilisateur doivent produire les masques de ces APIs, sans accès direct aux GPIO et sans promettre une luminosité indépendante pour chaque LED.

## MIDI et feedback existants

**[V-code]** Les messages de canal utilisent des paquets USB-MIDI de 32 bits : câble/CIN, statut, données 1 et 2. `ctl_send()` distribue aux ports et au synthétiseur GM sous verrou si nécessaire. Les fonctions de l'UI construisent CC, Note On/Off et Program Change ; le canal général est `proj.chan`, le séquenceur dispose de `proj.seq_ch`.

**[V-code]** `project_t` contient quatre banques × quatre numéros de CC et valeurs. Les CC configurables y sont limités à 0..119, les valeurs à 0..127. Il n'existe pas dans ce modèle de type de message, de canal, de nom et de mode relatifs par assignation. Les boutons ont des actions codées dans `button_down()/button_up()` ; les touches ont leur logique de notes/gammes/accords. L'émission de PC existante n'est donc pas une assignation universelle.

**[V-code]** `midi_in()` relaie USB vers BLE, BLE vers USB et TRS vers USB/BLE, transmet éventuellement au GM, suit l'horloge externe et mémorise les notes reçues pour l'affichage/les LEDs. `follow_cc()` met à jour toutes les banques dont le numéro correspond, uniquement si le canal entrant correspond à `proj.chan`. Un CC reçu marque l'état à sauvegarder. Le scénario `tests/scenarios/thru.ctl` vérifie ce suivi et le délai d'autosave.

**[V-code]** Le feedback ne forme pas un moteur générique : pas de correspondance configurable par port/canal/type, pas de modèle d'état Loopy, pas de synchronisation automatique d'une session Loopy. La plateforme expose `plat_midi_in_from()` pour différencier le lien BLE hôte du lien périphérique, alors que le routage CTL-1 repose principalement sur `PORT_BLE`. **[P]** Le futur routeur doit garder l'origine précise et interdire l'écho vers cette origine ; une valeur reçue met à jour l'état sans réémettre le même contrôle. Éviter les boucles entre USB, BLE et le logiciel hôte.

**[V-code]** `base/include/midi_rel.h` décode des CC relatifs entrants (offset autour de 64 et complément à deux, avec heuristique). Ce n'est pas un encodeur de CC relatifs sortants configurable. **[P]** Déclarer explicitement le format dans chaque assignation ; tester +1, −1, zéro et grands deltas, sans s'appuyer sur cette heuristique pour l'émission.

**[H]** Les messages exacts acceptés, les modes relatifs et les retours envoyés par une configuration Loopy Pro restent à établir avec un projet Loopy de référence. Aucun état de boucle, couleur ou intitulé Loopy ne peut être déduit d'un simple CC sans convention convenue. La compatibilité de l'éditeur Web MIDI/SysEx avec le navigateur de l'iPad n'a pas été vérifiée. Le fonctionnement MIDI de Loopy et la disponibilité de Web MIDI dans un navigateur sont deux validations distinctes. Cet audit n'a effectué aucune recherche réseau ; ces points constituent des jalons bloquants avant de promettre un éditeur utilisable directement sur iPad.

## Stockage et profils

**[V-code]** `APP_STORE_MAP` de CTL-1 réserve trois objets : projet à `PLAT_GLOB` (`0xFC000`), calibration à `0xDC000`, Bluetooth à `0xDE000`. Chacun utilise une paire de secteurs de 4 KiB. Le payload maximal d'un objet est 3 840 octets (`PLAT_STORE_MAX`) ; header et CRC sont séparés. `storage.c` écrit la copie inactive, vérifie les données et écrit l'en-tête de commit en dernier ; au chargement, la copie valide au plus grand numéro de séquence gagne, avec repli si corruption.

**[V-code]** Le projet courant est une structure C brute, magic `CTL1`, format 2, validée par plages. Ce n'est ni un catalogue de profils ni un format d'échange portable. Un format non reconnu revient aux défauts ; une migration générale n'est pas présente. Les valeurs runtime et les réglages partagent cet objet. L'autosave attend quatre secondes d'inactivité, aucune touche/bouton maintenu et lecture arrêtée : l'effacement flash peut suspendre le fonctionnement.

**[V-code]** La région de données habituelle est `[0x97000, 0xE0000)`, soit 292 KiB avant réservations, dont calibration et Bluetooth de CTL-1. Des fenêtres supplémentaires existent avec règles spécifiques ; elles ne doivent pas être considérées comme libres. Les commentaires historiques de `storage.c` sur toute la zone `0xE0000..0xFBFFF` sont moins précis que les bornes actuelles de `plat.h` et `fm1_flash_policy.h`. Retenir ces bornes exécutables et leurs contrôles. La fenêtre boot `[0, 0x4000)` reste hors stockage applicatif. Le slot d'application normal s'arrête à `0x93000` ; les tailles XIP du linker avant compression ne sont pas une réserve de profils.

**[P]** Garder les objets de calibration et de pairings à leurs indices/adresses. Réserver explicitement de nouvelles paires A/B de profils dans la région de données après étude de chevauchement. Commencer avec un profil dont la représentation sérialisée tient dans 3 840 octets ; si elle dépasse, employer les fichiers A/B multisecteurs `plat_file_*` plutôt que tronquer. Le pool d'objets est une autre option existante, à ne pas activer sans besoin démontré. Un commit de plusieurs objets n'est pas atomique collectivement : profils et catalogue devront employer générations et ordre de commit.

**[P]** Séparer configuration persistante et état reçu de Loopy pour ne pas user la flash à chaque mouvement ou retour MIDI. Sauvegarde explicite, regroupement des modifications et signalement d'échec. Ne jamais supposer une endurance chiffrée sans référence au composant réel.

## Éditeur et SysEx réutilisables

**[V-code]** CTL-1 ne déclare ni `APP_SYSEX`, ni `APP_USB_CMD`, ni `companion = true`. La plateforme traite déjà des SysEx de mise à jour, contrôle distant, annonces et diagnostics : « pas d'éditeur CTL » ne signifie pas « aucun SysEx ».

**[V-code]** [`base/docs/COMPANION.md`](../base/docs/COMPANION.md) et [`device/companion.c`](../base/device/companion.c) fournissent, sur activation : découverte de capacités (`0x60`), fichiers (`0x61`), paramètres numériques/énumérés et notifications (`0x62`). Framing partagé : `F0 pack7(00 59 cmd len24 body ~sum8(body)) F7`. Une requête à la fois ; 640 octets maximum entre F0 et F7 ; lecture de fichier par blocs de 256 octets, écriture jusqu'à 512 octets de données, vérification CRC-32 et statuts d'erreur. Le template montre `APP_FILE_OBJS`, `app_file_busy()` et `app_file_changed()`.

**[V-code]** Les commandes de plateforme `0x11`, `0x30`, `0x41..0x44`, `0x50..0x54`, `0x60..0x6F` ne sont pas un espace libre pour notre application. `APP_SYSEX` donne aussi un hook brut USB et `plat_sysex_send()` des réponses ; il existe une variante octet par octet en interruption, inutile pour nos profils bornés. Les APIs SysEx peuvent attendre en cas de saturation : découper et contrôler la place disponible pour préserver les notes. Ne pas présumer que le même service fonctionne par BLE.

**[V-code]** Les notifications companion mémorisent par défaut au plus 64 paramètres (`APP_PARAM_MAX` dans `companion.c`). Exposer chaque champ de chaque banque comme un paramètre surveillé pourrait dépasser ce budget. **[P]** Préférer les fichiers pour la configuration complète et une sélection bornée de paramètres runtime ; mesurer avant de relever la limite.

**[P]** Utiliser d'abord companion pour transférer le profil complet et exposer quelques paramètres runtime. Le service de paramètres numériques ne remplace pas un schéma de profils avec noms, listes et macros. Implémenter un codec explicite à tailles bornées, ordre d'octets fixé, version et validation avant activation ; ne pas exposer directement le layout de `project_t` à TypeScript.

**[P]** Éditeur React/TypeScript indépendant du transport : composants → modèle de profil → validation/codec → client companion → transport Web MIDI ou transport simulateur. La couche protocole doit pouvoir être testée sous Node sans navigateur. L'interface devra gérer découverte, autorisation SysEx, sélection des deux ports, déconnexion, délai d'attente et conflits d'édition. Ne pas inclure de flashage ou d'outil bootloader dans ce premier éditeur.

**[V-code]** `base/web/emu/parts/midi.js` appelle `requestMIDIAccess({sysex: true})` et le worklet convertit MIDI en paquets/WASM ; les SysEx passent par les exports correspondants quand l'application les fournit. La page CTL-1 est du JavaScript existant, pas une application React/TypeScript. **[P]** Réutiliser les conventions/protocole, sans coupler l'éditeur au DOM de l'émulateur. Le transport simulateur servira à tester l'éditeur sans FM-1 et sans demander d'accès MIDI matériel.

## Compilation et tests observés sur Apple Silicon

**[V-test]** Environnement : Darwin arm64, Apple clang 17.0.0, Python local 3.15.2, Pillow 13.0.0, Node 26.14.0, Emscripten 7.0.1 installé précédemment. Aucun fichier de build du dépôt n'a été modifié. Ces versions locales ne prouvent pas la reproductibilité avec les versions épinglées de `base/tools/toolchain.lock` et `base/uv.lock`.

Commandes exécutées depuis la racine CTL-1, avec un cache writable local copié du cache déjà installé :

```sh
mkdir -p app/build/emscripten-cache
cp -R /opt/homebrew/Cellar/emscripten/7.0.1/libexec/cache/. app/build/emscripten-cache/
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON="$PWD/.venv/bin/python" \
  sh base/tests/run_tests.sh > app/build/base-tests-audit.log 2>&1
PYTHON=.venv/bin/python ./build.sh --no-ble
```

**[V-test]** Suite CTL-1 : 21 groupes exécutés, tous passent (GM, trois builds host, émulateur WASM, page/worklet, quinze scénarios). Les deux tests de mise à jour sont **ignorés**, faute de `app/build/ctl.fwsc`. Les journaux détaillés sont dans `app/build/tests/`. Les scénarios SMK-37 sont des régressions logicielles supplémentaires, pas une validation physique de cette autre carte.

**[V-test]** Suite fm1-base : **193 groupes passent**, zéro groupe échoué, code de sortie 0 et `all tests passed`. Le chemin de mise à jour du template est ignoré faute de package. Journal global : `app/build/base-tests-audit.log` ; journaux détaillés : `base/template/build/tests/`. Un groupe peut contenir plusieurs assertions et compilations : ces nombres ne sont pas des nombres de cas unitaires individuels.

**[V-test]** L'émulateur produit `app/build/emu/app.wasm` de 390 337 octets. Le test WASM observe Note On/Off, CC 74 passant à 65, MIDI thru, 42 blits, silence au repos et MASTER à zéro, vélocité simulée 40. Le test page/worklet observe 998 ms de temps FM-1 pour 1 000 ms simulées à 48 kHz, note et son présents. Il exécute le worklet sous Node avec AudioWorklet simulé : aucun navigateur réel, port Web MIDI, périphérique audio ou iPad n'a été ouvert.

**[V-test]** Le build signale l'absence de `fm1-reader/web` : le texte accessible de l'écran reste disponible, mais sa voix intégrée n'est pas incluse. Ce composant optionnel n'a pas été téléchargé.

Pour afficher manuellement l'émulateur :

```sh
.venv/bin/python -m http.server 8000 --directory app/build/emu
# ouvrir http://localhost:8000 puis démarrer l'émulateur
```

**[V-test]** La tentative de build matériel sans BLE s'arrête immédiatement : `fm1pkg_make: no uboot.boot in /Users/xb/fw-AC79_AIoT_SDK`. Les emplacements par défaut du SDK et de la toolchain JieLi ne sont pas présents. Docker est trouvé sur le PATH, mais son daemon et ses images n'ont pas été sollicités. La compilation matérielle complète, les tailles finales et le package ne sont donc pas validés.

**[V-code]** Le chemin matériel par défaut emploie la toolchain Linux x86-64 JieLi/pi32v2, CPU `r3`, via Docker ou Podman `linux/amd64` sur macOS. Contrairement à l'exemple ancien de `BUILDING.md` qui cite Debian bookworm, le code utilise actuellement l'image distroless Debian 13 épinglée dans `base/tools/toolchain.lock`, avec réseau désactivé et restrictions de conteneur. Un chemin alternatif de toolchain LLVM ouverte native existe ; non testé ici. Les ressources SDK sont vérifiées par hash ; compilation, packaging et contrôles de RAM/pool/image, registres et double précision suivent. Aucun de ces contrôles matériels ne peut être déclaré passant sur la seule base du WASM.

**[P]** Pour terminer cette validation ultérieurement : obtenir une autorisation avant toute installation/téléchargement ou utilisation externe, préparer SDK/toolchain/image épinglés, compiler d'abord sans BLE puis avec BLE, consigner tailles et checks. Cela n'autorise toujours pas à installer sur le FM-1. Le bootloader reste inchangé.

## Tests automatisés : acquis et angles morts

**[V-code]** Les scénarios host contrôlent boutons, touches, crans, temps et MIDI entrant ; assertions sur MIDI sortant et état applicatif, captures PNG, LEDs textuelles, WAV et reboot simulé. La suite base possède des tests C de scan/encodeur/TRS, stockage avec coupures et CRC, files SysEx, verrouillage, USB/audio, et des tests Python/Node de protocoles, companion, ports, WASM et pages. Les tests d'installateur utilisent des modèles : leur nom ne signifie pas qu'ils flashent un appareil.

**[P]** Ajouter successivement tests de codec/profil, mapping pur, relâchement de notes lors d'un changement de banque/profil, canaux/ports indépendants, formats relatifs, accélération avec horloge contrôlée, interpolation et coalescence, boucles de feedback, files pleines, annulation de macros, reprise après déconnexion, sauvegarde interrompue et migration. Pour le protocole : golden vectors C/TypeScript identiques, tailles limites, CRC invalide, ordre invalide, délais et transferts incomplets. Pour React : transport faux puis WASM, enfin navigateur réel avec tests de permissions séparés. Une assertion MIDI vaut mieux qu'une simple capture visuelle.

**[H]** Les modèles host ne reproduisent pas les rebonds propres à un exemplaire, la latence USB/BLE de l'iPad, la radio SDK, les pauses flash réelles, les variations du LCD ou l'alimentation. Le host indique notamment une file MIDI qui ne sature pas comme le matériel. Des tests dédiés de pression sur les queues puis un essai matériel explicitement autorisé sont nécessaires avant une promesse de fiabilité en scène.

## Choix de base et architecture proposée

| Critère | Partir de CTL-1 | Partir du template fm1-base |
| --- | --- | --- |
| Contrôleur immédiatement utilisable | Notes, CC, banques, PC, pression et suivi CC déjà présents [V-code] | Fonctions de plateforme, application minimale à construire [V-code] |
| Régression mesurable | Suite et scénarios CTL existants [V-test] | Suite plateforme ; scénarios métier à écrire |
| Liberté du modèle | Refactorisation de `ui.c` et `project_t` requise [V-code/P] | Modèle neuf plus simple, plus de travail initial [P] |
| Encombrement | Synthé/arp/séquenceur à conserver ou rendre optionnels [P] | Évite ces fonctionnalités dès le départ [P] |
| HAL, protocoles et pilotes | fm1-base déjà utilisé [V-code] | Exactement la même fondation [V-code] |

**[P] Recommandation :** poursuivre dans ce dépôt CTL-1, avec sous-modules épinglés et changements concentrés dans `app/`, tests et futur éditeur. Garder un profil de compatibilité CTL pour vérifier les premiers incréments. Transformer ensuite le cœur de contrôle en modules testables ; décider de retirer le moteur musical seulement après un MVP Loopy validé. Un départ template devient préférable si l'objectif devient un contrôleur minimal sans aucune fonction CTL, mais n'apporte pas de meilleurs pilotes ou transport MIDI.

```text
FM-1 / host / WASM
        │ plat.h
        ▼
input_adapter → control_event → mapping_engine → midi_router → ports
                                   │                 ▲
                         runtime_state ← feedback_matcher
                             │       │
                         screen   led_rules

profile_codec ↔ profile_store ↔ configuration validée
       ▲                              │
       └──── companion_service ───────┘
                    ↕
        client protocole TypeScript
                    ↕
           éditeur React / mock / WASM
```

**[P]** Modules suggérés : `controls` (IDs stables et événements), `mapping` (assignations), `midi_router` (origine/destination), `feedback` (correspondances et conflits), `runtime` (valeurs et notes tenues), `profiles` (configuration validée), `profile_codec`, `profile_store`, `macros` (ordonnanceur borné), `ui` et `led_rules` (vues d'état). Les noms sont des responsabilités proposées, pas des fichiers créés.

**[P]** Une assignation porte contrôle physique + banque, nom borné, type CC/Note/PC/action interne, canal 0..15, numéro, limites, destination, mode absolu/relatif explicite, accélération, interpolation et règle de feedback/LED. Une Note porte ses paramètres de relâchement ; le PC a une donnée MIDI et non deux. Les actions de banque/profil restent distinctes des messages MIDI. Taille des noms, nombre de banques/profils/macros et nombre d'actions restent à fixer après budget sérialisé et mesure RAM, sans allocation non bornée.

**[P]** L'interpolation est une trajectoire vers une valeur absolue avec intervalle et durée bornés, pas un flot incontrôlé de deltas relatifs. Coalescer les CC redondants ; préserver ordre et priorité des Note Off. Les macros sont des listes bornées d'actions/délais exécutées sans attente bloquante, avec annulation et libération des notes. Aucun script utilisateur arbitraire n'est nécessaire.

**[P]** L'activation d'un profil suit validation → préparation → libération des notes de l'ancien profil → bascule cohérente du runtime → rafraîchissement écran/LED. Les modifications reçues sont préparées hors interruption. Les canaux et notes des appuis restent mémorisés jusqu'au relâchement, même si la banque change. Les variantes d'accélération, taux MIDI et nombre de profils sont des paramètres à mesurer, pas des engagements matériels.

La séquence de réalisation et ses critères d'acceptation sont dans [ROADMAP.md](ROADMAP.md).
