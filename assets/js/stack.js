import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, ShadowMaterial, CanvasTexture, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, DirectionalLight, HemisphereLight, PMREMGenerator, Raycaster, Vector2, DoubleSide, MathUtils, RoundedBoxGeometry, RoomEnvironment } from '../vendor/three.bundle.min.js';

const MODULES = [
    { name: 'Insaniat', color: '#ff5c8a', ink: '#161b47', turn: .09 },
    { name: 'Ferdousi', color: '#ff8a3d', ink: '#161b47', turn: -.11 },
    { name: 'Emergency Response', color: '#17b8a6', ink: '#161b47', turn: .05 },
    { name: 'Secretariat', color: '#3f9bff', ink: '#161b47', turn: -.05 },
    { name: 'Annual Budget', color: '#8a6bff', ink: '#ffffff', turn: .1 },
    { name: 'Integrated Reports', color: '#e6eaff', ink: '#161b47', turn: 0 },
];
const SIZE = { width: 3.9, height: .56, depth: 2.7 };
const { lerp, clamp, damp, smoothstep } = MathUtils;

const drawTexture = (width, height, draw, anisotropy) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    draw(canvas.getContext('2d'), width, height);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;
    return texture;
};

const drawName = (module) => (context, width, height) => {
    context.fillStyle = module.ink;
    context.font = `700 ${height * .66}px Anek, sans-serif`;
    context.textBaseline = 'middle';
    context.fillText(module.name, height * .28, height * .55);
};

const drawSheet = (context, width, height) => {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#161b47';
    context.font = '700 74px Anek, sans-serif';
    context.fillText('Application', 60, 120);
    context.fillStyle = '#c9d1f4';
    [.7, .86, .6, .8, .5, .72, .4].forEach((size, i) => { context.beginPath(); context.roundRect(60, 190 + i * 74, (width - 120) * size, 26, 13); context.fill(); });
};

