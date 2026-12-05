# FM1 MIDI : émulateur, build et premier essai sur FM-1

Procédure locale macOS, mise à jour le 2026-12-05. Les commandes se lancent depuis la racine du dépôt **`fm1-ctl`**, là où se trouve `build.sh` (pas depuis le dossier parent `fm1-lab1`).

Un premier build a été installé et testé avec Loopy par l’utilisateur. Les nouvelles modifications, dont l’édition Bluetooth depuis le Mac, nécessitent leur propre validation physique ; voir [EDITOR.md](EDITOR.md#usb-vers-ipad-éditeur-sur-mac-par-bluetooth). Le détail des preuves est dans [PROJECT_STATE.md](PROJECT_STATE.md), la matrice d'essai dans [VALIDATION.md](VALIDATION.md).

## 1. Prérequis

| Usage | Nécessaire |
| --- | --- |
| Tous les builds | Git et sous-modules, Python 3, environnement `.venv` avec Pillow |
| Émulateur | Emscripten (`emcc` dans le PATH), navigateur ; Node.js/npm pour l'éditeur React |
| Firmware matériel | Toolchain JieLi et SDK AC79 épinglés ; sur Mac, Docker démarré avec support Linux amd64 |
| Installation USB | `mido`, `python-rtmidi`, câble USB **de données**, alimentation stable et sauvegarde d'origine accessible |
| Essai Loopy | iPad, liaison USB adaptée et projet Loopy de test créé par toi |

Sur cette machine :

```sh
cd /Users/xb/labo/jeff/projects/dir1/fm1-lab1/fm1-ctl
git status --short
```

Sur un clone neuf, initialiser les dépendances :

```sh
git submodule update --init --recursive
python3 -m venv .venv
.venv/bin/python -m pip install Pillow mido python-rtmidi
npm --prefix editor ci
```

Vérifier les outils selon l'usage :

```sh
.venv/bin/python -c 'import PIL, mido, rtmidi'
node --version
emcc --version
docker info
```

Si `emcc` est introuvable, installer/activer Emscripten dans le terminal utilisé pour le build. Le SDK AC79 et la toolchain JieLi existent déjà ici sous `base/.toolchain/` et sont ignorés par Git. Pour un autre poste, voir [BUILDING.md](../BUILDING.md), notamment la section « FM1 MIDI fork: local validated tool paths ». Le script `setup_toolchain.sh --only jieli,ac79-sdk` ne garantit pas à lui seul tous les fichiers BLE ; sa sélection sparse peut retirer des dépendances BLE précédemment présentes.

Dans une session agent, les téléchargements, conteneurs et accès matériels suivent les permissions du dépôt. Rédiger ou suivre ce guide n'autorise pas un agent à flasher : il faut une demande explicite pour le package choisi.

## 2. Construire et lancer l'émulateur

Construire l'éditeur, puis le firmware en WASM :

```sh
npm --prefix editor run build
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python ./build.sh --board fm1 --web
```

Le build de l'éditeur produit `editor/dist/` et le copie dans `app/build/emu/editor/`. Le build web recopie ce dist s'il existe. Sur un clone neuf, il faut donc construire l'éditeur également.

Lancer le serveur dans un terminal qui restera ouvert :

```sh
.venv/bin/python -m http.server 8000 --bind 127.0.0.1 --directory app/build/emu
```

1. Ouvrir <http://localhost:8000/> et cliquer sur **Switch on**.
2. Ouvrir <http://localhost:8000/editor/> dans un deuxième onglet.
3. Garder les deux onglets ouverts, avec exactement le même hôte et le même port. Ne pas mélanger `localhost` et `127.0.0.1` dans les URL.
4. Dans l'éditeur : **Chercher le simulateur**, sélectionner son entrée et sa sortie, puis **Connecter**.
5. **Lire depuis le FM-1**, modifier, puis **Envoyer la configuration**.
6. Manipuler les commandes de l'émulateur et observer les messages MIDI.

Cette liaison utilise un câble virtuel dans le navigateur. Elle ne configure pas le FM-1 physique. Voir [EDITOR.md](EDITOR.md) pour les actions, macros et profils.

### Rafraîchir après une modification

1. Exporter le brouillon JSON de l'éditeur si nécessaire.
2. Après modification du C ou de la page émulateur, relancer le build `--web` ci-dessus. Après modification de l'éditeur, relancer `npm --prefix editor run build`. Si les deux ont changé, relancer les deux dans cet ordre : éditeur, puis web.
3. Le serveur HTTP peut rester actif : il sert les fichiers reconstruits.
4. Dans l'onglet émulateur, faire **⌘⇧R** (rechargement sans cache sous Chrome/Edge sur Mac), puis **Switch on** si nécessaire.
5. Recharger aussi l'onglet éditeur sans cache, rechercher/reconnecter le simulateur et relire sa configuration.

Un refresh sans rebuild ne compile pas le code. Les réglages du simulateur sont persistants : un refresh ne les remet pas à zéro. Utiliser une remise à zéro uniquement si souhaité, après export de la configuration.

Si une ancienne interface reste affichée : ouvrir les outils développeur, désactiver le cache pendant qu'ils sont ouverts et recharger les deux onglets. Si le port 8000 est occupé, utiliser le serveur déjà lancé s'il sert le bon dossier, ou choisir 8001 et adapter **les deux URL**. `Ctrl+C` arrête le serveur.

## 3. Construire le firmware matériel

Pour le premier essai USB vers Loopy, utiliser la variante sans Bluetooth :

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" \
JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain" \
FM1B_ISOLATE=1 PYTHON=.venv/bin/python ./build.sh --board fm1 --no-ble
```

Pour la variante avec Bluetooth :

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" \
JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain" \
FM1B_ISOLATE=1 PYTHON=.venv/bin/python ./build.sh --board fm1
```

| Sortie | Utilisation |
| --- | --- |
| `app/build/ctl-usb.fwsc` | Package installable FM-1 sans Bluetooth |
| `app/build/ctl.fwsc` | Package installable FM-1 avec Bluetooth |
| `app/build/ctl.bin` | Binaire intermédiaire, réutilisé/écrasé par les builds ; ne pas envoyer directement |
| `app/build/emu/` | Émulateur navigateur, pas un package à installer |

Attendre la réussite complète du builder et de ses contrôles mémoire/placement. Ne pas utiliser un ancien `.fwsc` resté dans le dossier après un build échoué. Les deux variantes ont la même identité de développement ; l'identité seule ne distingue donc pas les packages. Noter le commit, les modifications locales éventuelles, la variante et l'empreinte du fichier exact :

```sh
git rev-parse HEAD
git status --short
shasum -a 256 app/build/ctl-usb.fwsc
```

Les empreintes d'un précédent rapport ne valent plus après un rebuild. Les artefacts de `app/build/` ne sont pas versionnés.

## 4. Vérifications avant installation

Après une modification fonctionnelle, vérifier le comportement dans l'émulateur et lancer les contrôles pertinents. Suite applicative et éditeur :

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" \
EM_CACHE="$PWD/app/build/emscripten-cache" \
PYTHON=.venv/bin/python sh tests/run_tests.sh
npm --prefix editor run typecheck
npm --prefix editor test
```

Le parcours Chromium séparé est décrit dans [EDITOR.md](EDITOR.md). Les tests logiciels ne prouvent pas le comportement physique.

Avant le premier flash, vérifier l'accès à la sauvegarde d'origine décrite dans [BACKUP.md](BACKUP.md). Ne jamais modifier/écraser le bootloader ni effacer toute la flash. Conserver calibration et stockage Bluetooth. Le package inclut un **loader de mise à jour**, distinct du bootloader permanent ; ne pas installer un package de bootloader ou lancer une procédure de rescue dans ce parcours.

## 5. Installer sur le FM-1 par USB depuis le Mac

Utiliser le package **local de ce fork**. Les liens d'installation/release CTL-1 d'origine dans l'ancien manuel ne distribuent pas ces nouvelles fonctions.

1. Brancher le FM-1 au Mac avec un câble USB de données et une alimentation stable.
2. Fermer les applications/onglets utilisant ses ports MIDI, notamment la connexion physique de l'éditeur.
3. Allumer normalement l'appareil et interroger son identité, sans écriture :

```sh
.venv/bin/python base/tools/fm1_install.py --info
```

4. Vérifier le fichier et lancer l'installation USB :

```sh
shasum -a 256 app/build/ctl-usb.fwsc
.venv/bin/python base/tools/fm1_install.py app/build/ctl-usb.fwsc
```

5. Vérifier le package et l'appareil affichés, puis répondre `y` à **Install?** pour démarrer l'écriture. Ne pas utiliser `--yes` ou `--force` pour ce premier essai.
6. Ne pas débrancher pendant l'écriture. Attendre la fin, le redémarrage et le message `done: the FM-1 runs ...`.
7. Relancer `--info` et vérifier écran, commandes et navigation.

Pour installer la variante BLE, remplacer le chemin par `app/build/ctl.fwsc` après vérification de son empreinte. Aucun besoin de flasher les deux variantes successivement.

L'installateur demande normalement au firmware de passer en mise à jour automatiquement. Si l'appareil n'est pas trouvé, vérifier câble, ports et applications concurrentes avant toute autre action. `--port "fragment du nom"` permet de sélectionner un port si nécessaire. Le mode de mise à jour manuel dépend du firmware actuellement présent ; les raccourcis du manuel CTL-1 ne doivent pas être supposés valables pour toute autre version.

En cas d'erreur, conserver la sortie exacte. Si l'installateur indique que l'appareil est resté dans le loader et demande de reprendre, suivre son message pour relancer **le même package**. En cas d'identité inattendue, écran vide ou boot incertain, arrêter la procédure et diagnostiquer ; ne pas lancer de restauration complète, de rescue ni d'installation de bootloader par défaut.

## 6. Configurer puis essayer dans Loopy

Pour configurer depuis le Mac par Bluetooth tout en gardant l’USB vers l’iPad, suivre la [procédure Bluetooth complète de l’éditeur](EDITOR.md#usb-vers-ipad-éditeur-sur-mac-par-bluetooth) : activation radio, connexion macOS, ports de l’éditeur, lecture/envoi/relecture et dépannage.

1. Sur le Mac, ouvrir l'éditeur local. Choisir **Autoriser MIDI USB / SysEx**, autoriser SysEx et sélectionner les ports physiques du FM-1. Le simulateur n'est pas nécessaire pour cette connexion.
2. Lire la configuration, créer un encodeur CC absolu et un bouton Note ou CC, puis envoyer la configuration. Exporter le JSON pour conserver le mapping. Relâcher les commandes et arrêter lecture/macros avant le transfert.
3. Fermer la connexion éditeur, puis connecter le FM-1 à l'iPad avec la liaison USB adaptée.
4. Dans ton projet Loopy de test, associer par apprentissage MIDI l'encodeur au volume d'une boucle et le bouton à lecture/arrêt. Canal et numéro doivent correspondre à la configuration FM-1 ; aucun CC ou Note n'est une commande Loopy prédéfinie dans ce firmware.
5. Vérifier d'abord le mode absolu, l'appui/relâchement et les changements de banque ; tester ensuite relatif, feedback et macros selon les besoins. Le format relatif doit correspondre à celui attendu dans Loopy.
6. Noter versions iPadOS/Loopy, package/empreinte, alimentation et résultat dans la matrice de [VALIDATION.md](VALIDATION.md).

L'éditeur sert à configurer les commandes ; il n'est pas nécessaire de le garder ouvert pendant l'utilisation dans Loopy. La compatibilité Web MIDI/SysEx du navigateur iPad reste non vérifiée : la configuration depuis le Mac évite d'en dépendre pour ce premier essai.
