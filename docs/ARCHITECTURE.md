# Architecture FM1 MIDI

Référence : release locale `2546602` (0.3.1), base locale `2313e0e`, vérifications du 2026-12-06. **[C]** source vérifiée ; **[T]** test observé ; **[F]** fichier utilisateur inspecté ; **[U]** information utilisateur ; **[H]** hypothèse non validée ; **[P]** proposition. État courant : [PROJECT_STATE.md](PROJECT_STATE.md) ; choix : [DECISIONS.md](DECISIONS.md).

## Entrées et modules [C]

Application CTL-1 sur fm1-base, avec BSP épinglé. `app/app.c` assemble une compilation unity : `instruments.c` → `pressure.c` → `project.c` → `controls.c` → `modes.c` → `expression.c` → `advanced.c` → `configuration.c` → `engine.c` → `ui.c`. Préserver cet ordre.

| Chemin / symboles | Responsabilité |
| --- | --- |
| `app/app.h` : `project_t`, `advanced_config_t`, `NBANKS`, `APP_STORE_MAP` | Contrat plateforme, réglages, limites et carte des objets persistants |
| `app/app.c` : `app_init()`, `app_frame()`, `app_input_only()`, `app_tick()`, `app_render()`, `ctl_send()` | Initialisation ; callbacks UI/entrées/tick/audio ; routage USB/BLE et synthé sous verrou |
| `app/project.c` : `project_defaults()`, `project_valid()`, `project_load()`, `project_prefix_size()` | Validation, format natif 11, migrations 2/3/4/5/6/7/8/9/10, padding historique effacé avant lecture des champs ajoutés |
| `app/controls.c` : `control_configure_mode()`, `control_turn()`, `control_feedback()`, `control_activity` | Encodeurs : CC/canal/nom/mode, émission et suivi des valeurs/mouvements |
| `app/instruments.c` : `instruments_event()`, `instruments_blocked()`, `instruments_valid()` | Modificateur physique T1, 26 entrées fixes, CC à l’appui seulement, suppression des événements tactiles retardés et propriété des relâchements |
| `app/modes.c` : `modes_switch()`, `modes_turn()`, `modes_master()`, `modes_binding()` | Huit overlays, affectations explicites ou conservées, sélecteurs globaux, couches de maintien ordonnées, valeurs/feedback séparés et pickup MASTER |
| `app/advanced.c` : `switch_event()`, `advanced_turn()`, `advanced_poll()`, `advanced_panic()`, `advanced_lights()` | Propriété des relâchements, macros, accélération/rampes, feedback LED ; runtime séparé |
| `app/configuration.c` : `configuration_pack/unpack()`, `configuration_apply()`, `profile_save/load()`, `app_file_*()` | Codec FMC8 (imports FMC2/3/4/5/6/7), activation validée, quatre emplacements, service fichiers companion |
| `app/ui.c` : `input()`, `midi_in()`, `touch_events()`, `configuration_busy()`, `ui_configuration_loaded()` | Adaptation entrées physiques, écran, LEDs, navigation, autosave et actions CTL par défaut ; `knob_control_mode()` résout le format effectif pour le texte et l’anneau LCD |
| `app/engine.c` : `engine_tick()`, `engine_panic()` ; `app/dsp/gm.c`, `app/dsp/eas/` | Horloge/arpégiateur/séquenceur CTL et synthétiseur GM Sonivox conservés |
| `app/host.c` : `app_host_cmd()`, `web_control_*()` | Commandes de scénarios host et passerelle WASM du panneau simple |
| `base/include/plat.h`, `base/device/`, `base/bsp/` | Abstraction des entrées, MIDI, LCD, stockage et radio ; réutiliser ces interfaces |

Le tick musical est interruptible ; stockage, configuration, dessin et macros restent dans la boucle principale. `advanced_poll()` progresse aussi entre les images, avec au plus une étape de macro par passage. `plat_midi_out_link()` est un compteur de **nouvelle connexion USB**, pas un état de déconnexion ni un indicateur BLE.

## Éditeur et transports [C]

Flux : formulaire → modèle validé → client companion → Web MIDI ou port virtuel → service fichiers du firmware → sauvegarde du candidat → activation sous verrou.

