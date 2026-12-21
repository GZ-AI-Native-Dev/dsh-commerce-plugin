![Français](banner.fr.jpg)

Un plugin DeepSeek Harness qui transforme un lien produit ou quelques images de produits en une courte vidéo de vente. La sortie est 720P, avec 56 langues et sous-titres en option.

## Cinq modes

|  Mode  |  Ce que ça fait  |  Longueur  |
| --- | --- | --- |
|  Tête parlante  |  Un présentateur tient le produit et explique ses arguments de vente, avec une synchronisation labiale native  |  15 à 30 s  |
|  Mode  |  Cadrages de mode street style et gros plans de matières, pas de narration  |  6 à 30 s  |
|  Remake  |  Reprise de la scène, de l'éclairage et du travail de la caméra d'une vidéo de référence avec un nouveau produit et un nouveau présentateur  |  6 à 120 s  |
|  Spectacle de transition  |  Organise 2 à 9 clips existants en une seule vidéo avec des transitions ; aucun modèle de génération n'est appelé  |  2 à 10 s par clip  |
|  Promotion web  |  Analyse les fonctionnalités et le style visuel d'une page web publique, classe la source et rédige un brief, collecte la capture d'écran et les éléments de marque, choisit 1 concept créatif sur 3, écrit un storyboard minuté, puis génère une vidéo promotionnelle  |  6 à 30 s  |

Des exemples terminés de chaque mode se trouvent dans la vitrine au bas de cette page. Placez le pointeur sur un clip pour le lire.

## Installer

1. Ouvrez la page Plugins dans Harness et cliquez sur Ajouter un plugin.
2. Saisissez l'adresse du colis et confirmez : `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Le package contient uniquement le code du plugin et son manifeste ; FFmpeg et les composants de l'image sont téléchargés pour le système actuel lors de la première utilisation (environ 47 à 66 Mo, somme de contrôle vérifiée et mis en cache par la suite). Aucune étape manuelle n’est nécessaire.

## Installer à partir de la ligne de commande

Installez la version la plus récente à partir de la source du plugin par nom de package :

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Mise à jour

- **Dans Harness** : ouvrez la page de détail de ce plugin sur la page Plugins et cliquez sur Mettre à jour dans la section Version en bas.
- **Depuis la ligne de commande** : exécutez à nouveau la commande install pour passer à la version la plus récente :

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

La mise à jour télécharge et vérifie d'abord le nouveau package, et le plugin continue de fonctionner pendant ce temps. N'ajoutez pas à nouveau la même adresse de package pour mettre à jour : certaines versions Harness signalent alors qu'elles ne peuvent pas déterminer quel package le changement de dépendance a installé. Si vous voyez ce message, supprimez ce plugin et ajoutez-le à nouveau, ou utilisez le bouton Mettre à jour ci-dessus.

## Utiliser

1. Dans le panneau Commerce Ads sur la gauche, choisissez le mode, la langue, le sexe du présentateur, la durée et les sous-titres.
2. Donnez un lien de produit dans la conversation ou téléchargez des images de produits et une image de référence du présentateur.
3. Avant chaque étape payante (génération d'image ou de vidéo), le plugin répertorie le modèle, le but et le coût, et ne s'exécute qu'après votre confirmation.

La progression est affichée dans le panneau Production sur la droite. La vidéo terminée et son rapport qualité sont livrés dans la conversation. La musique de fond et les sous-titres sont désactivés par défaut.

## Configuration

Remplissez les modèles et les points de terminaison dans le panneau Commerce Ads ou écrivez-les dans le fichier local `.env` (`CLIPFORGE_ENV_FILE` sélectionne son chemin). Les noms de modèles, les points de terminaison et les paramètres sont tous personnalisables et ne sont pas liés à un seul fournisseur. Les clés restent sur cette machine et ne sont jamais livrées avec le plugin. L'interface prend en charge 17 langues courantes (chinois simplifié, chinois traditionnel, anglais, japonais, coréen, espagnol, français, allemand, portugais, russe, italien, arabe, hindi, thaï, vietnamien, indonésien et turc), suit les paramètres régionaux Harness par défaut et peut être commutée manuellement sous Langue de l'interface dans le panneau. La page de détails du plugin suit également la langue d'interface sélectionnée.

|  But  |  Champs du panneau / préfixe d'environnement  |
| --- | --- |
|  Scripts, révision, analyse  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Traduction d'images  |  `CLIPFORGE_TRANSLATION_*`  |
|  Affinement de l'image de référence  |  `CLIPFORGE_IMAGE_*`  |
|  Vidéo  |  `CLIPFORGE_VIDEO_*`  |

Exigences : Node 22 ou plus récent ; Windows x64, macOS (silicium Intel/Apple), Linux x64/arm64.
