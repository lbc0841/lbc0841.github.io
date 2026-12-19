import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import gallery from '../../data/artworks.json';
import interests from '../../data/live.json';

// Preserve existing public image URLs and load full resolution only on demand.
export function getStaticPaths() {
    const urls = [
        ...gallery.flatMap(group => group.artworks.map(piece => piece.url)),
        ...interests.map(item => item.image),
    ];
    return urls.map(url => ({ params: { path: url.slice('/img/'.length) } }));
}

/** @type {import('astro').APIRoute} */
export const GET = async ({ params }) => {
    const source = resolve('src/assets/img', params.path);
    // The legacy music.jpg is an AVIF with a JPEG extension.
    const bytes = params.path === 'live/music.jpg'
        ? await sharp(source).jpeg({ quality: 92 }).toBuffer()
        : await readFile(source);
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg' } });
};
