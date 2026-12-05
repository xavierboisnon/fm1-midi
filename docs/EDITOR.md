# Éditeur FM1 MIDI

## Essayer maintenant

1. Ouvrez [l'émulateur](http://localhost:8000/) et cliquez sur **Switch on**. Après une mise à jour, rechargez avec **⌘⇧R**.
2. Ouvrez [l'éditeur complet](http://localhost:8000/editor/) dans un autre onglet et gardez l'émulateur ouvert.
3. Cliquez sur **Chercher le simulateur**, sélectionnez son entrée et sa sortie, puis **Connecter**.
4. Cliquez sur **Lire depuis le FM-1** pour charger les réglages existants.
5. Modifiez le brouillon, puis **Envoyer la configuration**. L'éditeur sauvegarde et relit le résultat.
6. Actionnez les commandes dans l'émulateur. Les quatre noms d'encodeurs apparaissent sur la page Play ; le nom d'une action est affiché brièvement à l'appui.

Les deux onglets doivent partager le même protocole, hôte et port. Le câble MIDI simulé utilise le `BroadcastChannel` de fm1-base ; il reste dans le navigateur, sans permission MIDI ni appareil physique. **[V-test]** Le test Chromium parcourt ces étapes avec le firmware WASM réel.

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

## Utiliser le port physique plus tard

**[V-code]** Le bouton **Autoriser MIDI USB / SysEx** appelle Web MIDI avec permission SysEx, puis demande une sélection explicite entrée/sortie. Le client vérifie l'identité de schéma FM1 MIDI v2 avant d'autoriser lecture/écriture. Il expose uniquement la configuration, sans flashage.

**[H]** Le port USB réel, Loopy Pro et le navigateur de l'iPad n'ont pas été testés. Le firmware d'origine du FM-1 ne fournit pas ce schéma ; il ne fonctionnera pas avec cet éditeur. Les packages matériels compilés passent les contrôles logiciels ; un essai matériel et une autorisation de flash séparée restent nécessaires.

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
