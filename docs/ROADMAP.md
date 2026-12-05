# FM1 MIDI : fonctionnalités et prochaines validations

État local au 5 décembre 2026. **[V-code]** : vérifié dans les sources ; **[V-test]** : testé sur ce Mac ; **[H]** : hypothèse à vérifier sur matériel ; **[P]** : travail prévu. Aucune fonctionnalité n'a été installée sur le FM-1 physique.

## Ce que vous pouvez préparer maintenant

L'[éditeur complet](http://localhost:8000/editor/) permet de créer votre configuration et de l'essayer avec l'[émulateur](http://localhost:8000/). Démarrez l'émulateur avec **Switch on**, gardez-le ouvert et suivez [le guide](EDITOR.md). Les deux pages doivent avoir exactement la même origine : ne mélangez pas `localhost` et `127.0.0.1`.

| Fonction | Utilisation concrète | État logiciel |
| --- | --- | --- |
| 4 banques de 4 encodeurs | Préparer niveaux, effets, départs et autres paramètres | [V-code/test] |
| Noms de 8 caractères | Lire `Volume`, `Reverb`, etc. ; nom d'action annoncé à l'appui | [V-code/test] |
| Canal par assignation | Distinguer plusieurs pistes, indépendamment du canal général | [V-code/test] |
| CC absolus / deux modes relatifs | Envoyer une valeur 0–127, ou un mouvement positif/négatif | [V-code/test] |
| Accélération et interpolation | Accélération CTL, désactivée ou douce ; rampe absolue de 0 à 2 000 ms | [V-code/test] |
| Boutons et 27 touches | CC momentané/toggle, Note momentané/toggle, Program Change, macro, banque, profil, désactivé | [V-code/test] |
| Feedback MIDI | Mettre à jour valeurs et LEDs d'actions, y compris les banques inactives | [V-code/test] |
| LEDs | Automatique, éteinte, allumée ou suivant le feedback ; couleurs physiques conservées | [V-code/test] |
| 4 macros | Enchaîner jusqu'à 8 CC/Note/PC avec délais ; interruption avec REC | [V-code/test] |
| 4 profils embarqués | Sauvegarder plusieurs configurations et les rappeler par une action physique | [V-code/test] |
| Éditeur React/TypeScript | Créer hors ligne, importer/exporter JSON, lire/envoyer par MIDI SysEx et relire le résultat | [V-code/test simulateur] |

Les numéros MIDI sont vos conventions de mapping : **aucun CC ni Note n'est présenté comme une commande Loopy Pro prédéfinie**. Par exemple, préparez quatre noms `Track1` à `Track4`, CC 20 à 23 sur le canal 1, puis associez ces messages aux fonctions souhaitées dans votre projet musical. **[H]** Leur effet, le mode relatif accepté et le feedback dépendent du réglage réel de Loopy Pro, non testé ici.

## Changement de banque et de profil

**[V-code]** En conservant les assignations CTL-1, tournez SELECT ou appuyez sur FX pour changer de banque A–D. Une action `Banque` peut aussi pointer directement vers 0=A, 1=B, 2=C ou 3=D. Une banque change les quatre encodeurs et les actions des boutons/touches ; une note personnalisée déjà tenue conserve son Note Off sur son canal d'origine.

**[V-code]** Un profil contient les quatre banques, actions, macros et options. Sauvegarder dans un emplacement depuis l'éditeur ne l'active pas. Charger un emplacement prépare un brouillon ; **Envoyer la configuration** l'active. Une action physique `Profil` rappelle un emplacement 0–3 après relâchement des commandes. HOME et REC restent réservés pour conserver la navigation et l'arrêt des notes/macros.

## Jalons réalisés et preuves

| Jalon | Livrable local | Vérification |
| --- | --- | --- |
| Référence CTL-1 | Comportement par défaut conservé, sous-modules inchangés | Scénarios host FM-1, USB seul et SMK-37 |
| Cœur configurable | `controls.c`, `advanced.c`, adaptation entrées/écran/LED | Tests C FM-1/SMK-37, WASM et navigateur |
| Encodeurs | Absolu, relatif offset 64, complément à deux, accélération, rampe linéaire | Signes, bornes, durée, congestion et annulation par feedback |
| Actions et macros | Canal/numéro capturés à l'appui ; une macro active, remplacement et libération des notes | Appui/relâchement, toggle, banque différente, délais, arrêt et nouvelle connexion USB |
| Profils | Projet format 5 ; migration des formats 2/3/4 ; quatre paires A/B | 3 220 octets FM-1, 3 260 SMK-37 ; coupures simulées à chaque phase d'écriture et corruption de copie |
| SysEx | Service fichiers companion existant, schéma FMC2 indépendant du layout C | Aller/retour C/JS, CRC, tailles, ordre, transfert interrompu, état occupé et reboot |
| Éditeur | React/TypeScript, fichiers versionnés, transport simulé et Web MIDI | Typecheck, build, modèle Node et Chromium → câble MIDI virtuel → firmware WASM → relecture |

