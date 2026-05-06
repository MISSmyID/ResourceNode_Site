let statusState = {
    uptimeSeconds: null,
    serverTimeMs: null,
    tickTimer: null,
    lastLogSignature: ''
};

function applyStatusClass(element, type, value) {
    if (!element) return;

    const classesToRemove = [
        'is-online',
        'is-mounted',
        'is-stable',
        'is-warning',
        'is-error',
        'is-offline',
        'is-metric-good',
        'is-metric-warn',
        'is-metric-bad'
    ];

    element.classList.remove(...classesToRemove);

    if (!value) return;

    const normalized = String(value).toLowerCase();

    if (type === 'node') {
        if (normalized === 'online') element.classList.add('is-online');
        if (normalized === 'offline') element.classList.add('is-offline');
    }

    if (type === 'archive') {
        if (normalized === 'mounted') element.classList.add('is-mounted');
        if (normalized === 'unavailable') element.classList.add('is-warning');
    }

    if (type === 'signal') {
        if (normalized === 'stable') element.classList.add('is-stable');
        if (normalized === 'warning') element.classList.add('is-warning');
        if (normalized === 'error') element.classList.add('is-error');
    }
}

function formatUptime(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

function formatServerTime(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function parseServerDate(value) {
    if (!value) return null;

    const normalized = String(value).replace(' ', 'T');
    const date = new Date(normalized);

    return Number.isNaN(date.getTime()) ? null : date;
}

function formatPercent(value) {
    if (typeof value !== 'number' || Number.isNaN(value)) return '--';
    return `${value.toFixed(1)}%`;
}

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

function getMetricLevel(percent) {
    if (typeof percent !== 'number' || Number.isNaN(percent)) return '';
    if (percent >= 90) return 'bad';
    if (percent >= 75) return 'warn';
    return 'good';
}

function applyMetricClass(element, percent) {
    if (!element) return;

    element.classList.remove(
        'is-warning',
        'is-error',
        'is-metric-good',
        'is-metric-warn',
        'is-metric-bad'
    );

    const level = getMetricLevel(percent);

    if (level === 'good') element.classList.add('is-metric-good');
    if (level === 'warn') element.classList.add('is-warning', 'is-metric-warn');
    if (level === 'bad') element.classList.add('is-error', 'is-metric-bad');
}

function renderLiveStatus() {
    const uptimeEl = document.getElementById('status-uptime');
    const serverTimeEl = document.getElementById('status-server-time');

    if (uptimeEl && typeof statusState.uptimeSeconds === 'number') {
        uptimeEl.textContent = formatUptime(statusState.uptimeSeconds);
    }

    if (serverTimeEl && typeof statusState.serverTimeMs === 'number') {
        serverTimeEl.textContent = formatServerTime(new Date(statusState.serverTimeMs));
    }
}

function startStatusTick() {
    if (statusState.tickTimer) {
        clearInterval(statusState.tickTimer);
    }

    statusState.tickTimer = setInterval(() => {
        if (typeof statusState.uptimeSeconds === 'number') {
            statusState.uptimeSeconds += 1;
        }

        if (typeof statusState.serverTimeMs === 'number') {
            statusState.serverTimeMs += 1000;
        }

        renderLiveStatus();
    }, 1000);
}

function animateNewLogEntries(logStreamEl) {
    const entries = logStreamEl.querySelectorAll('.log-entry');

    entries.forEach((entry, index) => {
        entry.classList.remove('is-entering');

        if (index < 6) {
            void entry.offsetWidth;
            entry.classList.add('is-entering');
        }
    });
}

function renderLogEntries(logStreamEl, entries, animate = false) {
    if (!logStreamEl) return;

    if (!entries || entries.length === 0) {
        logStreamEl.innerHTML = `
            <div class="log-entry log-entry--info">
                <div class="log-entry__meta">
                    <span class="log-entry__time">--:--:--</span>
                </div>
                <div class="log-entry__path-row">
                    <span class="log-chip log-chip--path">log stream is empty</span>
                </div>
            </div>
        `;
        return;
    }

    const safeEntries = entries.slice(0, 8);

    logStreamEl.innerHTML = safeEntries.map((entry) => {
        const level = escapeHtml(entry.level ?? 'info');
        const time = escapeHtml(entry.time ?? '--:--:--');
        const type = escapeHtml(formatLogType(entry.type));
        const ip = escapeHtml(entry.ip ?? '--');
        const method = escapeHtml(entry.method ?? '');
        const path = escapeHtml(entry.path ?? '/');
        const fullPath = escapeHtml(entry.path ?? '/');
        const status = entry.status != null ? escapeHtml(entry.status) : '--';
        const showMethod = shouldShowMethod(entry.method);

        return `
            <div class="log-entry log-entry--${level}">
                <div class="log-entry__meta">
                    <span class="log-entry__time">${time}</span>
                    <span class="log-chip log-chip--type">${type}</span>
                    <span class="log-chip log-chip--ip">${ip}</span>
                    ${showMethod ? `<span class="log-chip log-chip--method">${method}</span>` : ''}
                    <span class="log-chip log-chip--status">${status}</span>
                </div>
                <div class="log-entry__path-row">
                    <span class="log-chip log-chip--path" title="${fullPath}">${path}</span>
                </div>
            </div>
        `;
    }).join('');

    if (animate) {
        animateNewLogEntries(logStreamEl);
    }
}

function shouldShowMethod(method) {
    return String(method ?? '').toUpperCase() !== 'GET';
}

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function formatLogType(type) {
    const normalized = String(type ?? '').toLowerCase();

    if (normalized === 'archive') return 'ARCHIVE';
    if (normalized === 'minecraft') return 'MINECRAFT';
    if (normalized === 'auth') return 'AUTH';
    if (normalized === 'missing') return 'MISSING';
    if (normalized === 'server') return 'SERVER';
    if (normalized === 'probe') return 'PROBE';
    return 'ACCESS';
}

function initStatusData() {
    const nodeEl = document.getElementById('status-node');
    const archiveEl = document.getElementById('status-archive');
    const signalEl = document.getElementById('status-signal');
    const uptimeEl = document.getElementById('status-uptime');
    const cpuEl = document.getElementById('status-cpu');
    const ramEl = document.getElementById('status-ram');
    const diskEl = document.getElementById('status-disk');
    const lastUpdateEl = document.getElementById('status-last-update');
    const serverTimeEl = document.getElementById('status-server-time');
    const logStreamEl = document.getElementById('log-stream');

    async function loadStatus() {
        try {
            const response = await fetch('/data/status.json', { cache: 'no-store' });
            if (!response.ok) throw new Error('Failed to load status.json');

            const data = await response.json();

            if (nodeEl) {
                nodeEl.textContent = data.node ?? 'unknown';
                applyStatusClass(nodeEl, 'node', data.node);
            }

            if (archiveEl) {
                archiveEl.textContent = data.archive ?? 'unknown';
                applyStatusClass(archiveEl, 'archive', data.archive);
            }

            if (signalEl) {
                signalEl.textContent = data.signal ?? 'unknown';
                applyStatusClass(signalEl, 'signal', data.signal);
            }

            if (lastUpdateEl) {
                lastUpdateEl.textContent = data.lastUpdate ?? 'unknown';
            }

            if (typeof data.uptimeSeconds === 'number') {
                statusState.uptimeSeconds = data.uptimeSeconds;
            } else if (uptimeEl) {
                uptimeEl.textContent = data.uptime ?? 'unknown';
            }

            const parsedServerTime = parseServerDate(data.serverTime);
            if (parsedServerTime) {
                statusState.serverTimeMs = parsedServerTime.getTime();
            } else if (serverTimeEl) {
                serverTimeEl.textContent = '--';
            }

            const cpuPercent = data.metrics?.cpu?.percent;
            const ramUsedPercent = data.metrics?.memory?.usedPercent;
            const ramUsedBytes = data.metrics?.memory?.usedBytes;
            const ramTotalBytes = data.metrics?.memory?.totalBytes;
            const diskUsedPercent = data.metrics?.disk?.usedPercent;
            const diskUsedBytes = data.metrics?.disk?.usedBytes;
            const diskTotalBytes = data.metrics?.disk?.totalBytes;

            if (cpuEl) {
                cpuEl.textContent = formatPercent(cpuPercent);
                applyMetricClass(cpuEl, cpuPercent);
            }

            if (ramEl) {
                if (
                    typeof ramUsedPercent === 'number' &&
                    typeof ramUsedBytes === 'number' &&
                    typeof ramTotalBytes === 'number'
                ) {
                    ramEl.textContent = `${formatPercent(ramUsedPercent)} (${formatBytes(ramUsedBytes)} / ${formatBytes(ramTotalBytes)})`;
                } else {
                    ramEl.textContent = '--';
                }

                applyMetricClass(ramEl, ramUsedPercent);
            }

            if (diskEl) {
                if (
                    typeof diskUsedPercent === 'number' &&
                    typeof diskUsedBytes === 'number' &&
                    typeof diskTotalBytes === 'number'
                ) {
                    diskEl.textContent = `${formatPercent(diskUsedPercent)} (${formatBytes(diskUsedBytes)} / ${formatBytes(diskTotalBytes)})`;
                } else {
                    diskEl.textContent = '--';
                }

                applyMetricClass(diskEl, diskUsedPercent);
            }

            renderLiveStatus();
        } catch (error) {
            console.error('loadStatus failed:', error);

            if (nodeEl) nodeEl.textContent = 'unavailable';
            if (archiveEl) archiveEl.textContent = 'unavailable';
            if (signalEl) signalEl.textContent = 'error';
            if (uptimeEl) uptimeEl.textContent = '--';
            if (cpuEl) cpuEl.textContent = '--';
            if (ramEl) ramEl.textContent = '--';
            if (diskEl) diskEl.textContent = '--';
            if (lastUpdateEl) lastUpdateEl.textContent = '--';
            if (serverTimeEl) serverTimeEl.textContent = '--';
        }
    }

    async function loadLog() {
        try {
            const response = await fetch('/data/log.json', { cache: 'no-store' });
            if (!response.ok) throw new Error('Failed to load log.json');

            const data = await response.json();
            const entries = Array.isArray(data.entries) ? data.entries : [];
            const signature = JSON.stringify(entries);

            if (signature !== statusState.lastLogSignature) {
                const shouldAnimate = statusState.lastLogSignature !== '';
                statusState.lastLogSignature = signature;
                renderLogEntries(logStreamEl, entries, shouldAnimate);
            }
        } catch (error) {
            console.error('loadLog failed:', error);

            if (!logStreamEl) return;

            logStreamEl.innerHTML = `
                <div class="log-entry log-entry--error">
                    <span class="log-entry__time">--:--:--</span>
                    <span class="log-entry__text">failed to load log stream</span>
                </div>
            `;
        }
    }

    loadStatus();
    loadLog();
    startStatusTick();

    setInterval(loadStatus, 30000);
    setInterval(loadLog, 5000);
}