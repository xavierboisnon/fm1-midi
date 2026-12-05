# FM-1 : quelles commandes peut-on exploiter dans un firmware ?

Référence : code du dépôt au 5 décembre 2026, cible **M-VAVE FM-1**. **[C]** indique une capacité vérifiée dans le code ; **[P]** une utilisation possible à développer, sans validation matérielle supplémentaire pour ce document.

Le firmware peut exploiter **les 14 boutons, les 27 touches, les 7 encodeurs et le potentiomètre MASTER**. Les restrictions actuelles de l’éditeur ne sont pas toutes des restrictions matérielles : un firmware modifié peut notamment réaffecter SELECT, ALGORITHM, PRESETS, HOME et REC.

## Inventaire matériel accessible [C]

| Commandes | Ce que le logiciel reçoit | Ce qu’on peut en faire en programmant le firmware [P] |
|---|---|---|
| 14 boutons : FX, SEL, ENV, LFO, EDIT, GLO, HOME, SAVE, ARP, SEQ, PLAY, REC, OCT−, OCT+ | État appuyé/relâché, donc détection des deux transitions | Action à l’appui ou au relâchement, maintien, double appui, appui long, raccourcis à plusieurs boutons, changement de mode |
| 27 touches du clavier | État indépendant de chaque touche ; plusieurs touches peuvent être maintenues | Notes, pads de lancement, transport, sélection de pistes, banques, profils, commandes ou raccourcis |
| KNOB 1–4 | Déplacement signé en crans, positif dans le sens horaire | Toute valeur ou action dépendant du sens et du nombre de crans |
| SELECT, ALGORITHM, PRESETS | Même type d’entrée que KNOB 1–4 : ce sont aussi des encodeurs | Trois commandes rotatives supplémentaires librement affectables dans un firmware modifié |
| MASTER | Position analogique exposée de 0 à 4096 | Volume, CC, paramètre interne, zones déclenchant des actions, inversion ou courbe de réponse |

Les API de la plateforme sont `plat_buttons()`, `plat_keys()`, `plat_enc(role)` et `plat_master()` dans [plat.h](../base/include/plat.h). Le matériel est scanné par [fm1_input.h](../base/bsp/boards/fm1/fm1_input.h), puis les commandes sont associées aux libellés par [panel.c](../base/device/panel.c).

### Encodeurs : possibilités et limites

**[C]** Les sept encodeurs donnent un mouvement, pas une position absolue. Le firmware maintient lui-même la valeur associée. Il peut donc changer cette valeur au changement de banque ou après un retour MIDI, sans déplacer physiquement le bouton rotatif.

**[P]** On peut leur affecter des CC absolus ou relatifs, des pas de programme, des sélections de banque/piste, du tempo, des valeurs 14 bits, du pitch bend, du NRPN/RPN ou des séquences de messages. Ces derniers formats exigent du code supplémentaire : leur possibilité technique ne signifie pas qu’ils sont proposés par l’éditeur actuel. L’application destinataire doit comprendre le format choisi.

**[C]** L’interface matérielle ne fournit aucun événement « clic sur l’encodeur » ni détection du toucher sur les encodeurs. Il ne faut donc pas prévoir de fonction par pression sur leur axe à partir des entrées disponibles.

### MASTER : un vrai potentiomètre

**[C]** MASTER a une position physique, contrairement aux encodeurs. La plage 0–4096 de l’API ne garantit pas autant de positions stables et distinctes : filtrage et bruit analogique doivent être pris en compte.

**[P]** Un mode de rattrapage (« pickup ») peut attendre que le potentiomètre rejoigne la valeur du logiciel avant d’envoyer des changements. Il faudrait l’implémenter ; il est absent du firmware actuel. Le logiciel ne peut pas déplacer le potentiomètre.

### Touches : pression et vélocité

**[C]** Le code exploite la résistance des contacts carbone pour estimer la vélocité et la pression. Ce ne sont pas des capteurs de vélocité dédiés. Les 20 premières touches, de F3 à C5, permettent aussi l’aftertouch ; les 7 touches supérieures ont une réponse de vélocité plus limitée et pas d’aftertouch dans cette implémentation.

