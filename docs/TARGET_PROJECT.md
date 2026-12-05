# target

## touches ou boutons declenchant modes knobs [et autres encoders]

Pour chaque touches ou bouton, pouvoir définir le mode suivant:

- press : enclenche un mode des autres controls (knobs, potars , boutons, touches)
- maintien: enclenche le mode mais revient au mode d'avant en relachant

Pour chacun des autres controls pouvoir définir dans chaque mode si le control est modifié par le mode ou non. OU si mieux, on défini les controls qui sont modifiés mar le mode.

je veux ainsi jusqu'à 8 modes possibles (plus si c'est possible)

### Example

au lancement 1 mode par defaut (mode 1):
knob1: CC 20
knob2: CC 21
knob3: CC 22
knob4: CC 23
Fx: CC xx
Sel: CC xx
MAster: CC 7

ce mode 1 correspond à la touche clavier Do derniere à droite qui est allumée.

je press la touche Ré à coté, le mode 2 remplace le mode 1, la touche Do s'éteint et la Ré s'allume

knob1: CC 32
knob2: CC 33
knob3: CC 34
knob4: CC 35
Fx: CC xx
Sel: CC xx
Master: pas touché -> donc on reste sur le dernier mode pour ce potar donc CC7

si au lieu de press la touche Ré, je la maintient appuyée, on passe au mode 2 tant que c'est maintenu puis au relachement on revient au mode précedent (donc mode1)
