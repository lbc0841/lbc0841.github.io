import groups from '../data/artworks.json';

const pieces = [...groups].sort((a, b) => b.time.localeCompare(a.time))
    .flatMap(group => group.artworks.map(piece => ({ ...piece, year: group.time })));
const viewer = document.querySelector<HTMLDialogElement>('#viewer')!;
const image = document.querySelector<HTMLImageElement>('#art-image')!;
const stage = document.getElementById('stage')!;
// const zoom = document.getElementById('zoom')!;
// const fullscreen = document.getElementById('fullscreen')!;
const message = document.getElementById('share-status')!;
let index = 0;
let pushed = false;

/*
function setZoom(expand: boolean) {
    stage.classList.toggle('expanded', expand);
    zoom.textContent = expand ? '還原' : '放大';
    stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2, (stage.scrollHeight - stage.clientHeight) / 2);
}
*/

function show(i: number) {
    index = (i + pieces.length) % pieces.length;
    const art = pieces[index];
    image.src = art.url;
    image.alt = art.title;
    document.getElementById('counter')!.textContent = `${index + 1} / ${pieces.length}`;
    document.getElementById('art-title')!.textContent = art.title;
    document.getElementById('art-meta')!.textContent = `${art.year} · ${art.medium} · ${art.hours_spent} h`;
    document.getElementById('art-desc')!.textContent = art.desc;
    message.textContent = '';
    if (!viewer.open) viewer.showModal();
    // setZoom(false);
    viewer.scrollTop = 0;
}

function navigate(step: number) {
    show(index + step);
    history.replaceState(history.state, '', '#art-' + pieces[index].slug);
}

function syncHash() {
    const i = pieces.findIndex(piece => '#art-' + piece.slug === location.hash);
    if (i >= 0) {
        pushed = Boolean(history.state?.viewer);
        show(i);
    } else if (viewer.open) {
        viewer.close();
    }
}

document.querySelectorAll<HTMLAnchorElement>('[data-art]').forEach(link => {
    link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState({ viewer: true }, '', '#art-' + link.dataset.art);
        syncHash();
    });
});

viewer.addEventListener('close', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    if (!location.hash.startsWith('#art-')) return;
    if (pushed) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
});

viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
});

viewer.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || stage.classList.contains('expanded')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        navigate(event.key === 'ArrowLeft' ? -1 : 1);
    }
});

let start: Touch | undefined;
stage.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
}, { passive: true });
stage.addEventListener('touchend', event => {
    if (!start || stage.classList.contains('expanded')) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) navigate(dx < 0 ? 1 : -1);
    start = undefined;
});

// document.getElementById('prev')!.onclick = () => navigate(-1);
// document.getElementById('next')!.onclick = () => navigate(1);
// zoom.onclick = () => setZoom(!stage.classList.contains('expanded'));

/*
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.getElementById('screen')!.requestFullscreen();
    } catch {
        message.textContent = '瀏覽器不支援此全螢幕模式。';
    }
};
document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement ? '退出全螢幕' : '全螢幕';
});
*/

/*
document.getElementById('copy')!.onclick = async () => {
    try {
        await navigator.clipboard.writeText(location.href);
        message.textContent = '已複製作品連結';
    } catch {
        message.textContent = location.href;
    }
};
*/

window.addEventListener('hashchange', syncHash);
syncHash();
