(() => {
    const STORAGE_KEY = 'fd_site_lang';
    const langBtn = document.getElementById('lang-btn');
    if (!langBtn) return;

    const norm = s => String(s || '').replace(/\s+/g, ' ').trim();

    const HTML_MAP = {
        'Stratégie, design et développement, réunis sous une même direction.':
            'Strategy, design and development, united under <span class="accent">one direction.</span>',
        'Des idées qui prennent forme.':
            'Ideas that <span class="accent">take shape.</span>',
        'Créer avec sens.':
            'Creating with <span class="accent">meaning.</span>',
        'Imaginer, concevoir, transformer.':
            'Imagine, <span class="accent">design, transform.</span>',
        'La simplicité comme exigence.':
            'Simplicity as <span class="accent">a standard.</span>',
        'Des outils au service des idées.':
            'Tools at the service <span class="accent">of ideas.</span>',
        'La confiance de ceux qui collaborent.':
            'The trust of those who <span class="accent">collaborate.</span>',
        'Et si nous créions quelque chose de remarquable ?':
            'What if we created <span class="accent">something remarkable?</span>',
        'Donnons vie à vos idées.':
            'Let’s bring <span class="accent">your ideas to life.</span>',
        'Créer avec intention. Concevoir avec sens.':
            'Create with intention. Design <span class="accent">with meaning.</span>',
        'Moments & certifications.':
            'Moments &amp; <span class="accent">certifications.</span>',
        'Tous mes projets.':
            'All <span class="accent">my projects.</span>',
        'Un projet à façonner ?':
            'A project <span class="accent">to shape?</span>',
        'De l\'exploration à la transmission, un parcours guidé par le sens.':
            'From exploration to transmission, a journey guided <span class="accent">by meaning.</span>',
        'Chaque détour avait sa raison d\'être.':
            'Every detour had <span class="accent">its purpose.</span>',
        'Chercher sa voie entre savoirs et rigueur.':
            'Finding my path between <span class="accent">knowledge and rigor.</span>',
        'Le studio, le rythme et l’exploration créative.':
            'The studio, rhythm, and <span class="accent">creative exploration.</span>',
        'Le déclic digital et les soft skills.':
            'The digital spark and <span class="accent">soft skills.</span>',
        'Transmettre, former et inspirer.':
            'Teaching, mentoring, and <span class="accent">inspiring.</span>',
        'Parcours académique & professionnel.':
            'Academic &amp; <span class="accent">professional journey.</span>',
        'Moments choisis en images & vidéos.':
            'Selected moments in <span class="accent">photos &amp; videos.</span>'
    };

    const TEXT_MAP = {
        'Accueil': 'Home',
        'À propos': 'About',
        'Parcours': 'Journey',
        'Expertises': 'Expertise',
        'Projets': 'Projects',
        'Contact': 'Contact',
        'Démarrer un projet': 'Start a project',
        '← Retour': '← Back',
        '← Retour à l\'accueil': '← Back to home',
        '← Retour au portfolio': '← Back to portfolio',
        'Une approche structurée pour concevoir des solutions digitales performantes, alignées sur vos objectifs et pensées pour durer.':
            'A structured approach to designing high-performing digital solutions, aligned with your goals and built to last.',
        'Discutons de votre projet': 'Let’s discuss your project',
        'Découvrir mon approche': 'Discover my approach',
        '01 / PORTFOLIO': '01 / PORTFOLIO',
        'Tous': 'All',
        'Direction artistique': 'Art direction',
        'Site Web': 'Website',
        'Identité visuelle': 'Visual identity',
        'Identité visuelle et branding': 'Visual identity & branding',
        'Voir tous mes projets': 'View all my projects',
        '02 / MON UNIVERS': '02 / MY UNIVERSE',
        'Je suis convaincu qu’une idée ne prend réellement de la valeur que lorsqu’elle devient une expérience. Pour moi, le numérique est le point de rencontre entre créativité, technologie et stratégie.':
            'I believe an idea only gains real value when it becomes an experience. For me, digital is where creativity, technology, and strategy meet.',
        'Être Référent Digital, c’est créer des ponts entre plusieurs univers : identité visuelle, expérience utilisateur, développement, communication et transformation digitale.':
            'Being a Digital Strategist means building bridges across worlds: visual identity, user experience, development, communication, and digital transformation.',
        'Ma force réside dans ma polyvalence et ma capacité à transformer des idées en solutions concrètes. Le design leur donne du sens, la technologie leur donne vie et la stratégie leur donne de l’impact.':
            'My strength lies in versatility and turning ideas into concrete solutions. Design gives them meaning, technology brings them to life, and strategy gives them impact.',
        'Chaque projet est une opportunité de résoudre un problème, de raconter une histoire et de créer une expérience utile, durable et mémorable.':
            'Every project is an opportunity to solve a problem, tell a story, and craft a useful, lasting, and memorable experience.',
        'Je suis Fodé Mama Sada Dabo, Référent Digital certifié Sonatel Academy P7.':
            'I am Fodé Mama Sada Dabo, Certified Digital Strategist (Sonatel Academy P7).',
        'Pour en savoir plus :': 'Learn more:',
        'En savoir plus sur moi': 'More about me',
        'Galerie': 'Gallery',
        'Voir mon CV': 'View my CV',
        'Télécharger': 'Download',
        'Ouvrir': 'Open',
        'Fodé Mama Sada Dabo': 'Fodé Mama Sada Dabo',
        'Référent digital certifié': 'Certified Digital Strategist',
        'ILS M\'ONT FAIT CONFIANCE': 'TRUSTED BY',
        'Organisations, marques et projets accompagnés.': 'Organizations, brands & projects supported.',
        '03 / MES COMPÉTENCES': '03 / MY EXPERTISE',
        'Identité visuelle, design graphique, direction artistique et expériences digitales sur mesure.':
            'Visual identity, graphic design, art direction, and bespoke digital experiences.',
        'Design d’interfaces (UI/UX), développement front-end, maquettes interactives et sites vitrines modernes.':
            'UI/UX interface design, front-end development, interactive prototypes, and modern showcase websites.',
        'Stratégie digitale, gestion de projet, contenu social media, formation et accompagnement.':
            'Digital strategy, project management, social media content, training, and coaching.',
        '04 / MON APPROCHE': '04 / MY APPROACH',
        'Comprendre': 'Understand',
        'Analyser votre besoin, votre audience et vos objectifs stratégiques.':
            'Analyze your needs, your audience, and your strategic goals.',
        'Structurer': 'Structure',
        'Définir une direction claire, des choix visuels forts et une architecture fluide.':
            'Define a clear direction, strong visual choices, and a seamless architecture.',
        'Réaliser': 'Build',
        'Donner vie au projet avec exigence esthétique et rigueur technique.':
            'Bring the project to life with aesthetic precision and technical rigor.',
        'Affiner': 'Refine',
        'Tester, améliorer et assurer la cohérence du résultat final.':
            'Test, improve, and ensure consistency across the final result.',
        '05 / MON ENVIRONNEMENT CRÉATIF': '05 / MY CREATIVE ENVIRONMENT',
        'Projets réalisés': 'Completed projects',
        'Années d\'expérience': 'Years of experience',
        'identités visuelles': 'Visual identities',
        '06 / TÉMOIGNAGES': '06 / TESTIMONIALS',
        'Retours de fondateurs, partenaires et pairs avec qui j’ai façonné des projets.':
            'Feedback from founders, partners, and peers I have collaborated with.',
        'Démarrons une conversation': 'Start a conversation',
        '07 / CONTACT': '07 / CONTACT',
        '06 / CONTACT': '06 / CONTACT',
        'Nom complet': 'Full name',
        'Adresse e-mail': 'Email address',
        'Organisation': 'Organization',
        'Téléphone': 'Phone',
        'Type de projet': 'Project type',
        'Budget estimé': 'Estimated budget',
        'Délai souhaité': 'Desired timeline',
        'Parlez-moi de votre projet': 'Tell me about your project',
        'Sélectionner': 'Select',
        'À définir': 'To be defined',
        'Moins de 500 000 FCFA': 'Under 500,000 FCFA',
        '500 000 – 1 500 000 FCFA': '500,000 – 1,500,000 FCFA',
        'Plus de 1 500 000 FCFA': 'Over 1,500,000 FCFA',
        'Urgent (moins de 2 semaines)': 'Urgent (under 2 weeks)',
        '1 à 2 mois': '1 to 2 months',
        'Flexible': 'Flexible',
        'Envoyer la demande': 'Send request',
        'Navigation': 'Navigation',
        'Réseaux': 'Socials',
        'Coordonnées': 'Contact',
        'Dakar, Sénégal': 'Dakar, Senegal',
        '© 2026 Fodé Dabo. Tous droits réservés.': '© 2026 Fodé Dabo. All rights reserved.',
        'PORTFOLIO COMPLET': 'FULL PORTFOLIO',
        'Classés par catégorie': 'Grouped by category',
        'Grille globale': 'All grid',
        'Ordre du portfolio': 'Portfolio order',
        'Plus récents': 'Most recent',
        'Plus anciens': 'Oldest',
        'Nom (A → Z)': 'Name (A → Z)',
        'Parlons de votre projet': 'Let’s talk about your project',
        'MON HISTOIRE · FODÉ MAMA SADA DABO': 'MY STORY · FODÉ MAMA SADA DABO',
        'Lire mon histoire': 'Read my story',
        'Photos & vidéos': 'Photos & videos',
        'CHAPITRES DU PARCOURS': 'JOURNEY CHAPTERS',
        'EXPÉRIENCES & FORMATIONS': 'EXPERIENCE & EDUCATION',
        'Expériences professionnelles': 'Professional experience',
        'Formations & diplômes': 'Education & degrees',
        'Références': 'References',
        'MÉDIATHÈQUE': 'MEDIA GALLERY',
        'Tout voir': 'View all',
        'Photos': 'Photos',
        'Vidéos': 'Videos',
        'Cliquez sur le dossier pour sortir les photos': 'Click the folder to reveal the photos',
        'Touchez une carte ci-dessous pour voir la photo en entier': 'Tap a card below to view the full photo',
        'Ouvrir le dossier': 'Open folder',
        'Refermer le dossier': 'Close folder',
        'Voir en entier ↗': 'View full ↗',
        'Voir le projet en ligne': 'View live project',
        'Projet précédent': 'Previous project',
        'Projet suivant': 'Next project',
        'Touchez une carte pour voir la photo en entier': 'Tap a card to view the full photo',
        'GALERIE PHOTO · PARCOURS': 'PHOTO GALLERY · JOURNEY',
        'Orange Digital Center · Sonatel Academy P7 — Cliquez sur une photo pour l\'afficher en entier.':
            'Orange Digital Center · Sonatel Academy P7 — Click any photo to view it full-screen.',
        'Mute': 'Mute',
        'Écouter': 'Listen'
    };

    const PLACEHOLDER_MAP = {
        'Rechercher un projet…': 'Search a project…',
        'Votre nom': 'Your name',
        'vous@exemple.com': 'you@example.com',
        'Nom de votre entreprise': 'Your company name',
        '+221 77 000 00 00': '+221 77 000 00 00',
        'Décrivez vos objectifs, votre contexte et vos attentes…': 'Describe your goals, context, and expectations…'
    };

    const getLang = () => {
        try {
            return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'fr';
        } catch (e) {
            return 'fr';
        }
    };

    const setLang = lang => {
        try {
            localStorage.setItem(STORAGE_KEY, lang);
        } catch (e) {}
    };

    const translateTextValue = (val, lang) => {
        const key = norm(val);
        if (!key) return val;
        if (lang === 'en') {
            const projMatch = /^Voir tous mes projets \((\d+)\)$/.exec(key);
            if (projMatch) return `View all my projects (${projMatch[1]})`;
            return TEXT_MAP[key] || val;
        }
        return val;
    };

    const translateElement = (el, lang) => {
        if (!el || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;

        if (el.hasAttribute('placeholder')) {
            if (el.dataset.frPlaceholder === undefined) {
                el.dataset.frPlaceholder = el.getAttribute('placeholder') || '';
            }
            const origPh = el.dataset.frPlaceholder;
            el.setAttribute('placeholder', lang === 'en' ? (PLACEHOLDER_MAP[origPh] || origPh) : origPh);
        }

        // Pour les <label> contenant du texte direct + un <input>/<select>/<textarea>
        if (el.tagName === 'LABEL') {
            el.childNodes.forEach(node => {
                if (node.nodeType === Node.TEXT_NODE && norm(node.nodeValue)) {
                    if (node._frOrig === undefined) node._frOrig = node.nodeValue;
                    node.nodeValue = lang === 'en'
                        ? node._frOrig.replace(norm(node._frOrig), translateTextValue(node._frOrig, 'en'))
                        : node._frOrig;
                }
            });
            return;
        }

        const hasComplexChildren = Array.from(el.children).some(
            c => c.tagName !== 'SPAN' && c.tagName !== 'EM' && c.tagName !== 'STRONG' && c.tagName !== 'BR'
        );
        if (hasComplexChildren) return;

        if (el.dataset.frOrigHtml === undefined) {
            const key = norm(el.textContent);
            const isProjBtn = /^Voir tous mes projets \((\d+)\)$/.test(key);
            if (!HTML_MAP[key] && !TEXT_MAP[key] && !isProjBtn) return;
            el.dataset.frOrigHtml = el.innerHTML;
        }

        if (lang === 'fr') {
            el.innerHTML = el.dataset.frOrigHtml;
            return;
        }

        const origText = norm(el.textContent);
        const projMatch = /^Voir tous mes projets \((\d+)\)$/.exec(origText);
        if (projMatch) {
            el.textContent = `View all my projects (${projMatch[1]})`;
            return;
        }

        if (HTML_MAP[origText]) {
            el.innerHTML = HTML_MAP[origText];
        } else if (TEXT_MAP[origText]) {
            el.textContent = TEXT_MAP[origText];
        }
    };

    const SELECTOR = 'header a, header button, main h1, main h2, main h3, main p, main span, main a, main button, main label, main option, main input, main textarea, main small, footer h4, footer a, footer span, footer p, footer li, .pmod h3, .pmod p, .pmod span, .pmod a, .pmod button, .amb-txt';

    const applyLanguage = lang => {
        document.documentElement.lang = lang;
        langBtn.textContent = lang === 'en' ? 'FR' : 'EN';
        langBtn.setAttribute('aria-label', lang === 'en' ? 'Passer en français' : 'Switch to English');
        langBtn.title = lang === 'en' ? 'Passer en français' : 'Switch to English';

        document.querySelectorAll(SELECTOR).forEach(el => translateElement(el, lang));
    };

    langBtn.addEventListener('click', () => {
        const next = getLang() === 'en' ? 'fr' : 'en';
        setLang(next);
        applyLanguage(next);
    });

    // Traduit aussi les éléments injectés dynamiquement (cartes projets, détails projet, etc.)
    let mutRaf = 0;
    const obs = new MutationObserver(() => {
        if (getLang() !== 'en') return;
        if (mutRaf) return;
        mutRaf = requestAnimationFrame(() => {
            mutRaf = 0;
            applyLanguage('en');
        });
    });
    obs.observe(document.body, { childList: true, subtree: true });

    const initial = getLang();
    if (initial === 'en') {
        applyLanguage('en');
    } else {
        langBtn.textContent = 'EN';
    }
})();
