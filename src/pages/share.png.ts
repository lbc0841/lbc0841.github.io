import sharp from 'sharp';

export async function GET() {
    const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <pattern id="grid" width="100" height="86.6" patternUnits="userSpaceOnUse">
                <path d="M0 0L50 86.6L100 0ZM0 86.6L50 0L100 86.6Z" fill="none" stroke="#222"/>
            </pattern>
        </defs>
        <rect width="100%" height="100%" fill="#090909"/>
        <rect width="100%" height="100%" fill="url(#grid)"/>
        <rect x="44" y="44" width="1112" height="542" fill="none" stroke="#666"/>
        <g text-anchor="middle" font-family="sans-serif">
            <text font-size="150" font-weight="bold" x="596" y="336" fill="#ff1744">ICRACK</text>
            <text font-size="150" font-weight="bold" x="604" y="336" fill="#00e5ff">ICRACK</text>
            <text font-size="150" font-weight="bold" x="600" y="336" fill="white">ICRACK</text>
            <text font-size="32" x="600" y="410" fill="#ddd">Just a Human Trying to Debug Life</text>
        </g>
    </svg>`;
    const image = await sharp(new TextEncoder().encode(svg)).png().toBuffer();
    return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
}
