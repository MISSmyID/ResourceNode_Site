const THEMES = ['theme-mint', 'theme-night', 'theme-amber', 'theme-alert', 'theme-purple', 'theme-monokai', 'theme-dracula'];

function setTheme(themeName) {
    document.body.classList.remove(...THEMES);

    if (themeName !== 'theme-mint') {
        document.body.classList.add(themeName);
    }

    localStorage.setItem('resource-node-theme', themeName);

    document.querySelectorAll('.theme-switcher button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.theme === themeName);
    });
}

function loadTheme() {
    const saved = localStorage.getItem('resource-node-theme') || 'theme-mint';
    setTheme(saved);
}

function initThemeSwitcher() {
    loadTheme();

    document.querySelectorAll('.theme-switcher [data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
            setTheme(btn.dataset.theme);
        });
    });
}