**[V-test]** Les 34 groupes de la suite applicative passent, avec ces tests et les régressions CTL-1. Le parcours Chromium est séparé et nécessite l'autorisation de lancer navigateur et serveur local. Les tests de mise à jour sont des simulations ; ils deviennent exécutables avec les packages matériels générés. Journaux : `app/build/tests/` ; captures : `editor-full.png` et `editor-browser.png` dans ce dossier.

```sh
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh
CHROME_BIN='/chemin/vers/Chrome' node tests/host/editor_browser_test.mjs
```

L'audit initial de fm1-base comptait 193 groupes réussis ; il reste une preuve distincte des nouveaux tests applicatifs. Voir [ARCHITECTURE.md](ARCHITECTURE.md).

## Avant utilisation sur votre FM-1

### 1. Produire et contrôler un package matériel

**[V-test]** Après accord explicite, le compilateur JieLi épinglé, le SDK AC79 au commit verrouillé et ses bibliothèques BLE ont été récupérés dans `base/.toolchain/`. Les variantes USB seule et Bluetooth compilent sur Apple Silicon via l'image Docker épinglée, en mode isolé. Les contrôles de taille et d'accès aux registres passent. Aucun appareil n'a été connecté par ces commandes.

**[V-test]** Le package Bluetooth utilise une image de 513 696 octets, 83 212/98 304 octets en RAM et 199 416/344 064 dans le pool. Les journaux, sommes SHA-256 et résultats finaux sont dans `app/build/BUILD-REPORT.md`. Les pilotes LCD et les sources du bootloader restent inchangés. **[H]** La consommation maximale de pile et le comportement des deux LCD restent à mesurer sur appareil.

### 2. Valider le contrat MIDI avec votre iPad

**[H]** Votre connexion prévue est USB ; les versions exactes iPadOS/Loopy Pro restent à relever sur l'iPad. Il faut tester réception CC/Note/PC, format relatif, émission du feedback, reconnexion et alimentation. L'éditeur n'interroge pas les noms ou l'état des boucles Loopy automatiquement.

**[H]** La prise en charge Web MIDI **avec SysEx** par votre navigateur iPad n'est pas établie. La configuration depuis un navigateur Mac compatible est une possibilité à tester sur le FM-1 ; le succès Chromium avec transport virtuel ne valide pas les ports USB physiques.

### 3. Essai matériel, après accord explicite

**[P]** Suivre [VALIDATION.md](VALIDATION.md) avec le package vérifié et une autorisation de flash distincte. Mesurer rotations rapides, latence, pertes sous charge, déconnexion avec notes tenues, profils, macros, LEDs et lisibilité des deux révisions LCD. Ne jamais modifier le bootloader ni effacer toute la flash.

## Limites de cette version

- Les quatre encodeurs de banque sont configurables. SELECT, ALGORITHM, PRESET et MASTER gardent leur rôle CTL-1 ; pickup du MASTER et réassignation universelle de ces commandes restent des extensions [P].
- Feedback indexé par canal/message, commun aux ports existants ; aucune séparation par port, synchronisation Loopy automatique ou couleur arbitraire. Le MIDI thru CTL-1 entre ports reste actif.
- Interpolation uniquement absolue, émission coalescée toutes les 10 ms au plus par encodeur. Le débit réel USB/BLE sous charge reste à mesurer.
- Une macro à la fois, somme des délais ≤30 s ; arrêt de sécurité après 31 s si elle est bloquée. Le compteur plateforme détecte une nouvelle connexion USB, pas un débranchement immédiat ni une perte BLE. Une liaison coupée ne permet pas de garantir la livraison d'un Note Off ; saturation, reconnexion et éventuelles reprises d'offs restent des validations matérielles nécessaires.
- Le format d'échange exclut valeurs MIDI courantes et réglages généraux CTL-1. Le stockage natif des profils conserve un projet CTL complet ; le runtime des notes, macros et LEDs n'est jamais sérialisé. L'autosave CTL-1 des valeurs reçues reste présent, avec délai de repos ; son découplage total reste à étudier avant un usage intensif du feedback.
- Pas de scripts libres, SysEx utilisateur, NRPN/14 bits ni protocole d'update dans l'éditeur.

**Aucun flash matériel n'est autorisé par cette feuille de route ou par la demande de poursuivre le développement.**