- `editor/src/main.tsx` : React/TypeScript, brouillons, confirmation de remplacement, profils et progression.
- `editor/src/model.js` : validation JSON et codec FMC8 partagé avec les tests Node.
- `editor/src/client.ts` : `Client`, `accessFor()` ; identité de schéma vérifiée avant transfert.
- Réutilisation de `base/web/companion/companion.js` et `base/web/emu/parts/port_client.js` ; port virtuel via BroadcastChannel `fm1-emu`, même origine requise.
- `app/web/emu/app.js`, `app_worklet.js`, `profile.js`, `page.html` : panneau simple d'encodeurs, import/export v1 et moniteur MIDI.
- `editor/build.mjs` produit `editor/dist/` et copie vers `app/build/emu/editor/`. `tools/emu_page.py` adapte la page fm1-base et recopie le dist existant après build web.
- `app/fm1.toml` active companion et les parties MIDI/port. `build.sh` passe par `tools/build_xkontrol.py`, adaptateur applicatif du builder fm1-base inchangé. `app/version.h` déclare la version SemVer ; `tools/version.py` calcule l’identifiant Git, valide les releases et génère `app/build_version.h` (ignoré, inclus dans le build ID). Les versions host/web/firmware/RFM1 et companion partagent la valeur ; chaque artefact a un sidecar de provenance/version/SHA-256. Politique et commandes : [VERSIONING.md](VERSIONING.md).

Le build BLE JieLi standard réutilise le codec streaming `base/bt/ble/ble_midi.c` dans `base/ble/midi/le_midi.c`. `base/device/companion_ble.c` assemble une requête périphérique (736 octets max, timeout 2 s), garde une réponse (384 octets max) et la fragmente en notifications adaptées au MTU. `radio.c` collecte et émet ; `main_fm1.c` appelle uniquement le décodage companion capability/fichiers, hors callbacks radio ; `unity.c` dirige la réponse USB/BLE. Une notification refusée est réessayée sans avancer. Les messages musicaux BLE attendent la fin de la réponse ; la liaison USB reste indépendante. Le transfert fichier conserve son propriétaire USB/BLE avec expiration après 10 s d’inactivité. La pile expérimentale own conserve son ancien comportement sans configuration BLE.

## Persistance et protocole [C/T]

`project_t` natif v11 : **15 416 octets FM-1**, 15 456 SMK-37 ; charge utile flash maximale `PLAT_STORE_MAX` = 3 840. `project_store_save/load()` enveloppent le layout natif dans `FMPB` + taille u32 LE + paquets répétition/littéral (1–128 octets). Compression bornée avant toute écriture ; configuration trop volumineuse refusée sans activation. Le CRC et la transaction A/B restent ceux de fm1-base. Les anciens formats natifs 2–5 sont migrés avec modes désactivés ; les profils v5 sont également lisibles. Les enveloppes FMP8 sont migrées par touche physique vers 26 entrées, en conservant les valeurs et en abrégeant les noms à cinq caractères. Les enveloppes FMP7 sont migrées avec sélection désactivée, padding final effacé. Les enveloppes FMP6 (modes initiaux) sont migrées en préservant les affectations, sans accélération ni interpolation initialement, noms vides. Les nouveaux détails sont un suffixe natif séparé ; le padding de v6 est effacé avant leur initialisation. Objets originaux conservés : projet `PLAT_GLOB`, calibration `0xDC000`, Bluetooth `0xDE000`. Profils FM-1 : quatre paires A/B de 8 Kio à `0x97000`, `0x99000`, `0x9B000`, `0x9D000` ; SMK-37 : `0xC2000`, `0xC4000`, `0xC6000`, `0xC8000`.

FMC8 : **15 329 octets** explicites, indépendants du layout C. Préfixe de contenu historique FMC2 : 3 134 octets (magic FMC8 à la place de FMC2). Ordre : magic[4], banque[1], 16 encodeurs[192], 4×41 actions[2 624], options encodeurs[64], 4 macros[232], nom profil[17]. Durées u16 little endian ; noms terminés par zéro. Suffixe modes : enabled/startup u8, seuil u16 LE, 8 noms de 9 octets, 41 sélecteurs de 2 octets, 8×49 affectations de 7 octets. Suffixe détails : 8×49 noms de 9 octets, puis 8×8 options encodeurs de 4 octets (rampe u16 LE, accélération et ignore-feedback u8). Suffixe instruments : enabled/channel/CC u8 puis 26 entrées key/value u8 et nom ASCII terminé sur six octets, soit 211 octets. L’entrée i doit avoir key=i+1 ; T1 est le modificateur. Valeurs initiales 1–26 ; noms vides autorisés. Identité `editor=fm1-midi/8;schema=configuration/8`. Imports FMC2/FMC3/FMC4/FMC5/FMC6/FMC7 conservés, export FMC8. Companion `0x60`/`0x61`, CRC-32 ; fichier 0=`configuration.fmc`, fichiers 1–4=`profile-N.fmc` (taille nulle si absent).

