# Site 3D MUA-TUM

Site vitrine statique (HTML, CSS, JS) avec une scène 3D three.js et un défilement narratif. Aucune étape de construction : les fichiers se servent tels quels (GitHub Pages, Netlify, Vercel ou n'importe quel hébergeur).

- `index.html` : accueil, promesse, les deux apps, les étapes, le trajet, ce qu'on peut envoyer, pour qui, devenir livreur, questions fréquentes, lancement
- `js/scene.js` : colis en carton en 3D (texture tirée d'une vraie photo) et deux téléphones qui montrent l'app client et l'app Pro, pilotés par le défilement
- `js/story.js` : animations au défilement (Lenis), barre de navigation, livreur qui suit la route, carrousel
- `css/style.css` : mise en page ordinateur et téléphone, vagues entre les sections
- `img/` : logos MUA-TUM, photos Pexels retouchées aux couleurs MUA-TUM (voir `CREDITS.md`)

Aperçu local : `python3 -m http.server` dans ce dossier, puis http://localhost:8000

Les textes sont provisoires.
