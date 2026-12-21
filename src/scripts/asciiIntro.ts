const words = ['Live', 'Code', 'Design', ''];
const symbols = '01#%$&@8XWKM+=*<>/?{}[]:;~!^|.-';
const interval = 540;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));

// Sample the actual ink bounds so system fonts with different baselines stay centered.
function sampleWord(word: string) {
    const mask = document.createElement('canvas');
    mask.width = 960;
    mask.height = 480;
    const ctx = mask.getContext('2d', { willReadFrequently: true })!;
    ctx.font = '1000 240px "Orbitron", "PingFang TC", "Noto Sans CJK TC", sans-serif';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    const points = [];

    const chars = [...word];
    const slotWidth = mask.width / chars.length;

    // for (const [i, letter] of chars.entries()) {
    //     const metrics = ctx.measureText(letter);
    //     const centerX = slotWidth * (i + 0.5);
    //     const x = centerX + (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2;
    //     const y = mask.height / 2 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    //     ctx.strokeText(letter, x, y);
    //     ctx.fillText(letter, x, y);
    // }
    
    const metrics = ctx.measureText(word);
    ctx.fillText(word, (mask.width - metrics.width)/2, (mask.height + metrics.actualBoundingBoxAscent)/2 - 20);

    const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
    for (let y = 5; y < mask.height; y += 10) {
        for (let x = 3; x < mask.width; x += 7) {
            if (pixels[(y * mask.width + x) * 4 + 3] < 100) continue;
            points.push({
                x: x - 480, y: y - 240,
                seed: Math.floor(Math.random() * 10000),
                lag: Math.random() * .65 + x / 3000,
            });
        }
    }
    return points;
}

// Cache glyphs once instead of shaping thousands of individual characters per frame.
function glyphAtlas() {
    const atlas = document.createElement('canvas');
    atlas.width = symbols.length * 16;
    atlas.height = 80;
    const ctx = atlas.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px monospace';
    ['#ffffff', '#58eaff', '#ff315a', '#202020'].forEach((color, row) => {
        ctx.fillStyle = color;
        [...symbols].forEach((symbol, i) => ctx.fillText(symbol, i * 16 + 8, row * 20 + 10));
    });
    return atlas;
}

function contours(width: number, height: number) {
    const cells = [];
    const size = Math.max(5, Math.sqrt(width * height / 24000));
    const unit = Math.min(width, height);
    for (let y = 0; y < height; y += size * 1.35) {
        for (let x = 0; x < width; x += size) {
            const u = (x - width / 2) / unit;
            const v = (y - height / 2) / unit;
            const r = Math.hypot(u, v);
            const warp = .064 * Math.sin(u * 9 + v * 5) + .046 * Math.cos(v * 13 - u * 4)
                + .021 * Math.sin(18 * u + 15 * v) + .009 * Math.cos(35 * v - 13 * u);
            const elevation = (r + warp * clamp(r * 4)) * 10;
            const contrast = .08 + .92 * clamp((r - .14) * 3);
            cells.push({ x, y, elevation, contrast, seed: Math.floor(Math.random() * 10000) });
        }
    }
    return { cells, size };
}

export async function playIntro(root: HTMLElement) {
    const canvas = root.querySelector('canvas')!;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    const ctx = context;
    const masks = words.map(word => sampleWord(word));
    const atlas = glyphAtlas();
    const counter = root.querySelector('[data-counter]')!;
    const segments = root.querySelectorAll<HTMLElement>('[data-segment]');
    let field: ReturnType<typeof contours>;
    let width = 0;
    let height = 0;
    let scale = 1;
    let active = -1;

    function resize() {
        width = root.clientWidth;
        height = root.clientHeight;
        const ratio = Math.min(devicePixelRatio, 2);
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        scale = Math.min(width * .83 / 960, height * .5 / 480, .95);
        field = contours(width, height);
    }

    function paint(time: number) {
        const index = Math.floor(time / interval);
        const phase = (time % interval) / interval;
        const tick = Math.floor(time / 65);
        if (index !== active) {
            active = index;
            root.dataset.word = words[index];
            counter.textContent = '0' + (index + 1);
            segments.forEach((s, i) => s.style.backgroundColor = i === index ? 'white' : '');
        }

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#020305';
        ctx.fillRect(0, 0, width, height);
        const { cells, size } = field;
        for (const cell of cells) {
            // Moving the contour level through a fixed height field sends ripples outward.
            const level = cell.elevation - time * .00085;
            const edge = Math.abs(level - Math.round(level));
            if (edge > .155) continue;
            const strength = 1 - edge / .155;
            ctx.globalAlpha = cell.contrast * strength * (.38 + .25 * (cell.seed % 4) / 3);
            const glyph = (cell.seed + Math.floor(tick / 3)) % symbols.length;
            ctx.drawImage(atlas, glyph * 16, 60, 16, 20, cell.x, cell.y, size, size * 1.35);
        }

        const glitch = Math.max(
            index > 0 ? clamp(1 - phase / .16) : 0,
            index < words.length - 1 ? clamp((phase - .82) / .18) : 0,
        );

        const band = Math.floor(phase * 14);
        const unit = Math.max(scale, .42);
        for (const point of masks[index]) {
            const gather = clamp((phase - point.lag * .1) / .2);
            const scatter = (1 - gather) ** 3;
            const row = Math.floor(point.y / 30);
            const tear = Math.sin(row * 17 + band * 7);
            const offset = Math.abs(tear) > .66 ? tear * glitch * 100 : 0;
            const x = width / 2 + (point.x + offset + scatter * (point.seed % 800 - 400)) * scale - 4 * unit;
            const y = height / 2 + (point.y + scatter * (point.seed % 610 - 305)) * scale - 5 * unit;
            const glyph = (point.seed + tick * (point.seed % 3)) % 20;
            ctx.globalAlpha = (.12 + .88 * gather) * (.8 + (point.seed % 6) * .04);
            if (glitch > .1) {
                ctx.drawImage(atlas, glyph * 16, 20, 16, 20, x - 14 * glitch * unit, y, 8 * unit, 11 * unit);
                ctx.drawImage(atlas, glyph * 16, 40, 16, 20, x + 14 * glitch * unit, y, 8 * unit, 11 * unit);
            }
            ctx.drawImage(atlas, glyph * 16, 0, 16, 20, x, y, 8 * unit, 11 * unit);
        }
    }

    root.hidden = false;
    resize();
    const events = new AbortController();
    const options = { signal: events.signal };
    let frame = 0;
    try {
        await new Promise<void>(resolve => {
            const start = performance.now();
            let last = -Infinity;
            function render(now: number) {
                const time = Math.max(0, now - start);
                if (time >= (words.length-0.7) * interval) return resolve();
                if (now - last >= 30) {
                    paint(time);
                    last = now;
                }
                frame = requestAnimationFrame(render);
            }
            window.addEventListener('resize', resize, options);
            window.addEventListener('pagehide', () => resolve(), options);
            window.addEventListener('keydown', event => {
                if (event.key === 'Escape') resolve();
            }, options);
            root.querySelector('button')!.addEventListener('click', () => resolve(), options);
            render(start);
        });
    } finally {
        cancelAnimationFrame(frame);
        events.abort();
    }
}