Validation intégrale, sauvegarde avant activation ; un échec garde l'ancien projet. Deux buffers distincts lecture/écriture. Activation refusée si commandes tenues, lecture musicale ou macro active ; notes connues libérées lors d'un rappel de profil. JSON v8 `fm1-midi-configuration` (imports v2/v3/v4/v5/v6/v7 migrés), ≤256 Kio, import v1 d'encodeurs pris en charge. L'échange exclut valeurs courantes/réglages CTL généraux ; les profils natifs conservent un projet complet.

## Modes : runtime [C/T]

Les huit modes sont des overlays distincts des quatre banques historiques. `mode_base[]` contient les propriétaires des affectations permanentes (255 = socle CTL/banque) ; `mode_owner[]` ajoute les maintiens actifs dans leur ordre d'enfoncement. Un mode n'écrit que ses entrées non KEEP. Les sélecteurs globaux sont traités avant les actions ordinaires ; HOME/REC restent réservés. Les valeurs 8×8 et le feedback LED 8×41 sont uniquement runtime. `advanced.c` garde la propriété des relâchements après résolution de l'affectation de mode. Les overrides continus ont leurs propres noms et options, avec les mêmes règles d'accélération/interpolation/feedback que les banques. `mode_ramps[8][8]` réside dans le pool ; `modes_poll()` émet au plus un pas par contrôle toutes les 10 ms si la file MIDI a de la place. Un changement de propriétaire annule les rampes du contrôle ; Conserver préserve le propriétaire et ses options. MASTER attend un croisement de cible et réarme le pickup au feedback. Navigation réassignée uniquement sur Play.

Les candidats et buffers de codec sont placés dans `PLAT_POOL` pour éviter de grossir les piles matérielles. Les opérations de stockage sont sérialisées dans la boucle principale. Le format compressé est borné mais ne garantit pas que toute configuration valide et entièrement remplie puisse tenir ; l'échec laisse la configuration antérieure active.

## Pression stable : prototype [C/T]

`base/lib/touch.h/c` ajoute uniquement `touch_pressure_sample(key)`, un accès au dernier ADC piloté d’une touche analogique assise, zéro si absente/levée. Aucun changement de scan, de calcul de vélocité ni d’aftertouch historique dans base. Ces deux fichiers sont commités localement dans `2313e0e`, épinglé par la release locale0.3.0 ; aucun push de ce commit.

`app/pressure.c`, inclus avant project.c, possède validation/défauts et runtime. Le projet ajoute `pressure_config_t` : mode/seuil/sensibilité/courbe u8, lissage u16 LE, 27 paires léger/ferme u16 LE ; suffixe filaire de 114 octets. FMPA/v10 est migré en réinitialisant tout le suffixe après lecture, dont les deux anciens octets de padding FM-1 qui chevauchent les nouveaux premiers champs. Tous les anciens imports initialisent la mesure stable par défaut. Les références sont indépendantes des bornes de vélocité et de la calibration matérielle stockée.

Pour une touche assise : conversion logarithmique de `(ADC−185)` entre ses bornes fixes, clamp 0–127, seuil renormalisé, gain 10–200 %, courbe et filtre exponentiel basé sur le temps écoulé. Les références ne suivent jamais la frappe ou le maintien ; le filtre démarre à zéro à chaque nouveau maintien et est vidé à la levée. Lissage nul : cible immédiate ; sinon constante de temps réglable (30 ms initialement). La même valeur filtrée sert à `expression_pressure()` et à l’AT classique dans ui.c. L’option historique transmet exactement `touch_pressure()` avec son réglage at_sens, sans appliquer les réglages stables. L’UI de configuration réinitialise le runtime à l’activation ; rien n’est stocké depuis le scan ou la pression runtime.

Les références nulles utilisent 896/530 ; ces bornes restent des valeurs initiales à vérifier physiquement. La page Touch montre le premier ADC tenu et le mode de pression, et K4 règle le pourcentage en mode stable. Éditeur : onglet Pression, choix du mode, seuil/gain/courbe/lissage et références des 20 touches analogiques. Pas de capteur de pression sur les sept dernières touches ni sur le chemin SMK-37. Pas d’apprentissage automatique de référence.

## Expression : runtime [C/T]

