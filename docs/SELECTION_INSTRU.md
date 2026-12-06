# Sélection d’instrument

## Besoin retenu [U]

Maintenir la touche la plus à gauche avec le petit doigt de la main gauche, puis choisir un instrument avec une autre touche de la même main. La sélection seule est concernée ; l’affectation des contrôles aux instruments est reportée.

Après essai de la première version, l’utilisateur souhaite toutes les touches disponibles, des valeurs CC incrémentées par défaut, uniquement les noms à saisir dans l’éditeur et un affichage complet sans défilement. Les noms peuvent tenir sur trois à cinq lettres.

Loopy accepte un même numéro de CC et une valeur différente par instrument. La sélection y est déjà exclusive : choisir un instrument chasse le précédent. L’export minimal Loopy précédemment inspecté ne borne pas les possibilités de la configuration utilisateur.

Preuves : **[U]** besoin ou observation utilisateur ; **[C]** fonctionnement vérifié dans le code ; **[T]** test observé. Utilisation : [EDITOR.md](EDITOR.md#sélection-dinstrument) ; état et validations : [PROJECT_STATE.md](PROJECT_STATE.md).

## Geste et messages [C]

1. Enfoncer T1, la touche la plus à gauche : ouvrir immédiatement l’aide **Instruments**.
2. Appuyer sur une autre touche : envoyer une seule fois le CC commun avec la valeur correspondant à cette touche.
3. Relâcher T1 : restaurer l’écran et les affectations précédents.

T1 sert uniquement de maintien lorsque cette fonction est activée. Les **26 autres touches**, T2 à T27, sont toujours disponibles. Leur correspondance est fixe, indépendante de l’octave, de la transposition et de la gamme : il n’y a plus de table de touches à affecter ni d’entrée à ajouter ou supprimer.

| Touche physique | Valeur CC par défaut | Nom |
| --- | --- | --- |
| T1 | Aucun message | Maintien |
| T2 | 1 | À saisir |
| T3 | 2 | À saisir |
| … | … | … |
| T27 | 26 | À saisir |

Le canal et le numéro de CC sont communs et configurables. Les valeurs sont déjà attribuées ; elles sont présentées en lecture seule dans l’éditeur. Un nom vide reste sélectionnable. Aucun CC ni note n’est envoyé au relâchement. Choisir à nouveau la même touche renvoie sa valeur ; plusieurs choix pendant un maintien sont permis.

Les noms sont limités à **cinq caractères ASCII**. Les nouvelles configurations reçoivent les valeurs 1–26. Les anciennes configurations à huit entrées sont migrées par position physique : leurs valeurs existantes sont conservées et leurs noms longs abrégés aux cinq premiers caractères. Les autres touches reçoivent leurs valeurs par défaut. Importer une configuration antérieure à la fonction la laisse désactivée.

## Affichage complet [C]

Le LCD affiche **deux rangées d’une octave**, de F à E, sans clavier miniature séparé :

- Un bandeau contrasté en haut affiche clairement le dernier instrument sélectionné, en grands caractères. Avant le premier choix, il indique « CHOISIR » ; une touche sans nom est identifiée par son numéro physique.
- Chaque rangée représente sept touches blanches et cinq noires. Les noms sont écrits verticalement, lettre par lettre, en gras et agrandis directement dans les touches.
- T1 porte le repère M. Une touche sélectionnée est mise en évidence.

La vue couvre **T1–T24**, soit le maintien et 23 choix d’instrument. Les trois dernières touches **T25–T27 ne sont pas dessinées**, conformément au compromis demandé pour agrandir les noms. Elles restent éditables et utilisables : leur sélection affiche leur nom dans le bandeau.

Les noms restent limités à cinq caractères. Les valeurs et mappings des 26 choix sont conservés. Le choix affiché est le dernier choix local ou reçu depuis Loopy. Un choix local reste optimiste jusqu’à réception éventuelle du retour de Loopy.

Le dessin utilise deux bandes de 120 pixels dans le canvas existant. Les cinq lettres restent visibles dans les touches des deux octaves, y compris à la jonction des bandes. L’écran précédent est restauré à la fermeture.

## Éditeur [C]

L’onglet **Instruments** propose :

- L’activation de la fonction et le canal/CC commun.
- Les 26 champs de nom, directement identifiés par T2–T27, avec leur valeur CC en lecture seule.
- Un aperçu des deux octaves utilisant les mêmes noms que le firmware. Les 26 champs restent disponibles, y compris T25–T27 non dessinées. Cliquer une touche ou son nom vertical place le curseur dans le champ correspondant ; aucun déplacement d’affectation n’est effectué.

Toutes les touches sont proposées d’office. Effacer un nom efface uniquement le libellé, sans supprimer la touche. Les noms, valeurs, sauvegardes, profils et exports/imports partagent une seule configuration.

Pour tester dans l’émulateur : activer la fonction, envoyer la configuration, puis **Maj + clic sur T1** pour verrouiller son maintien. Cliquer normalement une touche de choix ; refaire Maj + clic sur T1 pour la libérer. Le clic droit permet aussi de verrouiller/déverrouiller T1.

## Retour MIDI depuis Loopy [C]

Quand la sélection est activée, le FM-1 écoute **le même canal et le même CC** que ceux configurés pour l’envoi. Une valeur reçue correspondant à un instrument met à jour la sélection en mémoire :

- Pendant le maintien de T1, le bandeau et la touche sélectionnée sont immédiatement actualisés.
- Hors maintien, le nom apparaît brièvement dans l’en-tête normal ; la sélection est conservée pour la prochaine ouverture de l’aide, sans ouvrir celle-ci automatiquement.
- T25–T27 suivent le même mécanisme, même si elles ne sont pas dessinées.

La réception n’envoie aucune nouvelle commande, ne change pas les contrôles ni les modes et ne déclenche pas de sauvegarde. Le CC de sélection reçu est consommé avant MIDI thru et synthé, y compris si sa valeur ne correspond à aucun instrument, afin d’éviter les boucles USB/BLE. Les autres messages gardent leur fonctionnement habituel ; désactiver la sélection restaure le traitement normal de ce CC.

Une valeur inconnue est ignorée pour l’affichage. Une valeur répétée ne provoque pas de nouvelle annonce. Pour les anciennes configurations avec valeurs dupliquées, conserver l’instrument courant s’il correspond ; sinon prendre la première touche correspondante dans l’ordre physique. Utiliser des valeurs distinctes pour identifier chaque instrument sans ambiguïté. Le canal Général suit le canal général actuel du FM-1.

Dans Loopy, ajouter une action **Send MIDI Message** vers le port du FM-1 à chaque action de choix d’instrument : canal/CC commun, valeur exacte de l’instrument. La sélection exclusive reste gérée par Loopy. Pour initialiser l’état après chargement du projet ou reconnexion, Loopy doit renvoyer le choix courant ; le FM-1 ne demande pas cet état automatiquement. Procédure : [EDITOR.md](EDITOR.md#retour-de-sélection-depuis-loopy).

## Propriété des appuis et priorité [C]

La sélection a priorité sur les actions et sélecteurs de touches. Aucun mode Instrument permanent n’est nécessaire ; les knobs et autres contrôles gardent leurs affectations existantes.

Une touche déjà tenue avant l’ouverture ne devient pas rétroactivement une sélection. Son relâchement reste associé à sa note ou action d’origine. Une touche ayant choisi un instrument ne devient pas une note si T1 est relâchée avant elle ; les événements tactiles retardés restent absorbés. Panic ferme l’aide sans perdre la propriété des touches encore enfoncées.

La fonction concerne le clavier FM-1. Le chemin de touches SMK-37 ne l’active pas.

## Validation

Les tests host/WASM vérifient les 26 valeurs, les touches sans nom, les choix simultanés et successifs, les relâchements dans les deux ordres, les notes préexistantes, les sélecteurs de mode, la désactivation, les codecs, les profils et les migrations. Le parcours Chrome vérifie la saisie directe, l’aperçu complet, l’envoi/relecture et le maintien à la souris.

Restent à valider sur le FM-1 la lisibilité à taille réelle, l’ergonomie à une main, le sustain et la sélection dans le projet Loopy de l’utilisateur.
