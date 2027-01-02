# Chez Laurette, la météo de la maison

Une page web qui affiche en direct les mesures d'une station météo Ecowitt (WS2910).

- **La maison** : la photo suit la météo du moment (soleil, ciel couvert, pluie, neige, gel, brume, nuit). On y lit la température dehors et dedans, la pluie, le vent, la pression et une phrase qui résume le temps. Un compas en laiton donne la direction d'où vient le vent.
- **Les instruments** : un mur de terrasse en photo avec quatre cadrans (jardin, maison, vent, pression), trois éprouvettes de pluie et une ardoise avec la course du soleil, la lune et quelques conseils. La lumière du décor suit aussi l'heure et le temps.
- **Les prévisions** (toucher un jour ouvre son détail, heure par heure puis par 3 ou 6 heures) : la pièce vue de l’intérieur, avec une fenêtre par jour sur huit jours, et les prochaines 24 ou 48 heures. Modèles AROME et ARPEGE de Météo-France, pour les quatre premiers jours, modèle européen ECMWF (CC BY 4.0) pour les suivants, lus sans clé par [Open-Meteo](https://open-meteo.com/) (données CC BY 4.0, usage non commercial). La commune se choisit dans les Réglages et reste sur l'appareil.
- **Les statistiques** : un carnet en bois sculpté avec une vue d'ensemble et un onglet par thème (températures, humidité, pluie, vent, pression, soleil), sur 24 heures, un jour, une semaine, un mois, une année ou des dates au choix. L'onglet « Comparer » superpose les mesures de votre choix.
- **Prévu et mesuré** (onglet « Prévu » des statistiques) : les mesures de la station comparées aux prévisions faites 1, 2 ou 3 jours plus tôt, lues dans les archives d'Open-Meteo.

Les mesures sont relues toutes les minutes sur ecowitt.net. Il n'y a ni serveur ni ordinateur à laisser allumé.

## Mettre en ligne avec GitHub Pages

1. Créez un dépôt, puis déposez-y tout le contenu de ce dossier, y compris le dossier `images` (**Add file → Upload files**).
2. Ouvrez **Settings → Pages**. Sous « Branch », choisissez `main` et `/ (root)`, puis **Save**.
3. Après une à deux minutes, l'adresse de la page s'affiche au même endroit.

## Relier la station

1. Sur ecowitt.net, ouvrez votre profil et créez une **clé d'application** et une **clé API**.
2. Sur iPad, ajoutez d'abord la page à l'écran d'accueil (**Partager → Sur l'écran d'accueil**) et ouvrez-la depuis l'icône.
3. Touchez **Réglages** et saisissez les deux clés et l'adresse MAC de la console (bouton SET de la console).

> **Ne mettez jamais vos clés dans les fichiers du dépôt.** Elles restent dans le navigateur de chaque appareil. Un visiteur sans clés ne voit que des exemples.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `config.js` | Nom, position approximative, fréquence de lecture |
| `donnees.js` | Lecture des mesures et exemples |
| `ciel.js` | Soleil, lune, nuages, étoiles, pluie et neige |
| `instruments.js` | Cadrans, pluviomètres et ardoise |
| `statistiques.js` | Vue d'ensemble, courbes, rose des vents et chiffres clés |
| `app.js` | Phrases, mise en scène, réglages |
| `style.css`, `index.html` | Mise en page |
| `images/` | Maison (été et hiver) et terrasse, chacune par soleil, temps couvert et nuit ; cadre, compas, panneau et hortensias |

Polices : Bricolage Grotesque, Patrick Hand et Merienda (licence OFL, voir les fichiers `LICENCE-…`).
