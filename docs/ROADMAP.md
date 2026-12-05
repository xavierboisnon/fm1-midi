# Feuille de route : contrôleur MIDI universel pour FM-1

Établie le 5 décembre 2026 à partir de [l'audit d'architecture](ARCHITECTURE.md). Toute étape ci-dessous est une **proposition [P]**, sauf les résultats initiaux explicitement marqués **[V-test]**. Les capacités de Loopy Pro et de l'iPad restent des **hypothèses [H]** jusqu'à validation. Aucun changement de comportement n'est réalisé par cette documentation.

## Règles de réalisation

- Un incrément petit, testable et réversible par changement ; conserver les sous-modules épinglés.
- Réutiliser `plat.h`, la calibration et le stockage transactionnel ; éviter les modifications BSP.
- Garder le comportement CTL comme référence pendant l'extraction des modules.
- Développer d'abord avec host/WASM et transport simulé, sans matériel.
- Demander l'autorisation avant les opérations externes nécessaires ; aucune installation ni publication automatique.
- Aucun flashage sans autorisation explicite pour l'essai concerné. Aucun changement de bootloader. Une compilation ou un accord sur cette roadmap ne vaut pas autorisation de flashage.

## 0. Référence reproductible — état actuel

**[V-test]** Les 21 groupes CTL exécutés passent : GM, trois builds host, deux tests web et quinze scénarios. Les deux tests de mise à jour sont ignorés faute de package. Les 193 groupes de la suite fm1-base passent également ; son chemin de mise à jour est ignoré faute de package du template. WASM produit : 390 337 octets. La compilation matérielle sans BLE s'arrête sur le SDK AC79 absent. Les commandes et limites de validation sont dans `ARCHITECTURE.md` ; la suite plateforme complémentaire est consignée dans `app/build/base-tests-audit.log`.

Travail restant : figer une commande de validation avec Python explicite et cache Emscripten writable, conserver les journaux, puis obtenir les dépendances épinglées pour les builds matériels après autorisation. La commande locale actuelle est :

```sh
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python sh tests/run_tests.sh
```

**Acceptation :** résultats classés exécuté/réussi/échoué/ignoré ; chaîne host/web reproductible ; compilation FM-1 avec et sans BLE et rapports de taille lorsque les prérequis auront été autorisés. Aucune installation sur appareil.

## 1. Contrat Loopy et faisabilité iPad — priorité immédiate

Définir un projet Loopy de référence et une petite table de commandes : niveau de piste, mute, déclenchement de boucle, changement de banque. Déterminer pour chaque commande message, canal, plage, comportement momentané/toggle et retour réellement émis. Ces choix ne sont pas vérifiés par le dépôt CTL.

Vérifier séparément : réception MIDI USB par Loopy sur iPad, émission de feedback vers le FM-1, formats relatifs utilisables, ports virtuels éventuels et comportement à la reconnexion. Vérifier Web MIDI **avec SysEx** sur la combinaison exacte iPadOS/navigateur ; si nécessaire, demander d'abord l'autorisation pour la recherche ou l'essai externe. Si l'éditeur web ne fonctionne pas sur l'iPad cible, prévoir sa configuration sur Mac, ou étudier plus tard un pont natif, sans rendre le firmware dépendant de ce pont.

**Acceptation :** matrice de compatibilité avec versions et preuves, captures MIDI aller/retour, définition de ce que « feedback » signifie pour chaque contrôle. Ne pas bloquer le mapping host sur cette enquête, mais ne pas engager l'architecture d'un éditeur exclusivement iPad avant son résultat.

## 2. Extraire un cœur de contrôle sans changer les résultats CTL

Introduire IDs stables des commandes, événement appui/relâchement/delta/valeur absolue, état runtime et sortie MIDI via un routeur. Extraire progressivement la lecture d'entrées, le suivi des notes, l'émission et le feedback de `ui.c`. Garder pages et actions actuelles comme adaptateur de compatibilité ; l'accès à la calibration ne devient pas une assignation MIDI.

