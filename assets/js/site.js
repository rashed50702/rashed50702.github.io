const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const themeButton = document.getElementById('theme');
const labelTheme = () => themeButton.setAttribute('aria-label', `Switch to ${root.dataset.bsTheme === 'dark' ? 'light' : 'dark'} theme`);
themeButton.addEventListener('click', () => {
    root.dataset.bsTheme = root.dataset.bsTheme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.bsTheme); } catch (error) {}
    labelTheme();
    dispatchEvent(new Event('themechange'));
});
labelTheme();

const scene = document.querySelector('.scene');
const [intro, modules] = [document.querySelector('.scene-a'), document.querySelector('.scene-b')];
const line = document.getElementById('line');
const jobs = [...line.querySelectorAll('.job')];
const links = [...document.querySelectorAll('.bar-links a')].map((link) => ({ link, section: document.querySelector(link.hash) }));
export const view = { progress: 0 };

const onScroll = () => {
    if (!calm) {
        view.progress = clamp(-scene.getBoundingClientRect().top / Math.max(1, scene.offsetHeight - innerHeight));
        scene.style.setProperty('--p', view.progress.toFixed(4));
        intro.classList.toggle('is-off', view.progress > .34);
        modules.classList.toggle('is-off', view.progress < .4);
    }
    const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
    const current = atEnd ? links.at(-1) : links.findLast(({ section }) => section.getBoundingClientRect().top < innerHeight * .5);
    links.forEach((item) => item === current ? item.link.setAttribute('aria-current', 'true') : item.link.removeAttribute('aria-current'));
    const reach = innerHeight * .6;
    const box = line.getBoundingClientRect();
    line.style.setProperty('--f', clamp((reach - box.top) / box.height).toFixed(4));
    jobs.forEach((job) => job.classList.toggle('is-on', job.getBoundingClientRect().top < reach));
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

const steps = [...document.querySelectorAll('.flow-step')];
const sheets = [...document.querySelectorAll('.sheet')];
const stepText = document.getElementById('step-text');
const showStep = (index, focus = false) => {
    steps.forEach((step, i) => {
        step.setAttribute('aria-selected', String(i === index));
        step.tabIndex = i === index ? 0 : -1;
        step.classList.toggle('is-done', i < index);
    });
    sheets.forEach((sheet, i) => {
        const distance = i - index;
        sheet.style.setProperty('--d', distance);
        sheet.style.setProperty('--a', Math.abs(distance));
        sheet.style.setProperty('--s', Math.sign(distance));
        sheet.style.setProperty('--o', index - 2);
        sheet.classList.toggle('is-far', Math.abs(distance) > 2);
    });
    stepText.textContent = steps[index].dataset.text;
    stepText.setAttribute('aria-labelledby', steps[index].id);
    if (focus) steps[index].focus();
};
steps.forEach((step, i) => {
    step.addEventListener('click', () => showStep(i));
    step.addEventListener('keydown', (event) => {
        const last = steps.length - 1;
        const next = i === last ? 0 : i + 1;
        const previous = i === 0 ? last : i - 1;
        const target = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: last }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        showStep(target, true);
    });
});
sheets.forEach((sheet, i) => sheet.addEventListener('click', () => showStep(i)));

const deck = document.getElementById('deck');
let dragStart = null;
deck.addEventListener('pointerdown', (event) => { dragStart = event.clientX; });
addEventListener('pointerup', (event) => {
    if (dragStart === null) return;
    const moved = event.clientX - dragStart;
    dragStart = null;
    if (Math.abs(moved) < 40) return;
    const active = steps.findIndex((step) => step.getAttribute('aria-selected') === 'true');
    showStep(clamp(active + (moved < 0 ? 1 : -1), 0, steps.length - 1));
});
showStep(0);

if (!calm && matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('[data-tilt]').forEach((area) => {
        const art = area.querySelector('.art-in');
        area.addEventListener('pointermove', (event) => {
            const box = area.getBoundingClientRect();
            art.style.setProperty('--rx', ((event.clientX - box.left) / box.width - .5) * 2);
            art.style.setProperty('--ry', ((event.clientY - box.top) / box.height - .5) * 2);
        });
        area.addEventListener('pointerleave', () => { art.style.setProperty('--rx', 0); art.style.setProperty('--ry', 0); });
    });
}

const copy = document.getElementById('copy');
copy.addEventListener('click', async () => {
    const command = document.getElementById('cmd');
    try {
        await navigator.clipboard.writeText(command.textContent);
        copy.textContent = 'Copied';
        setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    } catch (error) {
        getSelection().selectAllChildren(command);
    }
});

import('./stack.js').then(({ startStack }) => startStack({ scene, view, calm })).catch(() => root.classList.add('no-3d'));
