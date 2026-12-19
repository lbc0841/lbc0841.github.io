function scrollToTop() {
    const distance = window.scrollY;
    if (distance <= 0) return Promise.resolve();
    const duration = Math.min(520, 220 + distance * .12);
    const start = performance.now();
    return new Promise<void>(resolve => {
        function scroll() {
            const t = Math.min(1, (performance.now() - start) / duration);
            window.scrollTo({ top: distance * (1 - t) ** 3, behavior: 'instant' });
            if (t < 1) requestAnimationFrame(scroll);
            else resolve();
        }
        scroll();
    });
}

export async function transitionView(to3D: boolean, prepare: () => Promise<void>, reveal: () => void) {
    const root = document.documentElement;
    const flash = document.getElementById('view-flash')!;
    let shrink: Animation | undefined;
    let white: Animation | undefined;
    root.dataset.viewTransition = 'prepare';
    flash.hidden = false;
    try {
        // Finish loading before the flash so a slow connection cannot prolong it.
        await Promise.all([to3D ? scrollToTop() : undefined, prepare()]);
        root.dataset.viewTransition = 'shrink';
        shrink = document.body.animate(
            to3D
                ? [{ transform: 'translateY(0)' }, { transform: 'translateY(-20px)' }]
                : [{ transform: 'translateY(0)' }, { transform: 'translateY(20px)' }],
            { duration: 360, easing: 'cubic-bezier(.45, 0, .75, .55)', fill: 'forwards' }
        );
        white = flash.animate([{ opacity: 0 }, { opacity: 1 }], {
            delay: 285, duration: 75, easing: 'ease-in', fill: 'forwards',
        });
        await white.finished;
        shrink.cancel();
        reveal();
        const fade = flash.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 260, easing: 'cubic-bezier(.16, .8, .35, 1)',
        });
        white.cancel();
        await fade.finished;
    } finally {
        shrink?.cancel();
        white?.cancel();
        flash.hidden = true;
        delete root.dataset.viewTransition;
    }
}
