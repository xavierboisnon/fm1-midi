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

## Huit modes de contrôles

Les boutons **?** expliquent chaque choix à côté du champ : affectation, format MIDI, nom, accélération, interpolation, feedback, rattrapage et sélection par appui/maintien. Ils s’ouvrent au clic, au clavier ou au survol sur ordinateur.

Dans **Modes**, activez le système puis choisissez le mode de démarrage (1–8), les noms et le seuil du maintien (0 = 300 ms ; sinon 100–2 000 ms). Les quatre banques A–D restent le socle historique ; importer une ancienne configuration laisse les modes désactivés.

Pour chaque mode, sélectionnez un contrôle : les quatre knobs, les rotations SELECT/ALGORITHM/PRESET, MASTER, les 27 touches ou les 14 boutons. **Conserver** ne change pas sa dernière affectation ; **Reprendre le réglage classique** reprend son rôle du socle ; **Désactivé** absorbe son entrée. Le choix **Affectation du mode** porte sur le rôle du contrôle : conserver son dernier réglage, le personnaliser ici, reprendre son réglage classique ou le désactiver. Le **Format MIDI** est un réglage distinct, proposé après Personnaliser : absolu (valeur 0–127, par exemple un volume) ou relatif (mouvement +/− dans le format attendu par le logiciel). Il ne sélectionne pas l'un des huit modes.

Les encodeurs personnalisés ont les mêmes champs que les encodeurs classiques : nom ASCII de 8 caractères, CC, canal, format absolu/relatif, accélération rapide CTL/désactivée/douce, interpolation 0–2 000 ms et feedback suivre/ignorer. SELECT/ALGORITHM/PRESET disposent aussi de ces options quand ils sont personnalisés en CC. MASTER est un potentiomètre absolu : nom, CC, canal, feedback et rattrapage ; accélération et formats relatifs ne s'appliquent pas à sa position physique. Les touches/boutons acceptent un nom, CC, Note, PC, macro, banque classique ou profil, avec les mêmes paramètres momentané/toggle et LED que dans la configuration classique. HOME et REC restent réservés. Les rotations réassignées s'appliquent dans Play ; la navigation des autres pages reste disponible.

Exemple de la cible : mode 1, knobs CC 20–23 et MASTER CC 7 ; mode 2, knobs CC 32–35 et MASTER **Conserver**. Assignez une touche au mode 1, une autre au mode 2. Les sélecteurs sont globaux et leurs LEDs indiquent le mode actif. Le numéro physique de touche de l'éditeur est celui de l'émulateur ; vérifier sur le clavier réel avant de retenir un nom de note.

| Geste du sélecteur | Comportement |
| --- | --- |
| Appui | Applique immédiatement et conserve après relâchement |
| Maintien | Applique pendant l'appui puis restaure les affectations précédentes |
| Appui court / maintien | Applique immédiatement ; conserve si relâché avant le seuil, restaure sinon |

Les sélections permanentes modifient un socle d'affectations en mémoire. Les maintiens s'y superposent dans l'ordre des enfoncements ; le dernier a priorité. Relâcher un maintien retire sa couche, même si d'autres touches sont encore tenues. Un appui court pendant un maintien modifie le socle ; les maintiens restants continuent de s'y superposer. **Conserver** est cumulatif : si MASTER a été réassigné au CC 10, un mode qui ne le modifie pas garde le CC 10. Les maintiens ne restaurent pas les valeurs MIDI déjà envoyées.

Les affectations de mode utilisent une valeur absolue initiale de 64, distincte par mode/contrôle, puis suivent leurs gestes et le feedback CC. L'accélération et l'interpolation utilisent les mêmes règles que dans les banques classiques, en format absolu uniquement. Les rampes sont coalescées à 10 ms ; elles sont annulées si le contrôle change d'affectation. Un feedback suivi recale la valeur et arrête la rampe ; Ignorer conserve le geste et la rampe locaux. Conserver garde aussi le nom et les options de l'affectation précédente. MASTER attend que sa position traverse la cible (64 sans feedback) avant d'émettre. Un feedback vers MASTER réarme ce rattrapage. Un changement de mode seul n'envoie aucun message MIDI. Les notes/CC momentanés sont relâchés sur la destination capturée à l'appui.

