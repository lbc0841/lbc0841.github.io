import {
    BufferGeometry, Float32BufferAttribute, FogExp2, Mesh, MeshBasicMaterial,
    PerspectiveCamera, Points, PointsMaterial, Scene, WebGLRenderer,
} from 'three';

import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

function lerp(start, end, time) {
    return start + (end - start) * time;
}

function approach(start, end, rate, dt) {
    // Exponential time weighting gives the same response at 30 and 60 fps.

    // const next = lerp(start, end, 1 - Math.exp(-rate * dt));
    const next = lerp(start, end, 0.12);

    return Math.abs(end - next) < .00001 ? end : next;
}

export async function createTerrain(container, onLoss) {
    const model = await new OBJLoader().loadAsync('/threejs/model/terrain.obj');
    const ground = model.children.find(child => child.isMesh);
    if (!ground) throw new Error('Missing terrain mesh');
    const small = matchMedia('(max-width: 768px)').matches || navigator.hardwareConcurrency <= 4;
    const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power', alpha: true });
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);
    const scene = new Scene();
    scene.fog = new FogExp2(0x050505, .007);
    const camera = new PerspectiveCamera(54, 1, .1, 230);
    camera.position.y = 8;

    // The OBJ surrounds the origin. Its solid faces hide the wireframe behind each ridge.
    const surface = new MeshBasicMaterial({
        color: 0x030303, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    const wire = new MeshBasicMaterial({ color: 0x777777, wireframe: true, transparent: true, opacity: .37 });
    scene.add(new Mesh(ground.geometry, surface), new Mesh(ground.geometry, wire));

    let seed = 143;
    function random() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    }

    const dust = new BufferGeometry();
    const dots = Array.from({ length: (small ? 900 : 2100) * 3 }, () => (random() - .5) * 72);
    dust.setAttribute('position', new Float32BufferAttribute(dots, 3));
    const material = new PointsMaterial({ size: .045, color: 0xffffff, transparent: true, opacity: .65 });
    const stars = new Points(dust, material);
    stars.position.y = 16;
    scene.add(stars);

    const cards = [...container.querySelectorAll('.orbit-card')];
    const orbit = container.querySelector('#orbit');
    const ruler = container.querySelector('#ruler');

    let frame = 0;
    let last = 0;
    let running = false;
    let yaw = 0;
    let targetYaw = 0;
    let yawRate = 6;
    let roll = 0;
    let pitch = 0;
    let mouseX = 0;
    let mouseY = 0;
    let centering = false;
    let clock = 0;
    let radius = 0;
    let projected = NaN;
    const step = 2 * Math.PI / cards.length;
    const degree = Math.PI / 180;

    function aim(event) {
        if (centering || event.pointerType !== 'mouse') return;
        mouseX = event.clientX * 2 / innerWidth - 1;
        mouseY = 1 - event.clientY * 2 / innerHeight;
    }

    function center() {
        mouseX = mouseY = 0;
    }

    function updateCamera(dt) {
        // Keep yaw unwrapped so crossing the last page preserves turn direction.
        const error = targetYaw - yaw;
        const bank = 16 * degree * Math.tanh(error / step);

        yaw = approach(yaw, targetYaw - (mouseX*3*degree), yawRate, dt);
        roll = approach(roll, bank, 12, dt);
        pitch = approach(pitch, -mouseY*3*degree, 10, dt);
        if (centering && Math.abs(error) < .002 && Math.abs(roll) < .002 && Math.abs(pitch) < .002) {
            yaw = targetYaw;
            roll = pitch = 0;
        }
    }

    function draw() {
        camera.rotation.set(pitch, yaw, roll, 'YXZ');
        // Match the camera's local tilt on the HTML pages, keeping the HUD level.
        const shift = Math.tan(pitch) * camera.projectionMatrix.elements[5] * innerHeight / 2;
        orbit.style.transform = 'rotate(' + roll + 'rad) translateY(' + shift + 'px)';
        stars.rotation.y = clock * .006;
        const position = -yaw / step;
        if (position !== projected) projectPages(position);
        renderer.render(scene, camera);
    }

    // Rotate the page ring about the viewer. The perspective distance stays constant.
    function projectPages(position) {
        projected = position;
        const count = cards.length;
        ruler.style.setProperty('--offset', -position * 120 + 'px');

        cards.forEach((card, i) => {
            const delta = i - position - Math.round((i - position) / count) * count;
            const distance = Math.abs(delta);
            const visible = distance < 1.48;
            card.style.visibility = visible ? 'visible' : 'hidden';
            if (!visible) return;

            // Keep the outer edges in front of the CSS perspective plane at every angle.
            const angle = delta * .95;
            const alpha = Math.max(0, 1 - distance * .52) * Math.min(1, (1.48 - distance) * 3);
            card.style.opacity = String(alpha);
            card.style.zIndex = String(Math.round(100 - distance * 50));
            card.style.transform = [
                'perspective(' + radius * 2.1 + 'px)',
                'translateZ(' + radius + 'px)',
                'rotateY(' + (-angle) + 'rad)',
                'translateZ(' + (-radius) + 'px)',
            ].join(' ');
        });
    }

    function render(time) {
        if (!running) return;
        frame = requestAnimationFrame(render);
        if (time - last < (small ? 32 : 15)) return;
        const dt = Math.min((time - last) / 1000, .05);
        last = time;
        clock += dt;
        updateCamera(dt);
        draw();
    }

    function resize() {
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
        projected = NaN;
        radius = cards[0].offsetWidth * 1.045;
        renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));
        renderer.setSize(innerWidth, innerHeight);
        draw();
    }

    function pause() {
        running = false;
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', aim);
        window.removeEventListener('blur', center);
        document.removeEventListener('pointerleave', center);
        center();
    }

    canvas.addEventListener('webglcontextlost', onLoss, { once: true });
    return {
        get position() {
            return -yaw / step;
        },
        async settle() {
            centering = true;
            center();
            yawRate = 12;
            while (running && (yaw !== targetYaw || pitch !== 0 || roll !== 0)) {
                await new Promise(resolve => requestAnimationFrame(resolve));
            }
        },
        move(value, mode = 'jump') {
            centering = false;
            targetYaw = -value * step;
            yawRate = mode === 'drag' ? 32 : mode === 'wheel' ? 16 : 8;
            if (!running) yaw = targetYaw;
        },
        play() {
            pause();
            running = true;
            last = performance.now();
            roll = pitch = 0;
            resize();
            window.addEventListener('resize', resize);
            window.addEventListener('pointermove', aim);
            window.addEventListener('blur', center);
            document.addEventListener('pointerleave', center);
            frame = requestAnimationFrame(render);
        },
        pause,
        dispose() {
            pause();
            canvas.removeEventListener('webglcontextlost', onLoss);
            scene.traverse(object => {
                object.geometry?.dispose();
                object.material?.dispose();
            });
            renderer.dispose();
            canvas.remove();
        },
    };
}