**Acceptation :** scénarios CTL inchangés, mêmes messages observés, aucun Note Off perdu ; sorties comparées en ignorant uniquement les artefacts non déterministes explicitement identifiés. Le cœur peut être testé avec une horloge et des ports faux. Pas de nouveau protocole à cette étape.

## 3. MVP : assignations et banques configurables en mémoire

Créer un profil typé avec quatre banques initiales et noms bornés. Commencer par les quatre encodeurs de banque, puis les boutons et touches. Ajouter CC absolu, Note momentané/toggle, Program Change, canal indépendant par assignation, destination explicite. Les trois encodeurs de navigation peuvent être assignables après définition d'une méthode garantie d'accès à la configuration. Les noms sont d'abord limités aux glyphes vérifiés.

**Acceptation :** tests de chaque type/canal, limites 0/127 et PC à une donnée ; changement de banque pendant une note tenue ; noms tronqués proprement ; panic toujours accessible. Un profil de compatibilité recrée les CC de CTL. Le prototype fonctionne dans l'émulateur sans éditeur ni sauvegarde obligatoire.

## 4. Encodeurs et reprise des valeurs

Ajouter formats relatifs sortants explicites (au minimum offset binaire et complément à deux, après validation Loopy), accélération par assignation et horloge injectable. Ajouter ensuite interpolation absolue optionnelle, borne de fréquence, coalescence et annulation de trajectoire. Définir pour MASTER un mode direct et un mode de reprise progressive/pickup après changement de profil.

**Acceptation :** tests des signes, zéro, vitesse lente/rapide, grandes rotations, limites et inversion ; trajectoires déterministes sans saut final oublié ; pas de saturation non bornée de la sortie. Les tests ne doivent pas tous utiliser `spin`, qui désactive l'accélération dans le host. Pas d'interpolation relative par défaut.

## 5. Feedback bidirectionnel, écran et LEDs

Indexer les correspondances par origine/port, canal et message. Mettre à jour le runtime sans réémettre vers l'émetteur. Définir priorité entre geste local et retour tardif, état inconnu à la connexion, synchronisation demandée uniquement si l'hôte la prend en charge. Mapper valeurs/états aux labels et aux LEDs présentes : éteint/faible/allumé, clignotement borné et PLAY rouge/vert selon les possibilités du BSP.

**Acceptation :** tests d'échos, feedback de banques inactives, canaux identiques sur ports distincts, messages inattendus et déconnexion. Les LEDs ne prétendent pas reproduire les couleurs arbitraires de Loopy. Le résultat Loopy reste une validation spécifique du jalon 1.

## 6. Codec et sauvegarde de plusieurs profils

Définir un format sérialisé versionné, limites explicites, CRC et migration depuis une version précédente prise en charge. Séparer réglages de profils et valeurs runtime. Mesurer la taille réelle avant de fixer le nombre de profils : cible initiale proposée de quatre profils seulement si le budget flash/RAM le confirme. Préserver `OBJ_PANEL`, `OBJ_BLE`, les régions réservées et l'indexation des objets existants.

Commencer avec des objets A/B de 3 840 octets maximum ; passer à `plat_file_*` multisecteur si nécessaire. Prévoir un catalogue récupérable par générations, des erreurs visibles et une activation atomique en RAM. Ne pas sauvegarder les retours MIDI en continu. L'import d'un profil invalide laisse l'ancien actif ; le changement de profil termine les notes détenues par l'ancien mapping.

**Acceptation :** aller/retour exact du codec, versions inconnues refusées proprement, chargement d'un ancien format testé, coupure simulée à chaque phase de commit, corruption d'une copie, échec de sauvegarde et redémarrage. Vérification automatique du non-chevauchement des régions et de la taille. L'essai de coupure sur appareil exige une autorisation distincte.

## 7. Service de configuration SysEx

