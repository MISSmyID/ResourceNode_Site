function formatBytes(bytes) {
    if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return '--';

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
    }

    return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function formatTitle(raw) {
    const value = String(raw ?? '').trim();

    if (!value) return 'unknown artifact';

    return value
        .replace(/\.[^.]+$/, '') // убрать расширение, если вдруг попало
        .replace(/[_-]+/g, ' ') // _ и - -> пробел
        .replace(/\b(resourcepack|plugin|build|backup|snapshot|legacy)\b/gi, '')
        .replace(/\b\d{4}-\d{2}-\d{2}(?: \d{2} \d{2} \d{2})?\b/g, '') // убрать дату/дату+время
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, c => c.toUpperCase());
}

function parseDateTime(value) {
    if (!value) return null;
    const normalized = String(value).trim().replace(' ', 'T');
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

function getFreshBadge(updatedAt) {
    const date = parseDateTime(updatedAt);
    if (!date) return null;

    const diffMs = Date.now() - date.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays <= 3) return { text: 'fresh', tone: 'fresh' };
    if (diffDays <= 14) return { text: 'recent', tone: 'recent' };
    return null;
}

function getSizeBadge(sizeBytes) {
    if (typeof sizeBytes !== 'number' || Number.isNaN(sizeBytes) || sizeBytes < 0) return null;

    const mb = sizeBytes / (1024 * 1024);

    if (mb >= 100) return { text: 'large', tone: 'warn' };
    if (mb >= 10) return { text: 'medium', tone: 'neutral' };
    return { text: 'small', tone: 'ok' };
}

function buildBadgeHtml(badges) {
    const safeBadges = Array.isArray(badges) ? badges.filter(Boolean) : [];

    if (safeBadges.length === 0) return '';

    return `
        <div class="node-card__badges">
            ${safeBadges.map((badge) => `
                <span class="node-badge node-badge--${escapeHtml(badge.tone ?? 'neutral')}">
                    ${escapeHtml(badge.text ?? '--')}
                </span>
            `).join('')}
        </div>
    `;
}

function getStageBadge(stage) {
    const normalized = String(stage ?? '').toLowerCase();

    if (normalized === 'release' || normalized === 'stable') {
        return { text: 'release', tone: 'ok' };
    }

    if (normalized === 'beta') {
        return { text: 'beta', tone: 'warn' };
    }

    if (normalized === 'alpha') {
        return { text: 'alpha', tone: 'danger' };
    }

    if (normalized === 'dev') {
        return { text: 'dev', tone: 'danger' };
    }

    return { text: 'unknown', tone: 'neutral' };
}

function getMinecraftBadges(item, type, isNewest = false) {
    return [
        { text: type === 'plugin' ? 'build' : 'pack', tone: 'neutral' },
        isNewest ? { text: 'newest', tone: 'accent' } : null,
        type === 'plugin' ? getStageBadge(item.stage) : null,
        getFreshBadge(item.updatedAt),
        getSizeBadge(item.sizeBytes)
    ];
}

function getNewestItemKey(items) {
    if (!Array.isArray(items) || items.length === 0) return null;

    let newestItem = null;
    let newestTime = -Infinity;

    for (const item of items) {
        const date = parseDateTime(item?.updatedAt);
        const time = date ? date.getTime() : -Infinity;

        if (time > newestTime) {
            newestTime = time;
            newestItem = item;
        }
    }

    if (!newestItem) return null;
    return newestItem.url ?? newestItem.fileName ?? newestItem.name ?? null;
}

