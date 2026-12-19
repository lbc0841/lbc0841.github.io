import articles from './articles.json';
import projects from './projects.json';
import works from './works.json';
import groups from './artworks.json';
import type { ImageMetadata } from 'astro';

export const sections = [
    { id: 'home', label: 'Home', title: 'Home' },
    { id: 'about', label: 'About', title: 'About Me' },
    { id: 'life', label: 'Life', title: 'My Life' },
    { id: 'friends', label: 'Friends', title: 'My Friends' },
];

export const social = [
    { name: 'Discord', url: 'https://discord.gg/GWEmUwaSFG' },
    { name: 'GitHub', url: 'https://github.com/lbc0841' },
];

export const notes = [...articles].sort((a, b) => b.date.localeCompare(a.date));
export const gallery = [...groups].sort((a, b) => b.time.localeCompare(a.time));
export const latest = [...notes, ...projects, ...works].map(item => item.date).sort().at(-1)!;

const images = import.meta.glob<ImageMetadata>('../assets/img/*/*.jpg', {
    eager: true,
    import: 'default',
});

export function imageFor(path: string) {
    const image = images['../assets' + path];
    if (!image) throw new Error('Missing image: ' + path);
    return image;
}

export const collections = [
    {
        name: 'Articles',
        href: '/articles/',
        items: notes.map(item => ({ ...item, href: '/articles/' + item.slug + '/' })),
    },
    {
        name: 'Works',
        href: '/works/',
        items: works.map(item => ({ ...item, href: item.url + '/' })),
    },
    {
        name: 'Projects',
        href: '/projects/',
        items: projects.map(item => ({ ...item, href: '/projects/' + item.slug + '/' })),
    },
];