Activer companion dans l'application, exposer capacités, fichiers de profils et quelques paramètres scalaires. S'appuyer sur les commandes et codecs de plateforme plutôt que créer immédiatement un second protocole. Les labels, listes de mappings et macros passent dans le fichier de profil ; les paramètres companion servent aux valeurs numériques adaptées. Définir une identité de schéma dans les métadonnées, le refus « occupé », la progression et les délais de transfert.

**Acceptation :** vecteurs binaires communs C/TypeScript, lectures/écritures chunkées, CRC invalide, mauvais ordre, dépassement de longueur, trame tronquée, déconnexion et reprise. Aucun changement actif avant validation complète. Les commandes réservées de l'updater ne sont pas redéfinies. Le code de l'éditeur ne propose aucune commande de mise à jour ou bootloader.

## 8. Éditeur React/TypeScript

Séparer packages modèle/validation, codec, client companion et transport des composants React. Commencer hors ligne : création, copie, noms, mapping des commandes, banques, import/export. Brancher ensuite un transport faux, le WASM, puis Web MIDI/SysEx. Fournir sélection explicite d'entrée/sortie, état de connexion, erreurs lisibles, progression et avertissement de conflit avant d'écraser une modification utilisateur.

**Acceptation :** tests de validation et codec sous Node, tests de composants sans matériel, parcours complet éditeur → profil → simulateur → relecture. Tests navigateur réels supplémentaires pour permissions, rechargement et déconnexion ; vérification sur Mac puis sur la plateforme iPad autorisée et effectivement compatible. L'émulateur actuel n'est pas une preuve de compatibilité navigateur de l'éditeur futur.

## 9. Macros bornées et profils avancés

Ajouter des listes d'actions MIDI et délais, nombre d'actions et durée maximale fixes, ordonnanceur non bloquant. Définir réentrance (ignorer, remplacer ou mettre en attente de façon bornée), arrêt, changement de profil et libération des notes. Commencer par CC/Note/PC ; différer scripts arbitraires, SysEx utilisateur illimité, NRPN/14 bits et intégrations spécifiques non nécessaires.

**Acceptation :** ordre et temps simulés, annulation à chaque étape, plusieurs macros, note tenue, queue pleine et déconnexion. Une macro n'empêche ni les Note Off ni les entrées physiques ni l'UI de progresser.

## 10. Validation matérielle explicitement autorisée

Après builds matériels et tests logiciels satisfaisants, préparer un protocole d'essai et le binaire exact à approuver : version, hash, fonctions modifiées et résultat attendu. Demander l'autorisation explicite avant tout flash. Ne pas modifier le bootloader ni utiliser un outil de récupération dans cet incrément.

Mesurer ensuite scan/rotations rapides, latence MIDI aller/retour, perte sous charge, BLE, reconnexion USB, pauses de sauvegarde, lisibilité de l'écran et LEDs, ainsi que l'alimentation avec l'iPad. Comparer aux seuils convenus à partir de l'usage musical, pas à une promesse de latence déduite des tests Node. Répéter avec le projet Loopy de référence.

**Acceptation :** journal d'essai par appareil/versions, aucune note bloquée dans les cas de déconnexion et changement de profil, taux et limites documentés. Le retrait du GM, de l'arpégiateur ou du séquenceur devient alors une décision de produit indépendante, avec budget mémoire mesuré.

## Dépendances et premier livrable recommandé

Ordre : référence → extraction → MVP en mémoire → encodeurs → feedback → profils → SysEx → éditeur → macros → validation finale. L'enquête Loopy/iPad démarre dès le début ; une première validation matérielle ciblée peut être proposée après le MVP, avec autorisation séparée, pour éviter de reporter tous les risques à la fin. Le codec peut être conçu en parallèle conceptuellement avec le mapping, sans imposer l'éditeur avant que le modèle soit stable.

Le prochain incrément recommandé est **le jalon 2**, précédé du contrat de test du jalon 1 : isoler le cœur de contrôle avec une référence CTL inchangée. Aucun nouveau firmware personnalisable, protocole, éditeur ou flashage n'est implicitement autorisé par cette première analyse.
