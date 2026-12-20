export {};

const pointer = matchMedia('(hover: hover) and (pointer: fine)');
const elements = document.querySelectorAll<HTMLElement>('[data-enter]');
const playing = new Map<Element, Animation>();

const effects: Record<string, Keyframe[]> = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    rise: [
        { opacity: 0, translate: '0 22px' },
        { opacity: 1, translate: '0 0' },
    ],
    title: [
        { opacity: 0, clipPath: 'inset(0 100% 0 0)', translate: '-10px 0' },
        { opacity: 1, clipPath: 'inset(0 0 0 0)', translate: '0 0' },
    ],
    card: [
        { opacity: 0, translate: '0 26px', scale: '.96' },
        { opacity: 1, translate: '0 0', scale: '1' },
    ],
    logo: [
        { opacity: 0, clipPath: 'inset(48% 0)' },
        { opacity: 1, clipPath: 'inset(30% 0)', offset: .28 },
        { opacity: 1, clipPath: 'inset(-20%)' },
    ],
};

function stop(element: Element) {
    playing.get(element)?.cancel();
    playing.delete(element);
}

function reveal(entries: IntersectionObserverEntry[]) {
    let delay = 0;
    for (const { target, isIntersecting } of entries) {
        if (!(target instanceof HTMLElement)) continue;
        if (!isIntersecting) {
            stop(target);
            continue;
        }
        if (target.matches(':focus-within')) continue;

        const effect = target.dataset.enter || 'rise';
        const animation = target.animate(effects[effect], {
            duration: effect === 'logo' ? 820 : 570,
            delay,
            easing: 'cubic-bezier(.18,.82,.23,1)',
            fill: 'backwards',
        });
        playing.set(target, animation);
        animation.onfinish = () => playing.delete(target);
        delay = Math.min(delay + 65, 325);
    }
}

function observe() {
    if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
    const observer = new IntersectionObserver(reveal);
    elements.forEach(element => observer.observe(element));
    document.addEventListener('focusin', event => {
        if (event.target instanceof Element) {
            const parent = event.target.closest('[data-enter]');
            if (parent) stop(parent);
        }
    });
}

// Leave content visible by default, and play the first sequence after the boot screen.
const boot = document.getElementById('loader');
if (boot && !boot.classList.contains('is-complete')) {
    const ready = new MutationObserver(() => {
        if (!boot.classList.contains('is-complete')) return;
        ready.disconnect();
        observe();
    });
    ready.observe(boot, { attributeFilter: ['class'] });
} else {
    observe();
}

// Only the card underneath the pointer needs a position update.
document.querySelectorAll<HTMLElement>('[data-light]').forEach(card => {
    let frame = 0;
    card.addEventListener('pointermove', event => {
        if (frame || !pointer.matches) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            const rect = card.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;
            card.style.setProperty('--light-x', x * 100 + '%');
            card.style.setProperty('--light-y', y * 100 + '%');
            card.style.setProperty('--pan-x', (0.5 - x) * 4 + '%');
            card.style.setProperty('--pan-y', (0.5 - y) * 4 + '%');
        });
    });
    card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(frame);
        frame = 0;
        for (const key of ['--light-x', '--light-y', '--pan-x', '--pan-y']) {
            card.style.removeProperty(key);
        }
    });
});