`expression.c` est inclus après modes.c, avant advanced.c. `project_t.expression[8][27]` ajoute 5 184 octets ; chaque entrée a 20 champs u8 puis smoothing/return u16 LE, soit 24 octets en natif et sur le fil. FMC7 ajoute ce suffixe à FMC6. FMP9 est migré en v10 avec expression désactivée ; les anciens formats suivent les migrations précédentes puis un suffixe nul.

Les propriétaires `expression_base`/`expression_owner` suivent les mêmes couches ordonnées que les autres affectations, indépendamment de leurs kinds. La politique expressive est keep/ordinaire/custom/off. L’entrée numérique capture les deux canaux et la configuration ; le capteur fournit la vélocité, avec repli à 40 ms en cas d’événement absent. Un événement analogique précédant le contact est absorbé et sa vélocité réutilisée dans cette fenêtre. Les événements retardés après relâchement ne jouent pas de note classique. La pression est dérivée du capteur par touche, coalescée au changement, avec courbe/plage inversable et rampes bornées par touche à 10 ms ; le manque de place MIDI diffère la rampe. Les actions d’appui utilisent le routage CTL USB/BLE existant. Les messages Note Off et de retour restent sur les destinations capturées. Panic coupe les actions/rampes et garde la consommation des événements tardifs. Sélection d’instrument, sélecteurs et notes déjà possédées restent prioritaires. Le chemin SMK-37 conserve son traitement antérieur.

Le projet actif réside désormais dans PLAT_POOL. Les cinq candidats auparavant distincts de configuration/profils sont mutualisés dans `config_candidate`, les opérations étant sérialisées dans la boucle principale. Lecture et écriture filaires gardent des buffers distincts. Aucune modification du sous-module, de la carte flash, de la calibration ou du Bluetooth stocké.

## Sélection d’instrument : runtime [C]

`input()` traite `instruments_event()` avant les sélecteurs et actions, uniquement dans le chemin FM-1. Aucun changement de mode ni de valeur de contrôle. Les masques `instrument_held` et `instrument_blocked_keys` absorbent les relâchements et événements tactiles retardés après fermeture ; le prochain appui musical libère le blocage de sa touche. Les touches tenues avant l’ouverture gardent leur propriétaire. Panic ferme la couche sans libérer sa propriété physique prématurément.

`draw_instruments()` dessine deux bandes de 120 pixels dans le canvas existant. Un bandeau de 32 pixels affiche le dernier choix en FONT_M ; deux octaves physiques F–E commencent à y=36 et y=140. Sept touches blanches de 31 pixels et cinq noires de 16 pixels par octave ; noms verticaux FONT_B, cinq lettres espacées de 18 pixels, sans clavier miniature supplémentaire. T1–T24 sont dessinées (dont le maintien T1). T25–T27 restent configurables et actives, et leur nom est affiché dans le bandeau lors du choix. Les dessins ordinaires reprennent à la fermeture après invalidation de leurs signatures. Le lecteur d’écran annonce les associations et le dernier choix local ou reçu. L’aperçu SVG React partage les entrées de configuration avec le codec ; les noms sont limités à cinq caractères ASCII. Le choix peut être mis à jour depuis Loopy par le CC de sélection ; aucune affectation des contrôles par instrument.

`midi_in()` appelle `instruments_feedback()` avant les autres traitements. Quand la sélection est activée, le canal/CC configuré est consommé : valeur correspondante → runtime `instrument_last` ; valeur inconnue → état inchangé. Pas de passage au synthé, aux encodeurs ni au MIDI thru, donc pas de rebond USB/BLE. Les valeurs dupliquées privilégient le choix courant puis la première touche. Un changement reçu hors maintien utilise `ui_say()` pour une annonce brève ; pendant le maintien, la signature du rendu et le lecteur d’écran suivent `instrument_last`. Pas de dirty/autosave ni changement de format. Les trois entrées USB/BLE/TRS sont prises en charge ; fonction désactivée, le routage existant s’applique.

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


## Relevé Touch : correction 0.3.1 [C/T]

La zone principale ne fait que120pixels. `draw_touch()` place désormais le mode à y88/FONT_T et le relevé à y103/FONT_XS (K_TEXT), après deux barres remontées ; y118 en0.3.0 coupait les glyphes. `touch_readout()` empaquette première touche analogique assise et ADC, et cette valeur participe à la signature de `draw_main()`. Le rafraîchissement ne dépend donc plus d’un changement d’aftertouch. Une indication reste visible au repos. La disposition spécifique SMK-37 est préservée. Le test WASM vérifie les pixels de la ligne, le changement de valeur avec AT saturé et le retour au repos.
