/**
 * Constantes centralisées du système Scroll Reveal.
 * Toutes les durées (ms), easings, staggers et seuils IntersectionObserver
 * sont regroupés ici pour éviter toute duplication.
 */
window.SCROLL_REVEAL_CONSTANTS = Object.freeze({
    // Courbes d'accélération
    EASINGS: Object.freeze({
        smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
        easeOutCubic: t => 1 - Math.pow(1 - t, 3)
    }),

    // Durées (en millisecondes)
    DURATIONS: Object.freeze({
        wordReveal: 700,     // Blur word reveal sur chaque mot des titres
        heroFade: 700,       // Séquençage des blocs du hero
        groupFadeUp: 800,    // Apparition des groupes de blocs / cartes
        pillReveal: 700,     // Apparition des pastilles / badges
        ctaReveal: 800,      // Apparition bannière CTA
        cardImage: 1200,     // Dézoom doux des images de projets (1.08 -> 1)
        countUp: 1800,       // Durée des compteurs numériques
        navIndicator: 300    // Glissement de la pilule active dans la navbar
    }),

    // Délais et échelonnements / staggers (en millisecondes)
    STAGGERS: Object.freeze({
        word: 70,            // 0.07s entre chaque mot d'un titre
        heroAfterTitle: 500, // 0.5s après la fin du titre du hero
        heroStep: 150,       // +0.15s entre les éléments suivants du hero
        group: 100,          // 0.1s entre les éléments d'un groupe
        pill: 120            // 0.12s entre les pastilles / badges
    }),

    // Paramètres IntersectionObserver
    OBSERVERS: Object.freeze({
        titles: Object.freeze({
            threshold: 0.35,
            rootMargin: '0px 0px -10% 0px'
        }),
        groups: Object.freeze({
            threshold: 0.2,
            rootMargin: '0px 0px -6% 0px'
        }),
        cards: Object.freeze({
            threshold: 0.14,
            rootMargin: '0px 0px -6% 0px'
        }),
        counters: Object.freeze({
            threshold: 0.3,
            rootMargin: '0px 0px -5% 0px'
        })
    }),

    // Seuils d'interface
    UI: Object.freeze({
        backToTopOffset: 400 // Apparition du bouton retour en haut après 400px
    })
});
