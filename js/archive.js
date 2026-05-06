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
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\b(resourcepack|plugin|build|backup|snapshot|legacy)\b/gi, '')
        .replace(/\b\d{4}-\d{2}-\d{2}(?: \d{2} \d{2} \d{2})?\b/g, '')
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

    if (mb >= 500) return { text: 'huge', tone: 'danger' };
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

function getArchiveBadges(item, label, isNewest = false) {
    return [
        { text: label, tone: 'neutral' },
        isNewest ? { text: 'newest', tone: 'accent' } : null,
        getFreshBadge(item.updatedAt),
        getSizeBadge(item.sizeBytes)
    ];
}

function buildArchiveCard(item, label, isNewest = false) {
    const rawTitle = item.title ?? item.id ?? 'unknown artifact';
    const title = escapeHtml(formatTitle(rawTitle));
    const version = escapeHtml(item.version ?? '--');
    const updatedAt = escapeHtml(item.updatedAt ?? '--');
    const notes = escapeHtml(item.notes ?? 'no notes');
    const file = item.file ?? '#';
    const fileName = escapeHtml((item.file ?? '').split('/').pop() || '--');
    const size = formatBytes(item.sizeBytes);

    return `
        <article class="node-card">
             <div class="node-card__header">
                <span class="node-card__status is-mounted"></span>
            </div>

            ${buildBadgeHtml(getArchiveBadges(item, label, isNewest))}
            <h3 class="node-card__title">${title}</h3>
            <p class="node-card__text">${notes}</p>

            <div class="node-card__meta">file: ${fileName}</div>
            <div class="node-card__meta">version: ${version}</div>
            <div class="node-card__meta">updated: ${updatedAt}</div>
            <div class="node-card__meta">size: ${size}</div>

            <div style="margin-top: 1rem;">
                <a class="btn" href="${file}" download>download</a>
            </div>
        </article>
    `;
}

function renderArchiveSection(container, items, label, emptyText) {
    if (!container) return;

    if (!Array.isArray(items) || items.length === 0) {
        container.innerHTML = `
            <article class="node-card">
                <h3 class="node-card__title">archive empty</h3>
                <p class="node-card__text">${escapeHtml(emptyText)}</p>
                <div class="node-card__meta">state: empty</div>
            </article>
        `;
        return;
    }

    const newestKey = getNewestItemKey(items);

    container.innerHTML = items
        .map((item) => {
            const itemKey = item.url ?? item.fileName ?? item.name ?? null;
            return buildArchiveCard(item, label, itemKey === newestKey);
        })
        .join('');
}

function applyArchiveStatus(element, value) {
    if (!element) return;

    element.classList.remove('is-mounted', 'is-warning', 'is-error');

    const normalized = String(value ?? '').toLowerCase();

    if (normalized === 'mounted') element.classList.add('is-mounted');
    if (normalized === 'warning') element.classList.add('is-warning');
    if (normalized === 'error' || normalized === 'offline') element.classList.add('is-error');

    element.textContent = value ?? 'unknown';
}

function initArchivePage() {
    const statusEl = document.getElementById('archive-node-status');
    const projectCountEl = document.getElementById('archive-project-count');
    const backupCountEl = document.getElementById('archive-backup-count');
    const legacyCountEl = document.getElementById('archive-legacy-count');
    const lastUpdateEl = document.getElementById('archive-last-update');
    const summaryEl = document.getElementById('archive-summary');

    const projectsEl = document.getElementById('archive-projects-list');
    const backupsEl = document.getElementById('archive-backups-list');
    const legacyEl = document.getElementById('archive-legacy-list');

    fetch('/data/archive.json', { cache: 'no-store' })
        .then((response) => {
            if (!response.ok) throw new Error('Failed to load archive.json');
            return response.json();
        })
        .then((data) => {
            const projects = Array.isArray(data.projects) ? data.projects : [];
            const backups = Array.isArray(data.backups) ? data.backups : [];
            const legacy = Array.isArray(data.legacy) ? data.legacy : [];

            applyArchiveStatus(statusEl, data.node ?? 'mounted');

            if (projectCountEl) projectCountEl.textContent = String(projects.length);
            if (backupCountEl) backupCountEl.textContent = String(backups.length);
            if (legacyCountEl) legacyCountEl.textContent = String(legacy.length);
            if (lastUpdateEl) lastUpdateEl.textContent = data.lastUpdate ?? '--';
            if (summaryEl) summaryEl.textContent = data.summary ?? 'cold storage for preserved project artifacts';

            renderArchiveSection(
                projectsEl,
                projects,
                'project',
                'no project snapshots are indexed yet'
            );

            renderArchiveSection(
                backupsEl,
                backups,
                'backup',
                'no backup archives are indexed yet'
            );

            renderArchiveSection(
                legacyEl,
                legacy,
                'legacy',
                'no legacy builds are indexed yet'
            );
        })
        .catch((error) => {
            console.error('archive page load failed:', error);

            applyArchiveStatus(statusEl, 'error');

            if (projectCountEl) projectCountEl.textContent = '--';
            if (backupCountEl) backupCountEl.textContent = '--';
            if (legacyCountEl) legacyCountEl.textContent = '--';
            if (lastUpdateEl) lastUpdateEl.textContent = '--';
            if (summaryEl) summaryEl.textContent = 'failed to load archive index';

            renderArchiveSection(projectsEl, [], 'project', 'no project snapshots are indexed yet');
            renderArchiveSection(backupsEl, [], 'backup', 'no backup archives are indexed yet');
            renderArchiveSection(legacyEl, [], 'legacy', 'no legacy builds are indexed yet');
        });
}