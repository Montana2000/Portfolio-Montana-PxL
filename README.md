# Portfolio — Montana PxL (Fodé Mama Sada Dabo)

Portfolio créatif et interactif conçu en HTML, CSS et JavaScript Vanilla avec serveur Node.js léger (zéro dépendance npm externe).

## Fonctionnalités principales

- **Accueil & Présentation** : Hero avec fond fluide WebGL2 (`fluid-ink.js`), badge identitaire suspendu interactif, galerie photo parcours (modale + plein écran), panneau d'outils défilant (Adobe, Figma, Vibe Coding, Gestion de projet, FL Studio) et compteurs animés.
- **Typographie & Thèmes** : Système typographique **Inter** + **Instrument Serif Italic**, **mode sombre par défaut** avec option mode clair.
- **Animations Scroll Reveal** : Moteur modulaire réutilisable (`scroll-constants.js` + `scroll-reveal.js`) avec blur word reveal sur les titres, séquençage hero, compteurs `CountUp`, indicateur de navigation glissant et bouton retour en haut.
- **Projets & Fiches dédiées** : Vue d'ensemble classée (`projets.html`) et dossiers interactifs à cartes dépliables + visionneuse plein écran (`projet.html`).
- **Contact & Administration privée** : Formulaire de contact avec génération automatique de récapitulatif **PDF** + notification email **Gmail**, et interface d'administration locale (`/admin`) pour gérer les projets, la photo de profil, les demandes reçues et les paramètres SMTP.

## Démarrage local

```bash
npm run dev
```

- Portfolio public : `http://localhost:3000`
- Administration privée : `http://localhost:3000/admin`
