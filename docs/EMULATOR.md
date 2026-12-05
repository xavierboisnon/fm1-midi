# Essayer les commandes personnalisables

Le panneau décrit ci-dessous configure les encodeurs du **simulateur**, sans installer de firmware sur le FM-1. Pour les boutons, macros, profils et SysEx, utilisez désormais l'[éditeur complet](EDITOR.md). Ce panneau simple conserve son format de fichiers d'encodeurs version 1.

## Ouvrir le panneau

Depuis la racine du dépôt, après un build web :

```sh
.venv/bin/python -m http.server 8000 --directory app/build/emu
```

Ouvrez [l'émulateur local](http://localhost:8000/#assign-title), cliquez sur **Switch on**, puis descendez à **Configuration des encodeurs**. Après une mise à jour du build, rechargez avec **⌘⇧R** sur Mac.

## Configurer un encodeur

1. Choisissez la banque A, B, C ou D. Elle s'affiche aussi sur le FM-1 simulé.
2. Saisissez un **nom** de huit caractères maximum, sans accents, par exemple `Volume`. Un nom vide affiche le CC.
3. Choisissez le **CC** (0–119), le **canal MIDI** (1–16 ou Général) et le **mode**.
4. Cliquez sur **Appliquer** pour cette ligne.
5. Tournez KNOB 1–4 dans le simulateur. Utilisez HOME pour revenir à la page Play si nécessaire.

Le canal **Général** suit l'encodeur ALGORITHM. Un canal numéroté reste indépendant. SELECT et un appui sur FX changent de banque ; maintenir FX permet toujours de changer les numéros de CC.

Les réglages appliqués sont conservés dans le stockage local du navigateur, pour la même adresse et le même port. Les modifications non appliquées restent des brouillons. Effacer les données du site ou utiliser Factory reset supprime les réglages du simulateur.

## Conserver plusieurs configurations dans des fichiers

Dans **Configurations en fichiers** :

1. Appliquez d'abord les modifications des encodeurs.
2. Donnez un nom à la configuration, par exemple `Loopy voix`.
3. Cliquez sur **Exporter en fichier**. Conservez le fichier `Loopy-voix.fm1-midi.json` téléchargé par votre navigateur.
4. Pour retrouver cette configuration, choisissez ce fichier dans **Ouvrir une configuration**.
5. Vérifiez le nom et la banque indiqués, puis cliquez sur **Charger la configuration**.

Vous pouvez ainsi conserver un fichier par usage. Ouvrir un fichier n'applique rien avant le clic sur **Charger**. Le chargement remplace les 16 assignations, la banque active et les brouillons, puis les enregistre dans le simulateur. Un fichier invalide ou un échec de sauvegarde laisse l'ancienne configuration active.

Le fichier conserve les noms, CC, canaux et modes des quatre banques, avec un nom de configuration et une version de format. Il ne contient pas les valeurs MIDI courantes, le canal général, les réglages du synthétiseur, la calibration, les pairings ou une sauvegarde du firmware. Ces réglages restent inchangés au chargement ; une assignation « Général » continue de suivre le canal général du simulateur de destination. Le nom de configuration est une métadonnée du fichier, pas un nouveau réglage enregistré dans le firmware.

Les fichiers sont des documents JSON de 16 Kio maximum, au format `fm1-midi-encoders`, version 1. Les 16 assignations doivent être présentes une seule fois ; un champ inconnu, une version non prise en charge ou une valeur hors limites provoque un refus. Ce format simple concerne uniquement les encodeurs. L'éditeur complet importe ces fichiers et propose maintenant des profils embarqués dans le firmware simulé ; leur utilisation sur le FM-1 physique reste soumise à une validation et un flash explicitement autorisé.

## Choisir le mode

| Mode | Ce qui est envoyé pour un cran à droite / à gauche | Affichage |
| --- | --- | --- |
| Absolu (0–127) | Nouvelle valeur, par exemple 65 / 64 | Valeur courante |
| Relatif : 64 ± delta | 65 / 63 | Rel, puis +1 / -1 |
| Relatif : complément à 2 | 1 / 127 | Rel, puis +1 / -1 |

En relatif, on demande « augmenter/diminuer », sans imposer une position. Le mouvement continue d'être transmis même si la dernière valeur reçue était 0 ou 127. Plusieurs crans reçus ensemble sont regroupés dans un message, avec un maximum de 63 dans chaque sens. L'accélération locale CTL est utilisée uniquement en mode absolu.

Le logiciel contrôlé doit interpréter le même format relatif. **La compatibilité de ces réglages avec votre configuration Loopy Pro reste à vérifier sur l'iPad.** Le synthétiseur interne du simulateur ne reçoit pas les CC relatifs.

## Voir les mouvements et messages

En relatif, l'écran indique le **dernier mouvement** : `+1`, `-1`, ou par exemple `-3` si plusieurs crans sont traités ensemble. Ce nombre n'est pas la valeur du volume distant. L'arc reste au centre ; avant le premier mouvement, après redémarrage ou après modification de l'assignation, le texte est `Rel`.

Sous les réglages, **Dernier CC produit par un encodeur** indique le numéro du message, la banque, l'encodeur, le mouvement (ou la valeur absolue), le canal, le CC et les trois octets MIDI. Exemple : `mouvement -1 → canal 2, CC 20, donnée 63 (B1 14 3F)`. Le numéro augmente aussi quand plusieurs mouvements identiques produisent le même message. Aucun port MIDI connecté n'est nécessaire pour l'observer.

Le moniteur conserve seulement le dernier message et rafraîchit au maximum 30 fois par seconde ; ce n'est pas un journal exhaustif. Les indications de mouvement sont temporaires et ne sont pas sauvegardées dans le profil.

## Ce qui reste à développer

Ce panneau utilise le moteur du firmware compilé en WASM. Ce n'est pas encore l'éditeur React/TypeScript ni une connexion de configuration USB/SysEx au FM-1 physique. Les assignations de boutons/touches, profils multiples embarqués, macros et interpolation restent à venir.
