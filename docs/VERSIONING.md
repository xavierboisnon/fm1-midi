# Versions de XKontrol

## Politique

La version de référence est `XKONTROL_VERSION` dans [app/version.h](../app/version.h), initialement **0.1.0**. Format : MAJOR.MINOR.PATCH, sans zéros initiaux. Aucun compteur n’augmente pendant une compilation.

Pendant la recherche du fonctionnement souhaité, rester en **0.x** :

- Correctif compatible : 0.1.0 → 0.1.1.
- Fonctionnalité ou changement incompatible : 0.1.1 → 0.2.0.
- Passage à 1.0.0 : décision explicite lorsque les comportements, mappings et interfaces constituent une base à préserver.

Après 1.0.0 : correctif compatible → PATCH ; fonctionnalité compatible → MINOR ; rupture de compatibilité → MAJOR. Un changement purement interne n’est pas à lui seul une rupture. Une migration qui conserve effectivement les anciennes configurations peut préserver la compatibilité. Les formats natifs et le schéma de configuration continuent d’avoir leurs propres numéros techniques.

Référence : [SemVer](https://semver.org/), notamment le statut de développement initial des versions 0.y.z. La limite 0–99 par composante vient du format d’identité du builder FM-1 actuel, pas de SemVer.

## Builds de développement

`./build.sh --version` affiche l’identifiant qui serait compilé, sans lancer de build ni demander Pillow. `python3 tools/version.py --json` fournit les détails.

- Avant le tag de la version courante : `v0.1.0-dev-gabc1234`.
- Après ce tag : `v0.1.0-7-gabc1234`, sept commits après le tag, via `git describe`.
- Avec changements suivis, fichiers non suivis ou sous-modules modifiés : suffixe `-dirty`.

Seul le tag correspondant exactement à la version déclarée est pris en compte ; les tags historiques CTL-1 sont ignorés. Si le tag n’est pas disponible dans un clone peu profond, utiliser le format de développement avec commit. Le format Git de développement identifie les sources ; il ne remplace pas la version SemVer publiée.

Le suffixe dirty signale des changements non commités, sans identifier à lui seul leur contenu. Le build ID du firmware et le SHA-256 du binaire distinguent les builds de ces sources. L’identifiant transmis par companion est limité à 31 caractères : dépassement refusé, sans troncature silencieuse.

## Compilation et métadonnées

`build.sh` appelle `tools/build_xkontrol.py`, qui prépare `app/build_version.h` et fournit la version au builder fm1-base. Le sous-module n’est pas modifié. Le header généré est ignoré par Git, mais entre dans le calcul du build ID. Les harnesses C isolés utilisent le repli `0.1.0-dev`, sans identifiant Git ; les cibles host/web/firmware/RFM1 utilisent la version complète calculée.

L’écran affiche uniquement XKontrol et `v` suivi de la version. Le protocole companion utilise la même version, sans le préfixe visuel `v`. Après un build réussi, un fichier `<artefact>.version.json` enregistre : version, commit, dirty/release, build ID, cible matérielle, Bluetooth, révisions fm1-base/BSP et SHA-256 de l’artefact.

Exemples :

- Host : `app/build/host/ctl_host.version.json`.
- Émulateur : `app/build/emu/app.wasm.version.json`.
- Firmware de travail : `app/build/ctl.fwsc` et `ctl.fwsc.version.json` (ou `ctl-usb` sans BLE).
- Release : `app/build/ctl-0.1.0.fwsc` et `ctl-0.1.0.fwsc.version.json`.

Les identités de paquets restent compatibles avec les outils existants : développement FM-1_600, release préfixe FM-1_6 + composantes sur deux chiffres. Le nom de fichier historique `ctl` est conservé. Une compilation échouée ne produit pas de nouveau manifeste de succès ; vérifier l’artefact et son SHA-256, pas seulement la présence d’un ancien fichier JSON.

## Releases explicites

`./build.sh --release 0.1.0` est accepté uniquement si :

1. La version correspond à celle de `app/version.h`.
2. Le dépôt est propre, sous-modules et fichiers non suivis compris (artefacts ignorés exclus).
3. Le tag `v0.1.0` pointe exactement sur HEAD.

Le build ne crée aucun commit ou tag, ne pousse rien et ne publie rien. Les tests doivent réussir avant de créer une release ; le workflow de release bloque la publication si ses tests échouent. Pour une release explicitement demandée : mettre à jour la version si nécessaire, tester, commiter, créer de préférence un tag annoté puis le pousser. Voir [BUILDING.md](../BUILDING.md#publishing-a-release).

Une release publiée et son tag restent immuables : une correction reçoit un nouveau numéro. Ne pas déplacer un tag publié. La politique actuelle produit des releases stables à trois composantes ; les suffixes de travail Git ne sont pas passés à `--release`.

Le versionnage ne vaut jamais autorisation d’installer un firmware sur le FM-1. Les règles matérielles d’AGENTS.md restent applicables.
