# Éditeur FM1 MIDI

## Essayer maintenant

1. Ouvrez [l'émulateur](http://localhost:8000/) et cliquez sur **Switch on**. Après une mise à jour, rechargez avec **⌘⇧R**.
2. Ouvrez [l'éditeur complet](http://localhost:8000/editor/) dans un autre onglet et gardez l'émulateur ouvert.
3. Cliquez sur **Chercher le simulateur**, sélectionnez son entrée et sa sortie, puis **Connecter**.
4. Cliquez sur **Lire depuis le FM-1** pour charger les réglages existants.
5. Modifiez le brouillon, puis **Envoyer la configuration**. L'éditeur sauvegarde et relit le résultat.
6. Actionnez les commandes dans l'émulateur. Les quatre noms d'encodeurs apparaissent sur la page Play ; le nom d'une action est affiché brièvement à l'appui.

Les deux onglets doivent partager le même protocole, hôte et port. Le câble MIDI simulé utilise le `BroadcastChannel` de fm1-base ; il reste dans le navigateur, sans permission MIDI ni appareil physique. **[V-test]** Le test Chromium parcourt ces étapes avec le firmware WASM réel.

## Aide intégrée

L’onglet **Aide** explique les réglages avec un parcours de démarrage et des exemples d’accélération et d’interpolation. Les boutons **?** près des champs expliquent CC, canal, mode, accélération, interpolation, feedback, comportement, LED et délais. Survolez-les ou cliquez dessus ; au clavier, utilisez Tab puis Entrée. Les aides ne modifient pas le brouillon.

## Créer vos commandes

Choisissez une banque A–D. Chaque encodeur possède nom ASCII de 8 caractères, CC 0–119, canal Général ou 1–16, mode absolu ou deux encodages relatifs. Le canal Général suit ALGORITHM. En relatif, +1/−1 produit 65/63 (offset 64) ou 1/127 (complément à deux) ; l'écran indique le mouvement, pas une position inventée.

L'accélération CTL/douce/désactivée et l'interpolation 0–2 000 ms concernent le mode absolu. Un feedback CC peut arrêter la rampe et reprendre la valeur reçue ; choisir **Ignorer** laisse le geste local prioritaire.

Dans **Boutons et touches**, sélectionnez une commande physique puis son action. `CTL-1` conserve le comportement d'origine. Note et CC acceptent momentané ou toggle ; PC est envoyé uniquement à l'appui, avec numéro 0–127. Banque, profil et macro utilisent des numéros 0–3. HOME et REC restent réservés. Les LEDs peuvent suivre le geste, rester éteintes/allumées ou suivre un CC/Note entrant de même canal et numéro. Les couleurs physiques ne sont pas configurables.

Dans **Macros**, préparez jusqu'à huit étapes avec délai avant chaque message : CC, Note On, Note Off ou PC. Somme des délais limitée à 30 s. Une nouvelle macro remplace la précédente en libérant ses notes ; les notes restantes sont arrêtées à la fin, avec REC ou à une nouvelle connexion USB détectée. Un Note On en dernière étape sera donc immédiatement suivi de son Note Off. Affectez ensuite l'action `Macro` à une touche ou un bouton.

Ces numéros constituent votre mapping MIDI. Leur association et leur feedback dans Loopy Pro restent **[H] non vérifiés sur l'iPad**.

## Profils, fichiers et activation

- **Exporter JSON** conserve le brouillon complet sur votre ordinateur, sans connexion nécessaire.
- **Importer JSON** valide un fichier puis demande confirmation avant de remplacer le brouillon. Rien n'est envoyé automatiquement.
- **Sauvegarder le brouillon 1–4** écrit un emplacement embarqué, sans changer la configuration active.
- **Charger le profil 1–4** lit cet emplacement dans un brouillon, après confirmation. Cliquez ensuite sur **Envoyer** pour l'activer.
- Une action physique `Profil` rappelle directement l'emplacement choisi après relâchement des commandes. Les notes de l'ancien mapping sont arrêtées.

Lire depuis l'appareil en présence de modifications demande confirmation. Une déconnexion conserve le brouillon et bloque les nouveaux envois. Relâchez touches et boutons et arrêtez lecture/macros avant un transfert : l'appareil peut répondre « occupé ».

JSON : `fm1-midi-configuration`, version 2, maximum 64 Kio. Les fichiers d'encodeurs version 1 sont importables, avec actions CTL par défaut ; leur nom doit tenir dans 16 caractères ASCII. Aucune troncature silencieuse. Les réglages généraux CTL-1 et les valeurs MIDI courantes ne passent pas dans ce format ; le canal Général dépend donc toujours de l'appareil de destination.

## USB vers iPad, éditeur sur Mac par Bluetooth

Le build Bluetooth `app/build/ctl.fwsc` avec transport de configuration BLE a été installé sur le FM-1 le 2026-12-05 : écriture et redémarrage réussis, identité USB `FM-1_600` vérifiée. Le parcours Bluetooth ci-dessous reste à valider physiquement. La variante `ctl-usb.fwsc` ne contient pas la radio.

### 1. Préparer le FM-1 et le serveur de l’éditeur

1. Allumer le FM-1 et le garder alimenté. Pour utiliser Loopy en parallèle, brancher son USB à l’iPad ; le câble USB vers le Mac n’est pas nécessaire à l’édition Bluetooth.
2. Sur le FM-1, ouvrir **Setup** avec le bouton global (globe), puis tourner **SELECT** jusqu’à la page **Bluetooth**. Si l’écran indique **Bluetooth off**, tourner **KNOB 4** pour l’activer. Attendre la fin de **Bluetooth starting**. Si l’écran indique **Bluetooth stopped**, suivre l’instruction **SAVE** affichée. La zone **Computer or tablet** indique l’état de la connexion du Mac.
3. Libérer la connexion Bluetooth si un autre ordinateur ou une tablette utilise déjà le FM-1. Fermer M-Flasher et les autres éditeurs utilisant l’appareil.
4. Si le serveur local n’est pas déjà lancé, ouvrir Terminal et exécuter :

```sh
cd /Users/xb/labo/jeff/projects/dir1/fm1-lab1/fm1-ctl
.venv/bin/python -m http.server 8000 --bind 127.0.0.1 --directory app/build/emu
```

Garder ce terminal ouvert. Si le port 8000 est déjà occupé par le serveur de ce dossier, utiliser celui-ci. L’éditeur construit est disponible à l’étape 3 ; aucun rebuild ni émulateur n’est nécessaire pour configurer le matériel avec ces fichiers existants.

### 2. Connecter le Bluetooth MIDI dans macOS

1. Activer le Bluetooth du Mac et ouvrir **Configuration audio et MIDI** (Spotlight : `⌘ Espace`, puis saisir ce nom).
2. Choisir **Fenêtre → Afficher le studio MIDI**, puis cliquer sur **Configurer Bluetooth** dans le studio MIDI.
3. Dans la liste des appareils Bluetooth MIDI, repérer le FM-1 (par exemple **FM-1 XXXX**) et cliquer sur **Connecter**. Attendre l’état connecté. Cette connexion se fait dans le studio MIDI ; activer seulement le Bluetooth dans les Réglages système ne suffit pas.
4. Vérifier la connexion dans la zone **Computer or tablet** de la page Bluetooth du FM-1.

Référence macOS : [configurer des appareils Bluetooth MIDI — Apple](https://support.apple.com/en-mide/guide/audio-midi-setup/ams33f013765/mac).

### 3. Connecter l’éditeur aux deux ports Bluetooth

1. Dans **Chrome sur le Mac**, ouvrir <http://localhost:8000/editor/>. Recharger avec **⌘⇧R** pour utiliser la version actuelle.
2. Cliquer sur **Autoriser MIDI USB / Bluetooth / SysEx** et accepter l’accès MIDI avec SysEx demandé par le navigateur.
3. Dans **Entrée MIDI**, choisir le port Bluetooth du FM-1 connecté à l’étape 2. Dans **Sortie MIDI**, choisir le port Bluetooth de ce même appareil. Si un port USB apparaît aussi, choisir les deux ports Bluetooth pour cet essai.
4. Cliquer sur **Connecter** et attendre **Connecté. Cliquez sur Lire pour charger les réglages, ou envoyez votre brouillon explicitement.**

### 4. Recevoir la configuration : FM-1 → Mac

1. Cliquer sur **Lire depuis le FM-1** et attendre **Configuration lue depuis le FM-1.**
2. Si un brouillon modifié est déjà présent, la lecture demande de confirmer son remplacement. Exporter ce brouillon si nécessaire, puis cliquer sur **Remplacer le brouillon** pour afficher les réglages reçus.
3. Cliquer sur **Exporter JSON** pour garder une copie locale avant modification. Lire ou exporter ne change pas la configuration du FM-1.

### 5. Envoyer la configuration : Mac → FM-1

1. Partir de la configuration lue, puis modifier les banques, encodeurs, boutons ou macros. Pour restaurer un JSON, utiliser **Importer JSON**, puis confirmer **Remplacer le brouillon** ; l’import seul n’envoie rien au FM-1.
2. Relâcher touches et boutons et arrêter la lecture du séquenceur et les macros du FM-1.
3. Cliquer sur **Envoyer la configuration**. Attendre **Configuration envoyée, sauvegardée et relue.** L’éditeur écrit, relit automatiquement et compare le résultat au brouillon.
4. Tester une modification simple sur l’appareil, par exemple le nom ou le CC d’un encodeur. Une lecture manuelle supplémentaire avec **Lire depuis le FM-1** permet de vérifier les valeurs affichées.

L’envoi active et sauvegarde la configuration courante. **Sauvegarder le brouillon 1–4**, dans l’onglet Profils, écrit seulement un emplacement de profil sans l’activer. Les sauvegardes flash peuvent interrompre brièvement le traitement : configurer hors d’une prise importante.

### Si la connexion ou le transfert échoue

- **FM-1 absent du studio MIDI** : vérifier son alimentation, l’état Bluetooth de sa page Setup et qu’un autre ordinateur/tablette n’occupe pas sa connexion ; relancer la recherche Bluetooth du studio MIDI.
- **Connecté mais “No MIDI yet” sur le FM-1** : rouvrir Configuration audio et MIDI, comme indiqué à l’écran, puis vérifier sa connexion Bluetooth MIDI.
- **Ports absents de l’éditeur** : connecter d’abord le FM-1 dans le studio MIDI, puis recliquer sur **Autoriser MIDI USB / Bluetooth / SysEx** et sélectionner les deux ports. Vérifier les permissions MIDI/SysEx du site dans Chrome si l’accès avait été refusé.
- **Appareil occupé** : relâcher les commandes et arrêter séquenceur/macros, puis réessayer l’envoi.
- **Délai dépassé ou déconnexion** : exporter le brouillon avant de recharger ; vérifier la liaison dans le studio MIDI, puis reconnecter l’éditeur. Un transfert concurrent USB/BLE peut conserver son verrou jusqu’à 10 s d’inactivité. Si l’issue d’un envoi est incertaine, relire la configuration avant de renvoyer.
- **Lecture différente du brouillon** : conserver le message exact et exporter le brouillon ; ne pas considérer l’envoi comme validé.

Pour arrêter la liaison, cliquer sur **Déconnecter** dans la fenêtre Bluetooth MIDI de macOS. Pour reprendre plus tard, reconnecter dans le studio MIDI, puis sélectionner les ports dans l’éditeur et relire la configuration. Ne pas créer de renvoi MIDI sur le Mac ; les sorties musicales existantes restent communes USB/BLE.

**[C]** Les requêtes capability/fichiers reçues par BLE sont traitées dans la boucle principale. Leurs réponses repartent par BLE, celles d’USB restent sur USB ; les SysEx de configuration BLE ne sont pas transmis à Loopy. USB continue à transporter les commandes musicales et le feedback. Les sorties musicales existantes restent communes USB/BLE ; ne pas créer de renvoi MIDI sur le Mac. Les écritures de fichiers concurrentes USB/BLE sont refusées jusqu’à fin ou expiration du transfert (10 s d’inactivité). L’éditeur dispose d’un délai de réponse de 4 s.

**[C/H]** Ce transport est activé pour la pile Bluetooth JieLi utilisée par le build standard ; la variante expérimentale `ble_stack = "own"` n’est pas prise en charge. Les commandes de mise à jour restent sur USB. **L’essai réel Mac BLE + iPad USB reste à effectuer** : les tests logiciels et le build ne prouvent pas la compatibilité CoreMIDI de l’appareil.

## Construire et tester

Depuis la racine du dépôt, après installation explicitement autorisée des dépendances :

```sh
npm --prefix editor ci
npm --prefix editor run typecheck
npm --prefix editor test
npm --prefix editor run build
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python ./build.sh --web
.venv/bin/python -m http.server 8000 --directory app/build/emu
```

`editor/dist/` et `app/build/` sont générés et ignorés. Le build de l'éditeur copie ses fichiers dans `app/build/emu/editor/` ; le build web suivant les recopie si `editor/dist/` existe. Un clone neuf nécessite donc le build de l'éditeur avant d'ouvrir son lien. Aucune dépendance npm n'est installée automatiquement par les tests.

Tests complets : `EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh`. Le parcours navigateur optionnel utilise `CHROME_BIN=/chemin/vers/chrome node tests/host/editor_browser_test.mjs`, avec un serveur localhost temporaire et un profil de navigateur jetable.
