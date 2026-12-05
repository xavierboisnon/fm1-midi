# Architecture FM1 MIDI

Référence : code `c05ed49`, vérifications du 2026-12-05. **[C]** source vérifiée ; **[T]** test observé ; **[F]** fichier utilisateur inspecté ; **[U]** information utilisateur ; **[H]** hypothèse non validée ; **[P]** proposition. État courant : [PROJECT_STATE.md](PROJECT_STATE.md) ; choix : [DECISIONS.md](DECISIONS.md).

## Entrées et modules [C]

Application CTL-1 sur fm1-base, avec BSP épinglé. `app/app.c` assemble une compilation unity : `project.c` → `controls.c` → `advanced.c` → `configuration.c` → `engine.c` → `ui.c`. Préserver cet ordre.

| Chemin / symboles | Responsabilité |
| --- | --- |
| `app/app.h` : `project_t`, `advanced_config_t`, `NBANKS`, `APP_STORE_MAP` | Contrat plateforme, réglages, limites et carte des objets persistants |
| `app/app.c` : `app_init()`, `app_frame()`, `app_input_only()`, `app_tick()`, `app_render()`, `ctl_send()` | Initialisation ; callbacks UI/entrées/tick/audio ; routage USB/BLE et synthé sous verrou |
| `app/project.c` : `project_defaults()`, `project_valid()`, `project_load()`, `project_prefix_size()` | Validation, format natif 5, migrations 2/3/4, padding historique effacé avant lecture des champs ajoutés |
| `app/controls.c` : `control_configure_mode()`, `control_turn()`, `control_feedback()`, `control_activity` | Encodeurs : CC/canal/nom/mode, émission et suivi des valeurs/mouvements |
| `app/advanced.c` : `switch_event()`, `advanced_turn()`, `advanced_poll()`, `advanced_panic()`, `advanced_lights()` | Propriété des relâchements, macros, accélération/rampes, feedback LED ; runtime séparé |
| `app/configuration.c` : `configuration_pack/unpack()`, `configuration_apply()`, `profile_save/load()`, `app_file_*()` | Codec FMC2, activation validée, quatre emplacements, service fichiers companion |
| `app/ui.c` : `input()`, `midi_in()`, `touch_events()`, `configuration_busy()`, `ui_configuration_loaded()` | Adaptation entrées physiques, écran, LEDs, navigation, autosave et actions CTL par défaut |
| `app/engine.c` : `engine_tick()`, `engine_panic()` ; `app/dsp/gm.c`, `app/dsp/eas/` | Horloge/arpégiateur/séquenceur CTL et synthétiseur GM Sonivox conservés |
| `app/host.c` : `app_host_cmd()`, `web_control_*()` | Commandes de scénarios host et passerelle WASM du panneau simple |
| `base/include/plat.h`, `base/device/`, `base/bsp/` | Abstraction des entrées, MIDI, LCD, stockage et radio ; réutiliser ces interfaces |

Le tick musical est interruptible ; stockage, configuration, dessin et macros restent dans la boucle principale. `advanced_poll()` progresse aussi entre les images, avec au plus une étape de macro par passage. `plat_midi_out_link()` est un compteur de **nouvelle connexion USB**, pas un état de déconnexion ni un indicateur BLE.

## Éditeur et transports [C]

Flux : formulaire → modèle validé → client companion → Web MIDI ou port virtuel → service fichiers du firmware → sauvegarde du candidat → activation sous verrou.

- `editor/src/main.tsx` : React/TypeScript, brouillons, confirmation de remplacement, profils et progression.
- `editor/src/model.js` : validation JSON et codec FMC2 partagé avec les tests Node.
- `editor/src/client.ts` : `Client`, `accessFor()` ; identité de schéma vérifiée avant transfert.
- Réutilisation de `base/web/companion/companion.js` et `base/web/emu/parts/port_client.js` ; port virtuel via BroadcastChannel `fm1-emu`, même origine requise.
- `app/web/emu/app.js`, `app_worklet.js`, `profile.js`, `page.html` : panneau simple d'encodeurs, import/export v1 et moniteur MIDI.
- `editor/build.mjs` produit `editor/dist/` et copie vers `app/build/emu/editor/`. `tools/emu_page.py` adapte la page fm1-base et recopie le dist existant après build web.
- `app/fm1.toml` active companion et les parties MIDI/port. `build.sh` est le wrapper racine inchangé ; `base/tools/build.py` compile les cibles.

