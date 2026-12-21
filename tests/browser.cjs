const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const base = 'https://portfolio.test';
const errors = [];

async function verify(browser, width, height) {
    const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width < 768,
    });
    page.setDefaultTimeout(process.env.CI ? 20000 : 4000);
    page.on('pageerror', error => errors.push(error.message));
    const requests = [];
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        requests.push(url.pathname);
        const file = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
        return route.fulfill({ path: path.join('dist', file) });
    });

    await page.goto(base);
    assert(!requests.some(request => request.includes('/terrain.')));
    const intro = page.locator('#ascii-intro');
    await intro.waitFor({ timeout: 8000 });
    assert.equal(await page.locator('#percent').textContent(), '100');
    if (width === 320) {
        await intro.getByRole('button').tap();
    } else {
        for (const word of ['Live', 'Code', 'Design', '']) {
            await page.locator('#ascii-intro[data-word="' + word + '"]').waitFor();
            if (process.env.VISUAL_CHECK) {
                await page.waitForTimeout(130);
                await page.screenshot({ path: '.astro/intro-' + width + '-' + word + '.png' });
            }
        }
    }
    await page.locator('#loader.is-complete[hidden]').waitFor({ state: 'attached', timeout: 6500 });
    await page.waitForFunction(() =>
        document.querySelector('#home h1').getAnimations().some(animation =>
            animation.effect.getKeyframes().some(frame => frame.clipPath)
        )
    );
    if (width >= 768) {
        const action = page.locator('#home a[href="/works/"]');
        await action.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
        await action.hover();
        await page.waitForFunction(() =>
            getComputedStyle(document.querySelector('#home a[href="/works/"]'), '::before').animationName === 'sweep'
        );
    }
    assert.equal(await page.locator('body').evaluate(el => el.scrollWidth), width);
    if (process.env.VISUAL_CHECK) {
        await page.screenshot({ path: '.astro/home-' + width + '.png' });
        await page.locator('#about').screenshot({ path: '.astro/about-' + width + '.png' });
    }
    if (width < 768) {
        await page.locator('#navigation summary').click();
        assert(await page.locator('#navigation a[href="/works/"]').isVisible());
        await page.keyboard.press('Escape');
    }
    await page.locator('#life').scrollIntoViewIfNeeded();
    const music = page.locator('[aria-controls="life-1"]');
    if (width >= 768) {
        await music.hover();
        await page.waitForFunction(() =>
            document.querySelector('[aria-controls="life-1"]').style.getPropertyValue('--light-x') !== ''
        );
    }
    await music.click();
    assert(await page.locator('#life-1').isVisible());
    await page.keyboard.press('Escape');
    const recordTransition = () => page.evaluate(() => {
        const from3D = document.body.dataset.view === '3d';
        const flash = document.querySelector('#view-flash');
        window.transitionSteps = [];
        const observer = new MutationObserver(() => {
            const phase = document.documentElement.dataset.viewTransition;
            if (phase === 'shrink' && (document.body.dataset.view === '3d') === from3D) {
                const transform = document.body.getAnimations()[0].effect.getKeyframes().at(-1).transform;
                window.transitionSteps.push([scrollY, transform]);
                if (from3D) {
                    const home = document.querySelector('.orbit-card[aria-current] #home');
                    const rect = home?.getBoundingClientRect();
                    window.transitionSteps.push([!!home, Math.abs((rect.left + rect.right - innerWidth) / 2) < 1]);
                }
            } else if (phase === 'shrink') {
                const rect = flash.getBoundingClientRect();
                window.transitionSteps.push([getComputedStyle(flash).opacity, rect.width >= innerWidth && rect.height >= innerHeight]);
                observer.disconnect();
            }
        });
        observer.observe(document.documentElement, { attributeFilter: ['data-view-transition'] });
        observer.observe(document.body, { attributeFilter: ['data-view'] });
    });
    await recordTransition();
    await page.locator('#switch-view').click();
    await page.locator('#switch-view[aria-checked="true"]').waitFor();
    await page.locator('#view-flash').waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => window.transitionSteps), [[0, 'translateY(-20px)'], ['1', true]]);
    assert(await page.locator('.orbit-card[aria-current] #home').isVisible());
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).transform), 'none');
    assert.equal(await page.locator('#scene canvas').count(), 1);
    assert(requests.includes('/threejs/model/terrain.obj'));
    if (width >= 768) {
        await page.mouse.move(width * .9, height * .1);
        await page.waitForFunction(() => {
            const pose = new DOMMatrix(getComputedStyle(document.querySelector('#orbit')).transform);
            return pose.b > .001 && pose.f < -10;
        });
        await page.mouse.move(width / 2, height / 2);
        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('#orbit')).transform).isIdentity);
    }
    if (process.env.VISUAL_CHECK) {
        await page.screenshot({ path: '.astro/scene-' + width + '.png' });
    }
    assert.equal(await page.locator('body').evaluate(el => el.scrollWidth), width, '3D layout');
    await page.locator('#timeline a[href="#about"]').click();
    const selected = page.locator('.orbit-card[aria-current]');
    assert.equal(await selected.getAttribute('data-index'), '1');
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected.getAttribute('data-index'), '2');
    await selected.locator('#life').waitFor();
    await music.click();
    await page.locator('#life-1').waitFor();
    await page.keyboard.press('Escape');
    await selected.locator('.expand-page').click();
    await page.locator('body[data-reading] #life').waitFor();
    assert(await page.locator('#scene').evaluate(el => el.inert));
    await page.keyboard.press('Escape');
    await page.locator('#exit-section').waitFor({ state: 'hidden' });
    await page.locator('#timeline a[href="#friends"]').click();
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected.getAttribute('data-index'), '0');
    if (process.env.VISUAL_CHECK) {
        await page.waitForTimeout(1250);
        await page.screenshot({ path: '.astro/pages-' + width + '.png' });
    }
    if (width < 768) {
        await selected.locator('.expand-page').tap();
        await page.locator('body[data-reading] #home').waitFor();
        await page.locator('#exit-section').tap();
    }
    await page.mouse.move(width * .7, height * .5);
    await page.mouse.down();
    await page.mouse.move(width * .47, height * .5, { steps: 6 });
    if (process.env.VISUAL_CHECK) await page.screenshot({ path: '.astro/turn-' + width + '.png' });
    await page.mouse.up();
    await page.waitForURL(base + '/#about');
    await page.waitForFunction(() => {
        const pose = new DOMMatrix(getComputedStyle(document.querySelector('#orbit')).transform);
        return pose.b < -.02;
    });
    await page.mouse.move(width / 2, height / 2);
    await page.waitForFunction(() => {
        const rect = document.querySelector('.orbit-card[aria-current]').getBoundingClientRect();
        return Math.abs((rect.left + rect.right) / 2 - innerWidth / 2) < 1;
    });
    if (process.env.VISUAL_CHECK) await page.screenshot({ path: '.astro/intro-' + width + '.png' });
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 90);
    await page.waitForFunction(() => document.querySelector('#about').scrollTop > 0);
    await page.mouse.move(10, height * .5);
    const offset = () => selected.evaluate(el => el.getBoundingClientRect().left);
    const centered = await offset();
    await page.mouse.wheel(0, 120);
    await page.waitForFunction(() => {
        const pose = new DOMMatrix(getComputedStyle(document.querySelector('#orbit')).transform);
        return pose.b < -.02;
    });
    await page.waitForTimeout(process.env.CI ? 3000 : 900);
    const turned = await offset();
    assert(turned < centered - 5);
    await page.waitForTimeout(600);
    assert(Math.abs(await offset() - turned) < 1);
    assert.equal(await selected.getAttribute('data-index'), '1');
    await page.mouse.wheel(0, 180);
    await page.waitForURL(base + '/#life');
    await page.locator('#timeline a[href="#about"]').click();
    if (width === 390) {
        await selected.locator('.expand-page').tap();
        await page.locator('body[data-reading] #about').waitFor();
    }
    await recordTransition();
    await page.locator('#switch-view').click();
    await page.locator('#switch-view[aria-checked="false"]').waitFor();
    await page.locator('#view-flash').waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => window.transitionSteps), [[0, 'translateY(20px)'], [true, true], ['1', true]]);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.equal(page.url(), base + '/#home');
    assert(await page.locator('#timeline').isHidden());
    assert.equal(await page.locator('#content > section:not([inert])').count(), 4);

    await page.goto(base + '/works/artworks/');
    if (process.env.VISUAL_CHECK) {
        await page.screenshot({ path: '.astro/gallery-' + width + '.png' });
    }
    await page.locator('[data-art]').first().click();
    const url = page.url();
    assert(url.includes('#art-'));
    await page.keyboard.press('ArrowRight');
    assert.notEqual(page.url(), url);
    await page.locator('#zoom').click();
    assert(await page.locator('#stage.expanded').isVisible());
    if (await page.locator('#fullscreen').isVisible()) {
        await page.locator('#fullscreen').click();
        await page.locator('#screen:fullscreen').waitFor();
        await page.locator('#fullscreen').click();
    }
    await page.keyboard.press('Escape');
    await page.locator('#viewer').waitFor({ state: 'hidden' });
    await page.waitForURL(base + '/works/artworks/');
    await page.goto(url);
    await page.locator('#viewer').waitFor();
    for (const route of ['/articles/', '/articles/quotes/', '/articles/ntut-115/', '/works/', '/projects/', '/projects/zjans/', '/404.html']) {
        await page.goto(base + route);
        await page.locator('h1').waitFor();
        assert.equal(await page.locator('body').evaluate(el => el.scrollWidth), width, route);
    }
    await page.goto(base);
    await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
        localStorage.setItem('view', '3d');
    });
    await page.reload();
    await page.locator('#view-status').getByText(/2D/).waitFor();
    assert.equal(await page.locator('#switch-view').getAttribute('aria-checked'), 'false');
    assert.equal(await page.locator('#scene canvas').count(), 0);
    await page.close();
    console.log(`Passed interaction checks at ${width} × ${height}`);
}

(async () => {
    const browser = await chromium.launch({
        channel: process.env.BROWSER_CHANNEL,
        args: ['--enable-unsafe-swiftshader'],
    });
    try {
        await verify(browser, 1280, 720);
        await verify(browser, 390, 844);
        await verify(browser, 320, 640);
        const basic = await browser.newPage({ javaScriptEnabled: false });
        await basic.route('**/*', route => route.request().isNavigationRequest()
            ? route.fulfill({ path: 'dist/index.html' })
            : route.abort());
        await basic.goto(base);
        assert(await basic.locator('#loader').isHidden());
        assert(await basic.locator('#about').isVisible());
        assert(await basic.locator('#switch-view').isHidden());
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error, errors);
    process.exitCode = 1;
});
