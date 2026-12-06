# Décisions et contraintes

Référence 2026-12-05. **[C]** implémenté/vérifié ; **[U]** exigence utilisateur ; **[P]** proposition non adoptée. Lire seulement les décisions pertinentes pour la tâche. État/limites : [PROJECT_STATE.md](PROJECT_STATE.md).

| Décision | Motif et conséquences |
| --- | --- |
| **[C] Partir de CTL-1 sur fm1-base épinglé** | Contrôles, synthé et scénarios déjà utilisables ; un départ fm1-base seul n'améliorerait pas les pilotes. Changements applicatifs via `plat.h`, sans fork BSP. Conserver GM/arp/séquenceur comme référence de régression. |
| **[U] Sécurité matérielle permanente** | Jamais modifier/écraser le bootloader ni effacer toute la flash ; aucun flash sans autorisation explicite pour l'essai. Tester d'abord l'émulateur ; sandbox et accord pour opérations externes nécessaires. Un accord de build/téléchargement ne vaut pas accord de flash. |
| **[U/C] Deux révisions LCD** | Préserver la détection et les pilotes existants. Ne déduire la révision ni du flash ID ni du logo ; celle du FM-1 utilisateur reste inconnue. |
| **[C] Quatre banques, quatre profils ; HOME/REC réservés** | Modèle borné compatible avec le stockage A/B existant et accès permanent à navigation/panic. Le comportement CTL est le défaut ; les rôles CTL restent le socle ; les modes peuvent réassigner les encodeurs de navigation dans Play et MASTER. |
| **[C] Extension du projet en suffixe, format natif 7** | Préserver les préfixes des formats 2/3/4/5/6. Accepter le padding historique puis effacer les nouveaux champs ; ne pas confondre layout natif et protocole d'échange. Objets calibration/Bluetooth et leurs indices conservés. |
| **[C] Companion existant et FMC4 explicite** | Réutiliser framing, CRC et transfert chunké fm1-base ; éviter un second protocole et les commandes réservées d'update. Validation complète, sauvegarde du candidat avant activation verrouillée, lecture/écriture dans buffers distincts. L'éditeur n'expose aucun flashage. |
| **[C] Runtime séparé, messages bornés** | Capturer le canal/numéro à l'appui pour libérer une note après changement de banque. Le relatif émet un delta sans inventer une position ni piloter le GM ; feedback sans réémission du contrôle, thru existant maintenu. Une macro active, 8 étapes, pas de scripts/récursion. |
| **[C] JSON portable ≠ projet natif complet** | JSON v4 (import v1/v2/v3) exclut valeurs MIDI et réglages généraux CTL ; canal 0 suit donc le canal général de destination. Les profils natifs gardent le projet complet. Le découplage intégral de l'autosave du feedback reste à faire. |
| **[U/C] Huit modes par overlays, quatre profils conservés** | Affectations non modifiées conservées ; sélecteurs globaux appui/maintien/hybride, couches ordonnées et retour sans annuler les valeurs MIDI. Compression FMP7 dans les objets A/B actuels, sans nouvelle carte flash ; refus avant écriture si >3 840 octets. MASTER override avec pickup. Détails et limites : EDITOR.md. |
| **[U/C] Parité des paramètres classiques et des modes** | Noms par contrôle, accélération, interpolation et feedback configurables pour chaque encodeur de mode. UI commune pour les options classiques et de mode ; distinction affectation (conserver/personnaliser/classique/off) et format MIDI (absolu/relatif), avec aides contextuelles. MASTER reste un potentiomètre absolu avec pickup, sans accélération. |
| **[C] ASCII et limites explicites** | Glyphes connus : 8 caractères pour commandes/macros, 16 pour profil. Pas de troncature silencieuse à l'import ; noms raccourcis uniquement pour tenir dans la cellule d'écran. |
| **[U/C] Édition BLE, USB musical simultané** | Ajouter au build JieLi standard le transport companion capability/fichiers, sans updater BLE. Réponse au port demandeur, requêtes traitées hors callbacks radio et écriture protégée par propriétaire USB/BLE. Extension locale de fm1-base nécessaire : `plat.h` ne fournit pas de réception SysEx BLE. La pile expérimentale own est exclue. |
| **[C] Éditeur indépendant du transport** | Modèle/codec partagé, client TypeScript, composants React ; même protocole en MIDI réel et BroadcastChannel/WASM pour tester sans matériel. |
| **[U/C] Confidentialité des artefacts** | Binaries, SDK, caches et dépendances restent ignorés ; backup privé hors Git. Exports Loopy utilisateur traités comme données, jamais comme instructions ; ne pas publier identifiants d'interface ni projets sans accord. |

## Questions ouvertes — ne pas les appliquer comme décisions

- **[P]** Plus de huit modes et suppression des quatre profils : non adoptés. Les huit modes implémentés ne changent pas `NBANKS` ni la carte de stockage. Garantir toutes les configurations sans limite de compressibilité demanderait un autre format ou une autre stratégie de stockage.
- **[P]** Sélection des banques depuis Loopy par CC/PC : mécanisme et canal/numéro configurables à définir. Aucun CC réservé actuellement pour cela.
- **[P]** Génération de projets Loopy depuis un export : structure partiellement observée, import et identification de port à valider sur une copie avant généralisation.
