// Shared page behaviour, loaded in <head>.
// Theme: saved choice, else the OS preference, set before first paint so the page never
// flashes the wrong theme. Pages listen for 'themechange' to redraw canvases.
// Copy buttons: added to every code block except the hero line and the demo output.
(() => {
    const root = document.documentElement;
    const apply = theme => {
        root.dataset.theme = theme;
        // Screenshots: each <picture> holds a dark <source> and a light <img>; show the one that matches.
        document.querySelectorAll('picture').forEach(pic => {
            const source = pic.querySelector('source'), img = pic.querySelector('img');
            if (!source || !img) return;
            source.media = 'not all';
            img.dataset.light ??= img.getAttribute('src');
            img.src = theme === 'dark' ? source.srcset : img.dataset.light;
        });
        document.querySelectorAll('.theme').forEach(b => b.setAttribute('aria-pressed', theme === 'dark'));
    };
    apply(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    // Another tab or the embedded demo changed the theme: follow it
    addEventListener('storage', e => {
        if (e.key === 'theme' && e.newValue) { apply(e.newValue); dispatchEvent(new Event('themechange')); }
    });
    document.addEventListener('DOMContentLoaded', () => {
        apply(root.dataset.theme);
        document.querySelectorAll('.theme').forEach(b => b.addEventListener('click', () => {
            const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme', next);
            apply(next);
            dispatchEvent(new Event('themechange'));
        }));
        document.querySelectorAll('pre:not(.hero-code):not(#output)').forEach(pre => {
            const text = pre.textContent.trim();
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'copy';
            button.textContent = 'Copy';
            button.addEventListener('click', async () => {
                try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
                catch { button.textContent = 'Press Ctrl+C'; getSelection().selectAllChildren(pre.querySelector('code') ?? pre); }
                setTimeout(() => { button.textContent = 'Copy'; }, 1600);
            });
            pre.append(button);
        });
    });
})();