export const startStack = async ({ scene: host, view, calm }) => {
    const canvas = document.getElementById('stack');
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    await Promise.race([document.fonts.load('700 90px Anek'), new Promise((done) => setTimeout(done, 2500))]);

    const world = new Scene();
    const camera = new PerspectiveCamera(26, 1, .1, 100);
    const environment = new PMREMGenerator(renderer);
    world.environment = environment.fromScene(new RoomEnvironment(), .04).texture;
    environment.dispose();

    const sky = new HemisphereLight('#ffffff', '#5b66c9', 1);
    const sun = new DirectionalLight('#ffffff', 2.6);
    sun.position.set(-4, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 6;
    sun.shadow.bias = -.0004;
    sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 26 });
    world.add(sky, sun);

    const stack = new Group();
    world.add(stack);
    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const body = new RoundedBoxGeometry(SIZE.width, SIZE.height, SIZE.depth, 5, .1);
    const face = new PlaneGeometry(SIZE.width - .24, SIZE.height - .08);
    const slabs = MODULES.map((module, index) => {
        const slab = new Group();
        const block = new Mesh(body, new MeshPhysicalMaterial({ color: module.color, roughness: .42, clearcoat: .7, clearcoatRoughness: .25 }));
        block.castShadow = block.receiveShadow = true;
        block.userData.index = index;
        const label = new Mesh(face, new MeshStandardMaterial({ map: drawTexture(2048, Math.round(2048 * (SIZE.height - .08) / (SIZE.width - .24)), drawName(module), anisotropy), transparent: true, roughness: .5, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -2 }));
        label.position.z = SIZE.depth / 2 + .004;
        slab.add(block, label);
        stack.add(slab);
        return { slab, block, pull: 0 };
    });

    const sheet = new Mesh(new PlaneGeometry(1.5, 2), new MeshStandardMaterial({ map: drawTexture(660, 880, drawSheet, anisotropy), roughness: .8, side: DoubleSide, envMapIntensity: .5 }));
    sheet.castShadow = true;
    stack.add(sheet);

    const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: .3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    world.add(floor);

    const applyTheme = () => {
        const dark = document.documentElement.dataset.bsTheme === 'dark';
        world.environmentIntensity = dark ? .42 : .62;
        sun.intensity = dark ? 2.5 : 2.3;
        sky.intensity = dark ? .7 : 1.1;
        floor.material.opacity = dark ? .42 : .2;
    };
    applyTheme();

    let width = 0, height = 0, wide = true;
    const sideBySide = matchMedia('(min-width: 992px), (min-width: 640px) and (max-height: 520px)');
    const blocks = [...host.querySelectorAll('.scene-text .txt')];
    const rooms = [{ size: .4, shift: .25 }, { size: .5, shift: .2 }];
    const resize = () => {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        renderer.setPixelRatio(Math.min(devicePixelRatio, width < 992 ? 1.75 : 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        wide = sideBySide.matches;
        if (wide) return;
        const top = canvas.getBoundingClientRect().top;
        blocks.forEach((block, index) => {
            const lift = index === 0 && !calm ? view.progress * 140 : 0;
            const start = (block.getBoundingClientRect().bottom - top + lift + 14) / height;
            const room = clamp(.98 - start, .2, .7);
            rooms[index] = { size: room, shift: .98 - room / 2 - .5 };
        });
        if (calm) rooms[1] = rooms[0];
    };
    resize();

    const pointer = { x: 0, y: 0 };
    const eased = { x: 0, y: 0, open: 0 };
    let hovered = -1, listed = -1, visible = true, frame = 0, last = performance.now();
    const born = last;
    const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);

    const place = (now, delta) => {
        const age = calm ? 99 : (now - born) / 1000;
        eased.open = calm ? 0 : damp(eased.open, smoothstep(view.progress, .12, .72), 9, delta);
        eased.x = damp(eased.x, pointer.x, 4, delta);
        eased.y = damp(eased.y, pointer.y, 4, delta);
        const { open } = eased;
        const gap = lerp(.02, .5, open);
        const pitch = SIZE.height + gap;
        const middle = (MODULES.length - 1) / 2;

        slabs.forEach((item, index) => {
            const drop = 1 - easeOut((age - (MODULES.length - 1 - index) * .11) / .95);
            const target = index === hovered || index === listed ? 1 : 0;
            item.pull = calm ? target : damp(item.pull, target, 10, delta);
            item.slab.position.set(0, (middle - index) * pitch + drop * 7, item.pull * .62);
            item.slab.rotation.y = MODULES[index].turn * (1 - open) + drop * .8;
        });

        const settle = 1 - easeOut((age - .75) / 1.1);
        const sway = calm ? 0 : Math.sin(now / 1500) * .05;
        sheet.position.set(.35, middle * pitch + SIZE.height / 2 + .34 + sway + settle * 5, .1);
        sheet.rotation.set(-Math.PI / 2 + .13 + sway * .5, .06, -.32);
        floor.position.y = -middle * pitch - SIZE.height / 2 - .01;
        stack.rotation.y = -.52 + eased.x * .22 + (calm ? 0 : Math.sin(now / 4200) * .04) + open * .1;

        const objectHeight = lerp(5.3, 7.6, open);
        const spanHeight = wide ? lerp(.68, height < 520 ? .7 : .84, open) : lerp(rooms[0].size, rooms[1].size, open);
        const spanWidth = wide ? .43 : .84;
        const reach = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
        const distance = Math.max(objectHeight / reach / spanHeight, 5.2 / reach / camera.aspect / spanWidth);
        const tilt = lerp(.4, .26, open) + eased.y * .08;
        camera.position.set(0, Math.sin(tilt) * distance, Math.cos(tilt) * distance);
        camera.lookAt(0, .15, 0);
        camera.setViewOffset(width, height, wide ? -Math.min(width * .235, 350) : 0, wide ? -height * (height < 520 ? .08 : .035) : -height * lerp(rooms[0].shift, rooms[1].shift, open), width, height);
        floor.visible = tilt > .1;
    };

    const draw = (now) => {
        frame = 0;
        const delta = Math.min(.05, (now - last) / 1000);
        last = now;
        place(now, delta);
        renderer.render(world, camera);
        if (visible && !calm && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(draw); } };

    new ResizeObserver(() => { resize(); wake(); }).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(host);
    document.addEventListener('visibilitychange', wake);
    addEventListener('themechange', () => { applyTheme(); wake(); });

    if (matchMedia('(hover: hover)').matches) {
        const ray = new Raycaster();
        const spot = new Vector2();
        host.addEventListener('pointermove', (event) => {
            const box = canvas.getBoundingClientRect();
            pointer.x = ((event.clientX - box.left) / box.width - .5) * 2;
            pointer.y = ((event.clientY - box.top) / box.height - .5) * 2;
            spot.set(pointer.x, -pointer.y);
            ray.setFromCamera(spot, camera);
            const hit = event.target.closest('a, li') ? null : ray.intersectObjects(slabs.map((item) => item.block))[0];
            hovered = hit ? hit.object.userData.index : -1;
            wake();
        });
        host.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; hovered = -1; wake(); });
        [...document.querySelectorAll('#modules li')].forEach((item, index) => {
            item.addEventListener('pointerenter', () => { listed = index; wake(); });
            item.addEventListener('pointerleave', () => { listed = -1; wake(); });
        });
    }

    draw(performance.now());
    host.classList.add('is-live');
};