**[P]** La pression pourrait moduler un effet ou un paramètre dans une autre application du firmware. La qualité et la régularité des mesures restent liées aux contacts, au point d’appui et au balayage ; ce n’est pas une garantie de précision comparable à un clavier expressif dédié.

## Ce que notre firmware permet déjà de configurer [C]

| Commandes | Configuration actuellement disponible |
|---|---|
| KNOB 1–4 | 4 banques A–D : 16 affectations CC ; numéro 0–119, canal général ou 1–16, nom ASCII de 8 caractères ; absolu, relatif offset 64 ou complément à deux ; accélération, interpolation absolue 0–2000 ms et feedback |
| 27 touches et 12 boutons autres que HOME/REC | Affectations par banque : comportement CTL original, CC ou Note momentané/toggle, Program Change, macro, sélection de banque, rappel de profil ou désactivation |
| HOME et REC | Réservés par le code actuel : retour à Play et arrêt de sécurité des notes |
| Encodeur SELECT | Banques sur Play, pistes sur Sequencer, sous-pages sur Setup ; pas d’affectation MIDI libre dans l’éditeur |
| Encodeur ALGORITHM | Canal MIDI général 1–16 |
| Encodeur PRESETS | Program Change |
| MASTER | Volume du synthétiseur interne ou CC 1–119 sur le canal général, réglable sur la page Sound du FM-1 ; pas d’affectation par banque dans l’éditeur |

Les quatre KNOB servent aux paramètres des pages hors Play. Leur affectation MIDI de banque s’utilise sur Play.

**Attention au libellé SELECT dans l’éditeur :** la liste des *boutons* appelle « SELECT » le bouton **SEL** (`B_SEL`). Ce n’est pas l’encodeur **SELECT** (`EN_SELECT`). Le bouton est réaffectable ; l’encodeur garde actuellement son rôle de navigation.

Il existe déjà 4 profils et 4 macros de 8 étapes CC/Note/Program Change, avec un total de délais limité à 30 secondes par macro. Les 4 banques et ces limites sont des choix logiciels. **[P]** Les augmenter demande d’adapter les structures de configuration, la persistance, le protocole et l’éditeur, puis de vérifier les ressources disponibles.

## LEDs et retours visuels

**[C]** Le firmware pilote les LEDs des touches et boutons : allumage, extinction, niveaux de luminosité et effets temporels. PLAY possède une seconde LED verte. Les couleurs sont imposées par les LEDs installées ; ce n’est pas un système RGB libre.

**[C]** Notre configuration propose déjà LED automatique, éteinte, allumée ou suivant un feedback MIDI CC/Note de même canal et numéro. **[P]** Des clignotements personnalisés, indicateurs de banque, de piste armée ou de boucle en lecture peuvent être programmés. L’application distante doit envoyer les informations nécessaires si l’état vient d’elle.

## Limites à distinguer des choix du firmware

- **[C]** Le FM-1 transmet et reçoit du MIDI par USB et, avec le build radio, par Bluetooth. Son jack TRS est une entrée MIDI ; une sortie MIDI TRS ne s’obtient pas par une simple affectation logicielle.
- **[C]** Aucun fader, molette dédiée de pitch/modulation ou entrée de pédale n’est exposé par cette interface FM-1. **[P]** On peut reproduire leur fonction MIDI avec les commandes existantes, sans créer une nouvelle commande physique.
- **[C]** HOME et REC sont protégés par l’application actuelle. **[P]** Leur réaffectation est techniquement possible en modifiant le code ; il faudra préserver un moyen fiable de revenir à l’interface et d’arrêter les notes.
- **[P]** Les combinaisons de boutons et couches supplémentaires se programment à partir des états lus. Il faut définir leurs priorités pour éviter qu’un appui déclenche à la fois un raccourci et l’action simple.

Pour configurer les capacités déjà livrées, voir [EDITOR.md](EDITOR.md). Pour les comportements CTL conservés, voir [MANUAL.md](MANUAL.md). Ce document décrit les possibilités du code et du matériel pris en charge ; il ne constitue pas un nouvel essai physique.
