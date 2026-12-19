import type { APIRoute } from 'astro';
import { notes } from '../data/site';
import projects from '../data/projects.json';

export const GET: APIRoute = ({ site }) => {
    const routes = [
        '/', '/works/', '/works/artworks/', '/articles/', '/projects/',
        ...notes.map(note => '/articles/' + note.slug + '/'),
        ...projects.map(project => '/projects/' + project.slug + '/'),
    ];
    const urls = routes.map(route => `<url><loc>${new URL(route, site)}</loc></url>`);
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
        { headers: { 'Content-Type': 'application/xml' } },
    );
};