Le mode de démarrage est rappelé après reboot ou activation d'une configuration ; le dernier mode joué et les valeurs des modes ne sont pas persistés. Panic retire les maintiens sans changer la sélection permanente.

L'éditeur utilise le schéma **configuration/8** et FMC8 (15 329 octets). JSON v1/v2/v3/v4/v5/v6/v7 et FMC2/FMC3/FMC4/FMC5/FMC6/FMC7 sont migrés à l'import ; la connexion matérielle exige le firmware avec ce schéma correspondant. Les configurations de la première version des modes conservent leurs gestes non accélérés à l'import, avec noms vides et interpolation nulle. L'ancien firmware sauvegardé ne comprend pas ce nouveau format. Les objets flash existants sont conservés : le projet natif est compressé dans leur limite de 3 840 octets. Une configuration très remplie et peu compressible peut dépasser cette limite ; elle est alors refusée avant écriture/activation. Conserver un export JSON. Aucun nouvel emplacement flash ni objet calibration/Bluetooth modifié.

## Sélection d’instrument

Dans l’onglet **Instruments**, activez la sélection puis indiquez le canal et le CC commun attendus par Loopy. Toutes les **26 touches après T1** sont déjà associées à des valeurs **1 à 26 par défaut**. Saisissez directement leur nom : **cinq caractères ASCII maximum**. Les valeurs sont affichées en lecture seule ; aucune touche n’est à affecter ou à ajouter. Un nom vide reste sélectionnable.

Maintenez **la touche la plus à gauche (T1)** avec le petit doigt : l’aide s’ouvre immédiatement sur le FM-1. Avec la même main, appuyez sur une autre touche. Un seul CC est envoyé à l’appui, sans note ni CC au relâchement. Relâchez T1 pour retrouver l’écran et les actions précédents. Plusieurs choix pendant un maintien sont permis ; les contrôles gardent leurs affectations.

L’écran montre deux rangées d’une octave F–E, avec les noms écrits verticalement, en gras et agrandis dans les touches. Un bandeau contrasté affiche en grands caractères le dernier choix local ou reçu de Loopy (ou le numéro de touche si son nom est vide). La vue dessine T1–T24 ; les trois dernières touches T25–T27 restent utilisables et éditables, mais ne figurent pas dans le dessin. Leur nom apparaît dans le bandeau lorsqu’elles sont sélectionnées. Le choix local est optimiste ; le retour MIDI de Loopy peut le confirmer ou le remplacer.

L’aperçu suit la même table que le firmware. Cliquez une touche ou son nom vertical pour éditer son nom ; cela ne change pas sa touche. Cliquez **Envoyer la configuration** pour appliquer les noms et réglages. Sauvegardes, profils et exports JSON les conservent. À l’import des anciennes configurations à huit entrées, les positions et valeurs sont conservées, les noms abrégés à cinq caractères ; les nouvelles touches prennent leurs valeurs par défaut. Les configurations antérieures à la sélection la laissent désactivée.

**Dans l’émulateur :** Maj + clic sur T1 verrouille son maintien ; relâchez Maj, puis cliquez normalement une touche de choix. Refaire Maj + clic sur T1 la libère. Un clic droit fait également basculer le maintien. Activez d’abord la fonction et envoyez-la au simulateur depuis l’éditeur.

T1 est réservée au maintien lorsque la sélection est activée ; pendant le maintien, les choix priment sur les actions et sélecteurs des autres touches. La fonction concerne le clavier FM-1 ; le chemin d’entrée SMK-37 ne l’active pas. Ergonomie physique, LCD réel et mappings Loopy restent à vérifier sur appareil. Spécification : [SELECTION_INSTRU.md](SELECTION_INSTRU.md).

### Retour de sélection depuis Loopy