Le build BLE JieLi standard réutilise le codec streaming `base/bt/ble/ble_midi.c` dans `base/ble/midi/le_midi.c`. `base/device/companion_ble.c` assemble une requête périphérique (736 octets max, timeout 2 s), garde une réponse (384 octets max) et la fragmente en notifications adaptées au MTU. `radio.c` collecte et émet ; `main_fm1.c` appelle uniquement le décodage companion capability/fichiers, hors callbacks radio ; `unity.c` dirige la réponse USB/BLE. Une notification refusée est réessayée sans avancer. Les messages musicaux BLE attendent la fin de la réponse ; la liaison USB reste indépendante. Le transfert fichier conserve son propriétaire USB/BLE avec expiration après 10 s d’inactivité. La pile expérimentale own conserve son ancien comportement sans configuration BLE.

## Persistance et protocole [C/T]

`project_t` natif : **3 220 octets FM-1**, 3 260 SMK-37 ; maximum `PLAT_STORE_MAX` = 3 840. Objets originaux conservés : projet `PLAT_GLOB`, calibration `0xDC000`, Bluetooth `0xDE000`. Profils FM-1 : quatre paires A/B de 8 Kio à `0x97000`, `0x99000`, `0x9B000`, `0x9D000` ; SMK-37 : `0xC2000`, `0xC4000`, `0xC6000`, `0xC8000`.

FMC2 : 3 134 octets explicites, indépendants du layout C. Ordre : magic[4], banque[1], 16 encodeurs[192], 4×41 actions[2 624], options encodeurs[64], 4 macros[232], nom profil[17]. Durées u16 little endian ; noms terminés par zéro. Identité `editor=fm1-midi/2;schema=configuration/2`. Companion `0x60`/`0x61`, CRC-32 ; fichier 0=`configuration.fmc`, fichiers 1–4=`profile-N.fmc` (taille nulle si absent).

Validation intégrale, sauvegarde avant activation ; un échec garde l'ancien projet. Deux buffers distincts lecture/écriture. Activation refusée si commandes tenues, lecture musicale ou macro active ; notes connues libérées lors d'un rappel de profil. JSON v2 `fm1-midi-configuration` ≤64 Kio, import v1 d'encodeurs pris en charge. L'échange exclut valeurs courantes/réglages CTL généraux ; les profils natifs conservent un projet complet.

## Budgets matériels observés [T]

Builds `c05ed49` sur Apple Silicon, JieLi/Docker isolé : USB image 372 772 octets, RAM données 34 700/98 304, pool 174 832/344 064 ; BLE image 513 696, RAM 83 212/98 304, pool 199 416/344 064. Contrôles linker réussis ; pile et comportement physique non mesurés. Rapport local détaillé : `app/build/BUILD-REPORT.md`.

## Exports Loopy inspectés [F]

Fichiers utilisateur, hors Git : `~/Downloads/Clammy Gum.lpproj` et `Clammy Gum 2.lpproj`. ZIP contenant `Project.sqlite` : tables `objects(id,type,contents)` (contenus JSON) et `meta(name,value)`, plus plist/miniature. Premier export : 10 emplacements de boucle, 5 groupes, grille 5×2, sans audio ni mapping MIDI trouvé.

Le second export contient deux fichiers JSON de contrôle :

| Chemin dans l'archive | Association observée |
| --- | --- |
| `Control Profiles/Default.lpcontrolprofile/ce3b3916.MIDI.Launchkey Mini MK3 MIDI Port.controllerprofile` | `Bindings` : `Trigger="993c7f"` (Note 60, canal 10, vélocité 127) → `Identifier="Trigger Widget"`, `Subject="#54"`, paramètre `Widget Action="Press"`, `Timing="Sequential"` |
| `Control Profile.lpcontrolprofile/Internal.Internal.controllerprofile` | `Trigger="54:Press"` → `Identifier="Track Play/Stop"`, `Subject="#8"`, paramètres vides, timing séquentiel |

#54 est un `ButtonWidget`, #8 la première boucle. Chemins/IDs spécifiques à cet exemple : ne pas les généraliser. Le second export change aussi grille, horloge et première boucle : ne pas appliquer tout le diff comme un simple ajout MIDI. Aucun générateur ni essai de réimport n'existe encore ; les originaux n'ont pas été modifiés. Ne pas publier ces exports ou leurs identifiants matériels privés.

## Où vérifier ensuite

- Tests : `tests/run_tests.sh`, `tests/host/{controls,profile_storage}_test.c`, `{configuration,editor_browser,emu,emu_page,profile}_test.mjs`, `editor/tests/model.test.mjs`, `tests/scenarios/`.
- Guides : [EDITOR.md](EDITOR.md), [EMULATOR.md](EMULATOR.md), [VALIDATION.md](VALIDATION.md), [../BUILDING.md](../BUILDING.md), [BACKUP.md](BACKUP.md).
- Audit initial détaillé, uniquement si nécessaire : `git show c05ed49:docs/ARCHITECTURE.md`. Les constats d'absence de fonctions de cet audit ne décrivent pas le fork actuel.