function buildArtifactCard(item, type, isNewest = false) {
    const rawTitle = item.title ?? item.id ?? 'unknown artifact';
    const title = escapeHtml(formatTitle(rawTitle));
    const version = escapeHtml(item.version ?? '--');
    const updatedAt = escapeHtml(item.updatedAt ?? '--');
    const notes = escapeHtml(item.notes ?? 'no notes');
    const fileName = escapeHtml((item.file ?? '').split('/').pop() || '--');
    const file = item.file ?? '#';
    const size = formatBytes(item.sizeBytes);
    const extra =
        type === 'plugin'
            ? `stage: ${escapeHtml(item.stage ?? 'unknown')}`
            : `sha1: ${escapeHtml(item.sha1 ?? '--')}`;

    return `
        <article class="node-card">
            <div class="node-card__header">
                <span class="node-card__status ${type === 'plugin' ? 'is-dev' : 'is-mounted'}"></span>
            </div>

            ${buildBadgeHtml(getMinecraftBadges(item, type, isNewest))}
            <h3 class="node-card__title section-glitch" data-text="${title}">${title}</h3>

            <p class="node-card__text">${notes}</p>

            <div class="node-card__meta">file: ${fileName}</div>
            <div class="node-card__meta">version: ${version}</div>
            <div class="node-card__meta">${extra}</div>
            <div class="node-card__meta">updated: ${updatedAt}</div>
            <div class="node-card__meta">size: ${size}</div>

            <div style="margin-top: 1rem;">
                <a class="btn" href="${file}" download>download</a>
            </div>
        </article>
    `;
}

function renderArtifactList(container, items, type) {
    if (!container) return;

    if (!Array.isArray(items) || items.length === 0) {
        container.innerHTML = `
            <article class="node-card">
                <h3 class="node-card__title">no artifacts indexed</h3>
                <p class="node-card__text">
                    this section is online, but no ${type === 'plugin' ? 'plugin builds' : 'resource packs'} are registered yet
                </p>
                <div class="node-card__meta">state: empty</div>
            </article>
        `;
        return;
    }

    const newestKey = getNewestItemKey(items);

    container.innerHTML = items
        .map((item) => {
            const itemKey = item.url ?? item.fileName ?? item.name ?? null;
            return buildArtifactCard(item, type, itemKey === newestKey);
        })
        .join('');
}

function applyMinecraftNodeStatus(element, value) {
    if (!element) return;

    element.classList.remove('is-online', 'is-warning', 'is-error');

    const normalized = String(value ?? '').toLowerCase();

    if (normalized === 'online') element.classList.add('is-online');
    if (normalized === 'warning') element.classList.add('is-warning');
    if (normalized === 'error' || normalized === 'offline') element.classList.add('is-error');

    element.textContent = value ?? 'unknown';
}

function initMinecraftNode() {
    const statusEl = document.getElementById('mc-node-status');
    const packCountEl = document.getElementById('mc-pack-count');
    const buildCountEl = document.getElementById('mc-build-count');
    const lastUpdateEl = document.getElementById('mc-last-update');
    const summaryEl = document.getElementById('mc-summary');
    const packsListEl = document.getElementById('mc-packs-list');
    const buildsListEl = document.getElementById('mc-builds-list');

    fetch('/data/minecraft.json', { cache: 'no-store' })
        .then((response) => {
            if (!response.ok) {
                throw new Error('Failed to load minecraft.json');
            }

            return response.json();
        })
        .then((data) => {
            applyMinecraftNodeStatus(statusEl, data.node ?? 'online');

            const packs = Array.isArray(data.resourcepacks) ? data.resourcepacks : [];
            const builds = Array.isArray(data.plugins) ? data.plugins : [];

            if (packCountEl) packCountEl.textContent = String(packs.length);
            if (buildCountEl) buildCountEl.textContent = String(builds.length);
            if (lastUpdateEl) lastUpdateEl.textContent = data.lastUpdate ?? '--';
            if (summaryEl && data.summary) summaryEl.textContent = data.summary;

            renderArtifactList(packsListEl, packs, 'pack');
            renderArtifactList(buildsListEl, builds, 'plugin');
        })
        .catch((error) => {
            console.error('minecraft node load failed:', error);

            applyMinecraftNodeStatus(statusEl, 'error');

            if (packCountEl) packCountEl.textContent = '--';
            if (buildCountEl) buildCountEl.textContent = '--';
            if (lastUpdateEl) lastUpdateEl.textContent = '--';
            if (summaryEl) summaryEl.textContent = 'failed to load minecraft archive index';

            renderArtifactList(packsListEl, [], 'pack');
            renderArtifactList(buildsListEl, [], 'plugin');
        });
}