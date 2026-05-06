function initLogoutButton() {
    const btn = document.getElementById('logout-btn');
    if (!btn) return;

    const path = window.location.pathname;
    const isArchivePage = path === '/archive' || path.startsWith('/archive/');

    btn.hidden = !isArchivePage;
}

function initHorizontalCardScroll() {
    document.querySelectorAll('.nodes-grid--scroll').forEach((track) => {
        let target = track.scrollLeft;
        let raf = null;

        let isPointerDown = false;
        let dragStarted = false;
        let suppressClick = false;
        let startX = 0;
        let startScrollLeft = 0;

        const SCROLL_SPEED = 2.0;
        const SCROLL_EASING = 0.08;
        const DRAG_THRESHOLD = 6;

        const animate = () => {
            const delta = target - track.scrollLeft;
            track.scrollLeft += delta * SCROLL_EASING;

            if (Math.abs(delta) > 0.5) {
                raf = requestAnimationFrame(animate);
            } else {
                track.scrollLeft = target;
                raf = null;
            }
        };

        const clampTarget = () => {
            const maxScroll = track.scrollWidth - track.clientWidth;
            target = Math.max(0, Math.min(target, maxScroll));
        };

        track.addEventListener('wheel', (event) => {
            const canScrollHorizontally = track.scrollWidth > track.clientWidth;

            if (!event.shiftKey || !canScrollHorizontally || event.ctrlKey) {
                return;
            }

            event.preventDefault();

            const inputDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY)
                ? event.deltaX
                : event.deltaY;

            target += inputDelta * SCROLL_SPEED;
            clampTarget();

            if (!raf) {
                raf = requestAnimationFrame(animate);
            }
        }, { passive: false });

        track.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;

            isPointerDown = true;
            dragStarted = false;
            suppressClick = false;
            startX = event.clientX;
            startScrollLeft = track.scrollLeft;
            target = track.scrollLeft;

            track.classList.add('is-dragging');
        });

        track.addEventListener('pointermove', (event) => {
            if (!isPointerDown) return;

            const dx = event.clientX - startX;

            if (!dragStarted && Math.abs(dx) >= DRAG_THRESHOLD) {
                dragStarted = true;
                suppressClick = true;
            }

            if (!dragStarted) return;

            event.preventDefault();

            const nextScrollLeft = startScrollLeft - dx;
            const maxScroll = track.scrollWidth - track.clientWidth;
            const clamped = Math.max(0, Math.min(nextScrollLeft, maxScroll));

            track.scrollLeft = clamped;
            target = clamped;
        });

        const endDrag = () => {
            if (!isPointerDown) return;

            isPointerDown = false;
            dragStarted = false;
            track.classList.remove('is-dragging');

            if (suppressClick) {
                requestAnimationFrame(() => {
                    suppressClick = false;
                });
            }
        };

        track.addEventListener('pointerup', endDrag);
        track.addEventListener('pointercancel', endDrag);

        track.addEventListener('click', (event) => {
            if (!suppressClick) return;

            event.preventDefault();
            event.stopPropagation();
        }, true);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof initThemeSwitcher === 'function') initThemeSwitcher();
    if (typeof initEye === 'function') initEye();
    if (typeof initStatusData === 'function') initStatusData();
    if (typeof initMinecraftNode === 'function') initMinecraftNode();
    if (typeof initArchivePage === 'function') initArchivePage();
    
    initLogoutButton();
    initHorizontalCardScroll();
});