Le firmware utilise le même **canal MIDI et CC commun de sélection** dans les deux sens. Aucun réglage supplémentaire n’est nécessaire sur le FM-1.

1. Dans Loopy, à chaque endroit qui sélectionne un instrument, ajouter une action **Send MIDI Message**, ciblant la sortie MIDI du FM-1.
2. Choisir **Control Change**, le canal et le numéro de CC indiqués dans l’onglet Instruments, puis la valeur affichée pour cet instrument. Exemple avec canal 16 / CC 102 : Piano = 1, Basse = 2.
3. Changer d’instrument dans Loopy. Hors maintien, le FM-1 affiche brièvement son nom ; pendant le maintien de T1, le bandeau et la touche suivent immédiatement le choix reçu.

Les valeurs doivent identifier les instruments. Le feedback automatique de Loopy peut être utilisé s’il renvoie exactement ces valeurs ; un retour d’état bouton 0/127 ne remplace pas les valeurs 1–26 du mapping par défaut. Référence : [manuel Loopy Pro, actions MIDI et feedback](https://loopypro.com/manual/).

Le retour est consommé sur le FM-1 : pas de nouvelle sélection envoyée, pas de retransmission USB/BLE de ce CC, pas de changement des encodeurs et pas de sauvegarde. Réservez ce couple canal/CC à la sélection. Les valeurs inconnues laissent le choix précédent ; les doublons conservent le choix courant s’il correspond, sinon prennent la première touche correspondante. Canal Général suit le canal général courant. Désactiver la fonction restaure le MIDI thru normal.

La sélection courante n’est pas persistée après redémarrage ou activation de configuration. Pour démarrer synchronisé, renvoyer le choix courant depuis Loopy au chargement du projet ou à la reconnexion. Le FM-1 ne sollicite pas automatiquement cet état. La procédure Loopy et les échanges physiques restent à valider sur iPad ; les messages et l’affichage sont testables dans l’émulateur.

## Profils, fichiers et activation

- **Exporter JSON** conserve le brouillon complet sur votre ordinateur, sans connexion nécessaire.
- **Importer JSON** valide un fichier puis demande confirmation avant de remplacer le brouillon. Rien n'est envoyé automatiquement.
- **Sauvegarder le brouillon 1–4** écrit un emplacement embarqué, sans changer la configuration active.
- **Charger le profil 1–4** lit cet emplacement dans un brouillon, après confirmation. Cliquez ensuite sur **Envoyer** pour l'activer.
- Une action physique `Profil` rappelle directement l'emplacement choisi après relâchement des commandes. Les notes de l'ancien mapping sont arrêtées.

Lire depuis l'appareil en présence de modifications demande confirmation. Une déconnexion conserve le brouillon et bloque les nouveaux envois. Relâchez touches et boutons et arrêtez lecture/macros avant un transfert : l'appareil peut répondre « occupé ».

JSON : `fm1-midi-configuration`, version 4, maximum 256 Kio (incluant les exports indentés des huit modes). Les fichiers d'encodeurs version 1 sont importables, avec actions CTL par défaut ; leur nom doit tenir dans 16 caractères ASCII. Aucune troncature silencieuse. Les réglages généraux CTL-1 et les valeurs MIDI courantes ne passent pas dans ce format ; le canal Général dépend donc toujours de l'appareil de destination.

## Éditeur autonome sur iPad : transfert, mise à jour et lancement

Le Mac sert à compiler et transférer les fichiers de l’éditeur. Ensuite, a-Shell sert ces fichiers localement sur l’iPad et MIDIWeb Browser ouvre l’interface avec accès MIDI. Aucun serveur sur le Mac ni hébergement externe n’est nécessaire pendant l’utilisation. Ce paquet contient seulement l’éditeur, sans émulateur ni firmware.

**État au 2026-12-05 : [U]** créer un fichier dans Documents a rendu le dossier a-Shell visible dans Fichiers chez l’utilisateur. **[C]** L’éditeur compilé contient `index.html`, `app.js` et `app.css`. **[H]** Le parcours complet sur iPad, notamment lecture/écriture/relecture SysEx avec le FM-1, reste à confirmer ; le dépannage du dossier ne prouve pas la validation MIDI.

### 1. Préparer l’iPad une première fois

Installer [a-Shell](https://apps.apple.com/us/app/a-shell/id1473805438) et la dernière version de [MIDIWeb Browser](https://apps.apple.com/us/app/midiweb-browser/id6757226617). Utiliser MIDIWeb pour l’éditeur : Safari sur iPad ne fournit pas l’API Web MIDI nécessaire.

Dans a-Shell, créer un fichier pour rendre son dossier Documents visible dans Fichiers :

```sh
touch ~/Documents/test.txt
```

Revenir dans **Fichiers → Explorer → Sur mon iPad** : le dossier **a-Shell** doit apparaître. Dans le terminal, `~/Documents` correspond au contenu de ce dossier, pas au dossier Documents d’iCloud Drive. **[U]** Cette manipulation a résolu l’absence du dossier dans Fichiers, alors que le sélecteur `pickFolder` le montrait déjà. Le mécanisme interne de cet affichage n’a pas été vérifié.

### 2. Compiler et préparer la mise à jour sur le Mac

Depuis la racine du dépôt `fm1-ctl`, avec les dépendances npm déjà installées :

```sh
npm --prefix editor run build
python3 - <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

source = Path('editor/dist')
archive = Path('app/build/fm1-ipad.zip')
archive.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(archive, 'w', ZIP_DEFLATED) as package:
    for name in ('index.html', 'app.js', 'app.css'):
        package.write(source / name, 'fm1-ipad/editor/' + name)
print(archive.resolve())
PY
```

Le ZIP est recréé à chaque exécution. Le build web/WASM et le build firmware ne sont pas nécessaires pour cette mise à jour de l’éditeur.

### 3. Transférer ou remplacer les fichiers sur l’iPad

1. Transférer `app/build/fm1-ipad.zip` du Mac vers l’iPad par AirDrop ou iCloud Drive, puis retrouver l’archive dans Fichiers.
2. Pour une mise à jour, exporter d’abord tout brouillon à conserver avec **Exporter JSON** dans l’éditeur. Arrêter le serveur a-Shell avec **Ctrl+C** s’il tourne.
3. Toucher le ZIP dans Fichiers pour le décompresser. Le dossier obtenu doit contenir `editor`, qui contient les trois fichiers `index.html`, `app.js` et `app.css`.
4. Au premier transfert, déplacer le dossier décompressé dans **Sur mon iPad → a-Shell** et le nommer **fm1-ipad**.
5. Pour une mise à jour, remplacer les trois fichiers dans **a-Shell → fm1-ipad → editor** par ceux de la nouvelle archive. Choisir **Remplacer** si Fichiers le demande. Conserver le même chemin : ne pas créer `fm1-ipad/fm1-ipad/editor` ni utiliser un dossier suffixé `fm1-ipad 2` pour le lancement.

Le résultat attendu est `~/Documents/fm1-ipad/editor/index.html`, avec `app.js` et `app.css` à côté. Cette copie met à jour l’interface ; elle n’envoie aucune configuration et ne modifie pas le firmware du FM-1.

### 4. Lancer l’éditeur sur l’iPad

Dans a-Shell :

```sh
cd ~/Documents/fm1-ipad
ls editor
python3 -m http.server 8000 --bind 127.0.0.1
```

`ls editor` doit afficher les trois fichiers. Laisser le serveur tourner et garder **a-Shell et MIDIWeb visibles côte à côte** pour éviter que la mise en arrière-plan suspende le serveur. Dans la barre d’adresse de MIDIWeb, ouvrir :

```text
http://localhost:8000/editor/
```

Ici, `localhost` désigne l’iPad lui-même. Après une mise à jour, recharger la page dans MIDIWeb avant de reconnecter le MIDI. Après fermeture ou suspension d’a-Shell, relancer le serveur si la page ne répond plus. **Ctrl+C** arrête le serveur ; les fichiers restent sur l’iPad pour le prochain lancement. Une fois les applications et les fichiers installés, ce parcours local ne nécessite pas Internet.

### 5. Connecter le FM-1 et vérifier les transferts

1. Brancher le FM-1 en USB à l’iPad avec un câble de données et, si nécessaire, l’adaptateur adapté à l’iPad.
2. Dans l’éditeur ouvert dans MIDIWeb, toucher **Autoriser MIDI USB / Bluetooth / SysEx** et accepter l’autorisation demandée.
3. Choisir le FM-1 en **Entrée MIDI** et en **Sortie MIDI**, puis toucher **Connecter**. Ne pas choisir le simulateur.
4. Toucher **Lire depuis le FM-1**, attendre **Configuration lue depuis le FM-1.**, puis **Exporter JSON** pour conserver une copie.
5. Pour vérifier l’écriture, changer uniquement le nom d’un encodeur. Relâcher les commandes et arrêter séquenceur/macros avant de toucher **Envoyer la configuration**.
6. Attendre **Configuration envoyée, sauvegardée et relue.**, puis vérifier le nom sur le FM-1. Si un transfert échoue, relever le message exact ; après un envoi incertain, relire la configuration avant de renvoyer.

La lecture, l’écriture et la relecture matérielles sur iPad restent **[H]** tant que leurs résultats n’ont pas été rapportés. La fiche de MIDIWeb mentionne des corrections pour les sites HTTP locaux et le SysEx du FM-1 ; cela ne valide pas à elle seule notre protocole de configuration.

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


## Touches expressives

Dans **Modes**, activez les huit modes. Dans **Expression**, choisissez le mode et la touche physique, puis « Personnaliser les gestes ». La configuration s’applique sur toutes les pages du FM-1, y compris le séquenceur. « Conserver » hérite de l’affectation expressive précédente ; « Reprendre les actions ordinaires » rend la touche aux affectations classiques/de mode existantes ; « Désactiver » absorbe le geste. Les sélecteurs de mode et la sélection d’instrument sont prioritaires. Une touche tenue garde ses destinations jusqu’au relâchement.

L’appui peut envoyer un CC, une Note ou un Program Change, ou ne rien envoyer. CC/Note : momentané ou bascule ; valeur/vélocité fixe ou mesurée, plage et courbe linéaire/douce/dure. Une Note se termine par Note Off ; sa valeur de relâchement est la vélocité du Note Off, pas une mesure de vitesse de relâchement.

La pression a sa propre destination et son propre canal : CC, aftertouch polyphonique (note cible explicite), pression de canal ou pitch bend. Plage et courbe indépendantes ; inverser les valeurs de début/fin inverse le geste. Lissage 0–2 000 ms ; au relâchement, retour immédiat, retour progressif 0–5 000 ms, ou conservation de la dernière valeur effectivement envoyée. Une nouvelle frappe termine le retour précédent sur son ancienne destination avant d’utiliser la nouvelle. Panic arrête notes, actions et rampes et renvoie la valeur de retour même en mode conservation.

**Exemple sans note :** le bouton « Exemple : effet CC20 + intensité CC21 » configure l’appui en CC20 127, le relâchement en CC20 0, et la pression en CC21 0–127. Choisissez les canaux puis associez CC20 à l’activation et CC21 au paramètre voulu dans Loopy. Ces numéros sont des exemples, pas des commandes réservées ni un mapping universel de Loopy. Pour laisser une traîne de delay/réverbération, gardez l’effet activé et utilisez une action « Aucune — pression seule » pour doser son envoi.

**Capteurs FM-1 :** les 20 premières touches analogiques mesurent vélocité et pression ; les sept dernières ont une vélocité issue de la sonde, sans pression. Sans mesure disponible, la vélocité générale sert de repli. Les réglages expressifs activent le scan même si la vélocité/aftertouch classiques sont désactivés. Le pitch bend est dérivé de la pression, sans détection de mouvement latéral ; la plage 0–127 est convertie en MIDI 14 bits (64 = centre). CC, pression de canal et pitch bend sont partagés par les touches utilisant le même canal/destination. Pas d’allocation de canaux MPE automatique. Ces gestes concernent le chemin clavier FM-1, pas le clavier SMK-37.

L’éditeur du prototype exige le firmware avec schéma configuration/8 ; le firmware 0.2.0 installé utilise configuration/7. Les imports des anciens fichiers restent possibles, expression inactive. Conservez un export avant migration ; les configurations trop volumineuses sont refusées sans remplacer la configuration active. La fonction est vérifiée en simulation ; l’essai sur FM-1 et dans Loopy reste à faire.


## Pression à référence stable — prototype local

L’onglet **Pression** règle la mesure commune à l’aftertouch classique et aux destinations Expression. Par défaut, la pression utilise une référence fixe par touche : une même résistance du capteur donne une même valeur cible indépendamment de la vélocité de la frappe ou de la pression initiale. La vélocité conserve son algorithme existant. L’option **Pression supplémentaire après l’appui — ancien calcul** conserve le comportement précédent, y compris son recalage à l’attaque.

Réglages initiaux : seuil 4/127, sensibilité 100 %, courbe linéaire et lissage de 30 ms. Le lissage réduit un pic d’attaque mais introduit un délai ; 0 ms expose la valeur immédiatement. La sensibilité va de 10 à 200 %, le seuil de 0 à 126, le lissage de 0 à 1 000 ms. Ces réglages s’appliquent à la mesure stable. Les réglages de courbe/lissage d’Expression s’y ajoutent pour chaque destination. Sur la page Touch du FM-1, le quatrième encodeur règle la sensibilité stable en pourcentage lorsque sa fonction Touch est accessible ; en mode historique il conserve le réglage de −5 à +5.

**Premier essai sur quelques touches :** les 20 premières touches disposent d’une mesure analogique ; les sept dernières restent sans pression. Les références proposées sont ADC 896 pour un appui léger et 530 pour un appui ferme : ce sont des points de départ hérités de la plage de mesure existante, pas une calibration physique de ton exemplaire. Les deux champs à zéro réutilisent ces valeurs. Chaque touche peut avoir ses propres bornes. La valeur ADC diminue avec la pression et est convertie sur une échelle logarithmique de résistance ; aucune mesure de force étalonnée n’est revendiquée.

Pour lire le relevé, utiliser le correctif 0.3.1 ou une version ultérieure : dans la 0.3.0, la ligne était coupée par la limite de la zone d’affichage. Dans le correctif, elle se trouve sous « Stable pressure », au-dessus de « Lowest » ; au repos elle indique « ADC: hold T2-T20 ».

Après installation explicitement approuvée du prototype, ouvrir la page Touch, tenir une seule touche analogique et relever l’ADC affiché une fois le geste stabilisé. Noter une valeur à appui léger, puis une à appui ferme confortable. Dans Pression, choisir la touche et saisir les deux références ; appui ferme >185, appui léger au moins 8 points au-dessus. Envoyer la configuration après avoir relâché les commandes. Ce réglage reste dans le projet et les profils, sans écriture de la calibration matérielle.

Comparer sur la même touche : frappe douce puis pression croissante ; frappe rapide puis maintien ; allègement sans Note Off et réappui. Pour un même maintien final, la valeur doit se rapprocher de la même cible (avec le délai du lissage). Vérifier aussi la stabilité pendant plusieurs secondes, le retour vers zéro en allégeant et les pics lors des frappes. Ajuster quelques touches avant de généraliser ; garder l’option historique pour comparer.

Les imports anciens et projets natifs v10 migrent vers la référence stable avec ces valeurs initiales. Les affectations MIDI sont conservées ; la réponse de pression change volontairement. Le prototype est vérifié sur capteurs synthétiques et émulateur ; aucun essai physique n’est encore établi, aucune publication ni installation automatique.
