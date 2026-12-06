export const OWNER_EMAIL = 'fodemamasadadabo@gmail.com';

export function sanitizePdfFilename(name, id) {
    const slug = String(name || 'client')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'client';
    return `brief-${slug}-${id}.pdf`;
}

export function buildContactEntry(body = {}) {
    const name = String(body.name || '').trim().slice(0, 120);
    const email = String(body.email || '').trim().slice(0, 160);
    const organization = String(body.organization || '').trim().slice(0, 160);
    const phone = String(body.phone || '').trim().slice(0, 60);
    const projectType = String(body.projectType || '').trim().slice(0, 100);
    const budget = String(body.budget || '').trim().slice(0, 100);
    const timeline = String(body.timeline || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 4000);

    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !projectType || !message) {
        return { error: 'Veuillez remplir correctement tous les champs obligatoires.' };
    }

    const id = `REQ-${Date.now().toString(36).toUpperCase()}`;
    const pdfFilename = sanitizePdfFilename(name, id.toLowerCase());

    return {
        entry: {
            id,
            createdAt: new Date().toISOString(),
            status: 'Nouveau',
            name,
            email,
            organization,
            phone,
            projectType,
            budget,
            timeline,
            message,
            pdfFilename,
            emailSent: false,
            emailError: ''
        }
    };
}

export function buildContactEmailText(entry) {
    return [
        'NOUVELLE DEMANDE DE PROJET — PORTFOLIO MONTANA PXL',
        '==================================================',
        `Référence : ${entry.id}`,
        `Date : ${new Date(entry.createdAt).toLocaleString('fr-FR')}`,
        '',
        '01 / COORDONNÉES DU CLIENT',
        `Nom complet : ${entry.name}`,
        `Email : ${entry.email}`,
        `Entreprise / Organisation : ${entry.organization || 'Non précisé'}`,
        `Téléphone : ${entry.phone || 'Non renseigné'}`,
        '',
        '02 / CADRE DU PROJET',
        `Type de projet : ${entry.projectType}`,
        `Budget indicatif : ${entry.budget || 'Non précisé'}`,
        `Délai souhaité : ${entry.timeline || 'Non précisé'}`,
        '',
        '03 / DESCRIPTION DU BESOIN',
        entry.message,
        '',
        'Le brief complet structuré est joint en PDF à cet email.'
    ].join('\n');
}
