import { transitionView } from './viewTransition';

const toggle = document.querySelector<HTMLButtonElement>('#switch-view')!;
const container = document.getElementById('scene')!;
const orbit = document.getElementById('orbit')!;
const timeline = document.getElementById('timeline')!;
const back = document.getElementById('exit-section')!;
const content = document.getElementById('content')!;
const viewStatus = document.getElementById('view-status')!;
const sections = [...content.querySelectorAll<HTMLElement>(':scope > section')];
const cards = [...orbit.querySelectorAll<HTMLElement>('.orbit-card')];
const expand = cards.map(card => card.querySelector('button')!);
const links = timeline.querySelectorAll<HTMLAnchorElement>('a');

let scene: Awaited<ReturnType<typeof import('./terrain.js').createTerrain>> | undefined;
let active = false;
let reading = false;
let position = 0;
let current = 0;
let drag: { id: number; x: number; y: number; distance: number } | undefined;
let wheeling = false;
let suppressClick = false;

function sync() {
    if (!active || document.hidden || reading) scene?.pause();
    else scene?.play();
}

function select(value: number, updateUrl = true, wheel = false) {
    wheeling = wheel;
    position = value;
    scene?.move(value, wheel ? 'wheel' : 'jump');
    const nearest = ((Math.round(value) % sections.length) + sections.length) % sections.length;
    if (wheel && current === nearest) return;
    current = nearest;
    const hash = '#' + sections[current].id;
    if (updateUrl && location.hash !== hash) history.replaceState(history.state, '', hash);
    // timeline.querySelector('output')!.textContent = String(current + 1).padStart(2, '0');
    cards.forEach((card, i) => {
        expand[i].tabIndex = i === current ? 0 : -1;
        sections[i].inert = i !== current;
        sections[i].toggleAttribute('data-selected', i === current);
        for (const element of [card, links[i]]) {
            if (i === current) element.setAttribute('aria-current', 'location');
            else element.removeAttribute('aria-current');
        }
    });
}

function jump(index: number) {
    const count = sections.length;
    select(index + Math.round((position - index) / count) * count);
}

function readSection(open: boolean) {
    if (open) content.append(sections[current]);
    else if (active) cards[current].append(sections[current]);
    reading = open;
    document.body.toggleAttribute('data-reading', open);
    container.inert = open;
    back.hidden = !open;
    content.scrollTop = 0;
    sync();
    if (open) back.focus({ preventScroll: true });
    else if (active) expand[current].focus({ preventScroll: true });
}

function setMode(enabled: boolean, restore = false) {
    const wasActive = active;
    if (enabled) {
        const visible = sections.filter(section => section.getBoundingClientRect().top <= innerHeight * .44);
        const saved = restore ? sections.findIndex(section => '#' + section.id === location.hash) : -1;
        sections.forEach((section, index) => cards[index].append(section));
        select(saved >= 0 ? saved : Math.max(0, visible.length - 1), !!location.hash);
    }
    active = enabled;
    container.hidden = !enabled;
    document.body.dataset.view = enabled ? '3d' : '2d';
    toggle.setAttribute('aria-checked', String(enabled));
    if (!enabled && wasActive) {
        if (reading) readSection(false);
        sections.forEach(section => section.inert = false);
        content.append(...sections);
        sections[current].scrollIntoView({ behavior: 'instant' });
    }
    try {
        localStorage.setItem('view', document.body.dataset.view);
    } catch {}
    sync();
}

function fallback() {
    scene?.dispose();
    scene = undefined;
    setMode(false);
    viewStatus.textContent = '無法啟用 3D，已切回 2D。';
}

async function prepareScene() {
    if (scene) return;
    viewStatus.textContent = 'Loading 3D…';
    const { createTerrain } = await import('./terrain.js');
    scene = await createTerrain(container, fallback);
    viewStatus.textContent = '';
}

async function returnHome() {
    if (!scene) return;
    drag = undefined;
    if (reading) readSection(false);
    container.inert = true;
    const count = sections.length;
    // Pick the nearest Home from the live camera angle, even during a turn.
    select(Math.round(scene.position / count) * count);
    sections[0].scrollTop = 0;
    await scene.settle();
}

async function switchView(restore = false) {
    if (toggle.disabled) return;
    viewStatus.textContent = '';
    toggle.disabled = true;
    try {
        if (restore) {
            await prepareScene();
            setMode(true, true);
        } else {
            const to3D = !active;
            await transitionView(to3D, to3D ? prepareScene : returnHome, () => setMode(to3D));
        }
    } catch {
        fallback();
    } finally {
        container.inert = reading;
        toggle.disabled = false;
    }
}

expand.forEach((button, index) => {
    button.addEventListener('click', event => {
        if (suppressClick && event.detail) return;
        if (index === current) readSection(true);
        else jump(index);
    });
    links[index].addEventListener('click', event => {
        event.preventDefault();
        jump(index);
    });
});
timeline.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => {
    button.onclick = () => select(Math.round(position) + Number(button.dataset.step));
});
back.onclick = () => readSection(false);

container.addEventListener('wheel', event => {
    if (event.ctrlKey || reading || document.querySelector('dialog[open]')) return;
    const page = sections[current];
    if (position === Math.round(position) && event.target instanceof Node &&
        page.contains(event.target) && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        const remaining = page.scrollHeight - page.clientHeight - page.scrollTop;
        if (event.deltaY > 0 ? remaining > 1 : page.scrollTop > 1) return;
    }
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    // Accumulate fractional turns. Only the section indicator rounds to a page.
    const start = wheeling ? position : scene?.position ?? position;
    if (delta) select(start + delta * unit / 520, true, true);
}, { passive: false });

orbit.addEventListener('dragstart', event => event.preventDefault());
orbit.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || document.querySelector('dialog[open]')) return;
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
});
orbit.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!suppressClick && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy))) return;
    suppressClick = true;
    orbit.setPointerCapture(event.pointerId);
    drag.distance = Math.max(-1, Math.min(1, dx / Math.min(innerWidth * .47, 460)));
    scene?.move(position + drag.distance, 'drag');
});
function release(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const step = event.type === 'pointerup' && Math.abs(drag.distance) > .18 ? Math.sign(drag.distance) : 0;
    if (suppressClick) select(Math.round(position) + step);
    drag = undefined;
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

document.addEventListener('keydown', event => {
    if (!active || toggle.disabled || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (reading) {
        if (event.key === 'Escape') readSection(false);
        return;
    }
    const focusPage = orbit.contains(document.activeElement);
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    select(Math.round(position) + step);
    if (focusPage) expand[current].focus({ preventScroll: true });
});

window.addEventListener('hashchange', () => {
    if (!active || toggle.disabled) return;
    const index = sections.findIndex(section => '#' + section.id === location.hash);
    if (index < 0) return;
    if (reading) readSection(false);
    jump(index);
});

toggle.hidden = false;
toggle.addEventListener('click', () => switchView());
document.addEventListener('visibilitychange', sync);
window.addEventListener('pagehide', () => scene?.pause());
window.addEventListener('pageshow', sync);
if (location.hash === '#live') location.replace('#life');
try {
    if (localStorage.getItem('view') === '3d') void switchView(true);
} catch {}
