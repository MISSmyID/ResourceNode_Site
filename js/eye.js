function initEye() {
    const dom = {
        eyeDock: document.querySelector('.eye-dock'),
        eyeWrapper: document.querySelector('.eye-wrapper'),
        downloadButton: document.getElementById('downloadBtn'),
        nodeLinks: document.querySelectorAll('.node-card__link'),
        heroButtons: document.querySelectorAll('.hero__action, .btn'),
        heroTitle: document.querySelector('.hero__title, .section-heading__title'),

        flashOverlay: document.getElementById('flash'),
        glitchOverlay: document.querySelector('.glitch-overlay'),

        eyeScene: document.querySelector('.eye-scene'),
        eyeClipShape: document.getElementById('eyeClipShape'),
        eyeFill: document.getElementById('eyeFill'),
        iris: document.getElementById('iris'),
        pupil: document.getElementById('pupil'),
        highlight: document.getElementById('highlight'),
        lidTop: document.getElementById('lidTop'),
        lidBottom: document.getElementById('lidBottom')
    };
    const isNodePage = document.body.classList.contains('node-page') || !!document.querySelector('.node-page');
    const isOperatorPage = document.body.classList.contains('page-operator');
    if (
        !dom.eyeDock ||
        !dom.eyeWrapper ||
        !dom.eyeScene ||
        !dom.eyeClipShape ||
        !dom.eyeFill ||
        !dom.iris ||
        !dom.pupil ||
        !dom.highlight ||
        !dom.lidTop ||
        !dom.lidBottom ||
        !dom.flashOverlay ||
        !dom.glitchOverlay
    ) {
        return;
    }

    const EYE_CONFIG = {
        motion: {
            followLerp: 0.18,
            lidLerp: 0.16,
            maxMove: 22,
            irisFollowFactor: 0.45
        },

        blink: {
            minDelay: 5000,
            maxDelay: 9000,
            speed: 0.01
        },

        breathe: {
            speed: 0.002,
            amount: 5,
            bottomFactor: 0.6
        },

        microSaccade: {
            minDelay: 20,
            maxDelay: 80,
            xRange: 6,
            yRange: 4,
            strength: 0.02
        },

        shock: {
            decay: 0.82,
            x: 10,
            y: 6
        },

        glow: {
            base: 4,
            pulse: 1.5,
            speed: 0.003
        },

        pupil: {
            idle: 14,
            focus: 16,
            active: 10,
            dynamicFactor: 0.15,
            min: 3
        },

        idleOrbit: {
            x: 80,
            x2: 30,
            y: 40,
            speed: 0.0008
        },

        lids: {
            boot: {
                top: 50,
                bottom: 50
            },
            idle: {
                top: 155,
                bottom: -25
            },
            focus: {
                top: 170,
                bottom: -40
            },
            active: {
                top: 190,
                bottom: -60
            },
            blinkClosed: {
                top: 70,
                bottom: 70
            }
        },

        boot: {
            unlockDelayMs: 1600,
            materializeDurationMs: 820
        },

        dock: {
            scrollDistance: 320,
            leftOffset: 10,
            targetViewportY: 0.2,
            scale: 0.5,
            titleAnchor: 'center',
            titleOffsetY: -100,
            
            followAfterDockFactor: 0.02
        }
    };

    const state = {
        targetElement: null,

        lastMouseX: window.innerWidth / 2,
        lastMouseY: window.innerHeight / 2,
        idleFrames: 0,

        currentX: 0,
        currentY: 0,
        targetX: 0,
        targetY: 0,

        currentTopY: EYE_CONFIG.lids.idle.top,
        currentBottomY: EYE_CONFIG.lids.idle.bottom,
        targetTopY: EYE_CONFIG.lids.idle.top,
        targetBottomY: EYE_CONFIG.lids.idle.bottom,

        isBlinking: false,
        blinkProgress: 0,

        microSaccadeX: 0,
        microSaccadeY: 0,
        microTimer: 0,

        bootFinished: false,
        bootExitStartedAt: 0,
        bootExitDurationMs: 420,
        bootStartedAt: 0,
        materializeFinished: false,
        shockPower: 0,
        glitchPower: 0,
        teleporting: false,
        teleportPhase: 'idle',
        teleportStartedAt: 0,
        teleportDurationOut: 140,
        teleportDurationIn: 220,
        teleportFromTopY: 0,
        teleportFromBottomY: 0,
        teleportToTopY: 0,
        teleportToBottomY: 0,
        teleportTargetAnchor: null
    };

    let setDockAnchor = null;
    let getDockAnchorPosition = null;
    function isFocused() {
        return dom.eyeWrapper.classList.contains('focus');
    }

    function isActive() {
        return dom.eyeWrapper.classList.contains('active');
    }

    function getEyeMode() {
        if (isActive()) return 'active';
        if (isFocused()) return 'focus';
        return 'idle';
    }

    function getBaseLidPose() {
        const mode = getEyeMode();
        return EYE_CONFIG.lids[mode];
    }

    function setMousePosition(clientX, clientY) {
        state.lastMouseX = clientX;
        state.lastMouseY = clientY;
        state.idleFrames = 0;
    }

    function activateFocus(targetElement) {
        state.targetElement = targetElement;
        dom.eyeWrapper.classList.add('focus');
    }

    function deactivateFocus() {
        state.targetElement = null;
        dom.eyeWrapper.classList.remove('focus');
    }

    function pulseActiveState() {
        dom.eyeWrapper.classList.add('active');
        dom.flashOverlay.classList.add('active');
        state.shockPower = 1;

        setTimeout(() => {
            dom.eyeWrapper.classList.remove('active');
            dom.flashOverlay.classList.remove('active');
        }, 260);
    }

    function triggerGlitch(power) {
        if (state.glitchPower < power) {
            state.glitchPower = power;
        }
    }

    function triggerBlink() {
        if (state.isBlinking) return;
        state.isBlinking = true;
        state.blinkProgress = 0;
    }

    function scheduleBlink() {
        const delay =
            EYE_CONFIG.blink.minDelay
            + Math.random() * (EYE_CONFIG.blink.maxDelay - EYE_CONFIG.blink.minDelay);

        setTimeout(() => {
            if (!isActive() && !isFocused()) {
                triggerBlink();
            }

            scheduleBlink();
        }, delay);
    }

    function getEyeCenter() {
        const rect = dom.eyeWrapper.getBoundingClientRect();

        return {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
        };
    }

    function getLookTarget() {
        const eyeCenter = getEyeCenter();

        if (state.targetElement) {
            const rect = state.targetElement.getBoundingClientRect();

            return {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                eyeCenter
            };
        }

        if (state.idleFrames > 120) {
            const time = Date.now() * EYE_CONFIG.idleOrbit.speed;

            return {
                x:
                    eyeCenter.x
                    + Math.cos(time) * EYE_CONFIG.idleOrbit.x
                    + Math.sin(time * 2) * EYE_CONFIG.idleOrbit.x2,
                y:
                    eyeCenter.y
                    + Math.sin(time * 1.4) * EYE_CONFIG.idleOrbit.y,
                eyeCenter
            };
        }

        return {
            x: state.lastMouseX,
            y: state.lastMouseY,
            eyeCenter
        };
    }
    function buildTeleportShape(progress) {
        const cx = 120;
        const cy = 65;

        const openX = Math.max(0.02, progress);
        const openY = Math.max(0, progress);

        const halfWidth = 120 * openX;
        const topLift = 90 * openY;
        const bottomLift = 90 * openY;

        const leftX = cx - halfWidth;
        const rightX = cx + halfWidth;
        const topY = cy - topLift;
        const bottomY = cy + bottomLift;

        return {
            fill: `M${leftX},${cy} Q${cx},${topY} ${rightX},${cy} Q${cx},${bottomY} ${leftX},${cy} Z`,
            lidTop: `M${leftX},${cy} Q${cx},${bottomY} ${rightX},${cy}`,
            lidBottom: `M${leftX},${cy} Q${cx},${topY} ${rightX},${cy}`
        };
    }

    function startTeleport(anchor) {
        if (!getDockAnchorPosition) return;

        const pos = getDockAnchorPosition(anchor);
        const pose = getBaseLidPose();

        state.teleporting = true;
        state.teleportPhase = 'out';
        state.teleportStartedAt = Date.now();

        state.teleportFromTopY = state.currentTopY;
        state.teleportFromBottomY = state.currentBottomY;
        state.teleportToTopY = pose.top;
        state.teleportToBottomY = pose.bottom;

        state.targetTopY = pose.top;
        state.targetBottomY = pose.bottom;

        triggerGlitch(0.25);
        state.shockPower = Math.max(state.shockPower, 0.18);

        setTimeout(() => {
            dom.eyeDock.style.transform =
                `translate3d(${pos.left}px, ${pos.top}px, 0) scale(${pos.scale})`;

            if (setDockAnchor) {
                setDockAnchor(anchor);
            }

            state.teleportPhase = 'in';
            state.teleportStartedAt = Date.now();
        }, state.teleportDurationOut);
    }

function animateTeleportFrame() {
    const now = Date.now();

    if (state.teleportPhase === 'out') {
        const t = clamp((now - state.teleportStartedAt) / state.teleportDurationOut, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const open = 1 - eased;

        const shape = buildTeleportShape(open);

        dom.eyeFill.setAttribute('d', shape.fill);
        dom.eyeClipShape.setAttribute('d', shape.fill);
        dom.lidTop.setAttribute('d', shape.lidTop);
        dom.lidBottom.setAttribute('d', shape.lidBottom);

        dom.iris.style.opacity = String(Math.max(0, 1 - t * 1.4));
        dom.pupil.style.opacity = String(Math.max(0, 1 - t * 1.6));
        dom.highlight.style.opacity = String(Math.max(0, 1 - t * 2));

        if (t >= 1) {
            return;
        }

        return;
    }

    if (state.teleportPhase === 'in') {
        const t = clamp((now - state.teleportStartedAt) / state.teleportDurationIn, 0, 1);
        const eased = easeOutCubic(t);

        const shape = buildTeleportShape(eased);

        dom.eyeFill.setAttribute('d', shape.fill);
        dom.eyeClipShape.setAttribute('d', shape.fill);
        dom.lidTop.setAttribute('d', shape.lidTop);
        dom.lidBottom.setAttribute('d', shape.lidBottom);

        dom.iris.style.opacity = String(clamp((t - 0.18) / 0.25, 0, 1));
        dom.pupil.style.opacity = String(clamp((t - 0.24) / 0.20, 0, 1));
        dom.highlight.style.opacity = String(clamp((t - 0.34) / 0.18, 0, 1));

        if (t >= 1) {
            state.teleporting = false;
            state.teleportPhase = 'idle';

            state.currentTopY = state.teleportToTopY;
            state.currentBottomY = state.teleportToBottomY;
            state.targetTopY = state.teleportToTopY;
            state.targetBottomY = state.teleportToBottomY;

            dom.iris.style.opacity = '1';
            dom.pupil.style.opacity = '1';
            dom.highlight.style.opacity = '1';

            renderFrame();
        }
    }
}

    function updateTargetPosition() {
        const { x: lookX, y: lookY, eyeCenter } = getLookTarget();

        const dx = lookX - eyeCenter.x;
        const dy = lookY - eyeCenter.y;

        const distance = Math.sqrt(dx * dx + dy * dy);
        const maxMove = EYE_CONFIG.motion.maxMove;

        if (distance <= 0) {
            state.targetX = 0;
            state.targetY = 0;
            return;
        }

        const limitedDistance = Math.min(maxMove, distance / 10);

        state.targetX = (dx / distance) * limitedDistance;
        state.targetY = (dy / distance) * limitedDistance;
    }

    function buildEyePath(topY, bottomY) {
        return `M0,65 Q120,${topY.toFixed(2)} 240,65 Q120,${bottomY.toFixed(2)} 0,65 Z`;
    }

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    function easeOutQuart(t) {
        return 1 - Math.pow(1 - t, 4);
    }

    function buildMaterializeShape(openX, openY) {
        const cx = 120;
        const cy = 65;

        const halfWidth = 120 * openX;
        const topLift = 90 * openY;
        const bottomLift = 90 * openY;

        const leftX = cx - halfWidth;
        const rightX = cx + halfWidth;
        const topY = cy - topLift;
        const bottomY = cy + bottomLift;

        return {
            fill: `M${leftX},${cy} Q${cx},${topY} ${rightX},${cy} Q${cx},${bottomY} ${leftX},${cy} Z`,
            lidTop: `M${leftX},${cy} Q${cx},${bottomY} ${rightX},${cy}`,
            lidBottom: `M${leftX},${cy} Q${cx},${topY} ${rightX},${cy}`
        };
    }

    function animateMaterializeBootFrame() {
        if (!state.bootStartedAt) {
            state.bootStartedAt = Date.now();
        }

        const now = Date.now();
        const elapsed = now - state.bootStartedAt;
        const total = EYE_CONFIG.boot.materializeDurationMs;
        const t = clamp(elapsed / total, 0, 1);

        const openX = easeOutQuart(Math.min(t / 0.46, 1));
        const openY = easeOutCubic(Math.max(0, (t - 0.16) / 0.84));

        const shape = buildMaterializeShape(
            Math.max(openX, 0.015),
            Math.max(openY, 0)
        );
        dom.eyeFill.setAttribute('d', shape.fill);
        dom.eyeClipShape.setAttribute('d', shape.fill);
        dom.lidTop.setAttribute('d', shape.lidTop);
        dom.lidBottom.setAttribute('d', shape.lidBottom);

        const irisFade = clamp((t - 0.28) / 0.22, 0, 1);
        const pupilFade = clamp((t - 0.34) / 0.18, 0, 1);
        const highlightFade = clamp((t - 0.42) / 0.18, 0, 1);

        dom.iris.style.opacity = String(irisFade);
        dom.pupil.style.opacity = String(pupilFade);
        dom.highlight.style.opacity = String(highlightFade);

        if (t >= 1) {
            state.materializeFinished = true;
            state.bootFinished = true;

            const idlePose = EYE_CONFIG.lids.idle;

            state.currentTopY = idlePose.top;
            state.currentBottomY = idlePose.bottom;
            state.targetTopY = idlePose.top;
            state.targetBottomY = idlePose.bottom;

            dom.eyeFill.setAttribute('d', buildEyePath(idlePose.top, idlePose.bottom));
            dom.eyeClipShape.setAttribute('d', buildEyePath(idlePose.top, idlePose.bottom));
            dom.lidTop.setAttribute('d', `M0,65 Q120,${idlePose.top} 240,65`);
            dom.lidBottom.setAttribute('d', `M0,65 Q120,${idlePose.bottom} 240,65`);

            dom.iris.style.opacity = '1';
            dom.pupil.style.opacity = '1';
            dom.highlight.style.opacity = '1';
        }
        state.shockPower = 0.8;
    }

    function renderEyeShape() {
        const path = buildEyePath(state.currentTopY, state.currentBottomY);
        dom.eyeFill.setAttribute('d', path);
        dom.eyeClipShape.setAttribute('d', path);
    }

    function renderLids() {
        dom.lidTop.setAttribute('d', `M0,65 Q120,${state.currentTopY.toFixed(2)} 240,65`);
        dom.lidBottom.setAttribute('d', `M0,65 Q120,${state.currentBottomY.toFixed(2)} 240,65`);
    }

    function renderEyeParts() {
        const irisX = 120 + state.currentX * EYE_CONFIG.motion.irisFollowFactor;
        const irisY = 65 + state.currentY * EYE_CONFIG.motion.irisFollowFactor;

        const pupilX = 120 + state.currentX;
        const pupilY = 65 + state.currentY;

        dom.iris.setAttribute('cx', irisX.toFixed(2));
        dom.iris.setAttribute('cy', irisY.toFixed(2));

        dom.pupil.setAttribute('cx', pupilX.toFixed(2));
        dom.pupil.setAttribute('cy', pupilY.toFixed(2));

        dom.highlight.setAttribute('cx', (pupilX - 10).toFixed(2));
        dom.highlight.setAttribute('cy', (pupilY - 10).toFixed(2));
    }

    function renderPupil() {
        const distance = Math.sqrt(state.currentX * state.currentX + state.currentY * state.currentY);

        let baseSize = EYE_CONFIG.pupil.idle;

        if (isActive()) {
            baseSize = EYE_CONFIG.pupil.active;
        } else if (isFocused()) {
            baseSize = EYE_CONFIG.pupil.focus;
        }

        const dynamicSize = baseSize - distance * EYE_CONFIG.pupil.dynamicFactor;
        const finalSize = Math.max(EYE_CONFIG.pupil.min, dynamicSize);

        if (state.glitchPower > 0.2) {
            dom.pupil.setAttribute('r', (Math.random() * 6 + 6).toFixed(2));
            return;
        }

        dom.pupil.setAttribute('r', finalSize.toFixed(2));
    }

    function renderGlow() {
        let glow =
            EYE_CONFIG.glow.base
            + Math.sin(Date.now() * EYE_CONFIG.glow.speed) * EYE_CONFIG.glow.pulse;

        if (state.glitchPower > 0) {
            glow += Math.random() * 6 * state.glitchPower;
        }

        dom.eyeFill.style.filter = `
            drop-shadow(0 0 ${glow}px rgba(59,232,176,0.10))
            drop-shadow(0 0 ${glow * 2}px rgba(59,232,176,0.05))
        `;
    }

    function updateBlinkState() {
        if (!state.isBlinking) {
            return null;
        }

        if (isActive() || isFocused()) {
            state.isBlinking = false;
            state.blinkProgress = 0;
            return null;
        }

        state.blinkProgress += EYE_CONFIG.blink.speed;

        if (state.blinkProgress >= 1) {
            state.blinkProgress = 1;
        }

        const t =
            state.blinkProgress < 0.5
                ? state.blinkProgress * 2
                : 1 - (state.blinkProgress - 0.5) * 2;

        const ease = t * t * (3 - 2 * t);
        const closed = EYE_CONFIG.lids.blinkClosed;
        const idle = EYE_CONFIG.lids.idle;

        let pose;

        if (state.blinkProgress > 0.48 && state.blinkProgress < 0.52) {
            pose = {
                top: closed.top,
                bottom: closed.bottom
            };
        } else {
            pose = {
                top: idle.top + (closed.top - idle.top) * ease,
                bottom: idle.bottom + (closed.bottom - idle.bottom) * ease
            };
        }

        if (state.blinkProgress === 1) {
            state.isBlinking = false;
            state.blinkProgress = 0;
        }

        return pose;
    }

    function updateBaseLidTargets() {
        const blinkPose = updateBlinkState();

        if (blinkPose) {
            state.targetTopY = blinkPose.top;
            state.targetBottomY = blinkPose.bottom;
            return;
        }

        const pose = getBaseLidPose();
        state.targetTopY = pose.top;
        state.targetBottomY = pose.bottom;
    }

    function applyBreathing() {
        const breathe =
            Math.sin(Date.now() * EYE_CONFIG.breathe.speed) * EYE_CONFIG.breathe.amount;

        state.targetTopY += breathe;
        state.targetBottomY -= breathe * EYE_CONFIG.breathe.bottomFactor;
    }

    function applyMicroSaccades() {
        state.microTimer--;

        if (state.microTimer <= 0) {
            state.microTimer =
                EYE_CONFIG.microSaccade.minDelay
                + Math.random() * (EYE_CONFIG.microSaccade.maxDelay - EYE_CONFIG.microSaccade.minDelay);

            state.microSaccadeX = (Math.random() - 0.5) * EYE_CONFIG.microSaccade.xRange;
            state.microSaccadeY = (Math.random() - 0.5) * EYE_CONFIG.microSaccade.yRange;
        }

        state.currentX += state.microSaccadeX * EYE_CONFIG.microSaccade.strength;
        state.currentY += state.microSaccadeY * EYE_CONFIG.microSaccade.strength;
    }

    function applyShock() {
        if (state.shockPower <= 0) {
            return;
        }

        state.shockPower *= EYE_CONFIG.shock.decay;
        state.currentX += (Math.random() - 0.5) * EYE_CONFIG.shock.x * state.shockPower;
        state.currentY += (Math.random() - 0.5) * EYE_CONFIG.shock.y * state.shockPower;
    }

    function applyGlitch() {
        if (state.glitchPower <= 0) {
            dom.glitchOverlay.classList.remove('active');
            dom.glitchOverlay.style.filter = '';
            return;
        }

        state.glitchPower *= 0.88;

        state.currentX += (Math.random() - 0.5) * 20 * state.glitchPower;
        state.currentY += (Math.random() - 0.5) * 12 * state.glitchPower;

        state.currentTopY += (Math.random() - 0.5) * 10 * state.glitchPower;
        state.currentBottomY += (Math.random() - 0.5) * 10 * state.glitchPower;

        state.targetTopY += (Math.random() - 0.5) * 8 * state.glitchPower;
        state.targetBottomY += (Math.random() - 0.5) * 8 * state.glitchPower;

        if (state.glitchPower > 0.25) {
            dom.glitchOverlay.classList.add('active');
        } else {
            dom.glitchOverlay.classList.remove('active');
        }

        if (state.glitchPower > 0.6 && Math.random() < 0.1) {
            dom.glitchOverlay.style.filter = 'brightness(1.4)';
        } else {
            dom.glitchOverlay.style.filter = '';
        }
    }

    function updateMotion() {
        state.currentX += (state.targetX - state.currentX) * EYE_CONFIG.motion.followLerp;
        state.currentY += (state.targetY - state.currentY) * EYE_CONFIG.motion.followLerp;

        state.currentTopY += (state.targetTopY - state.currentTopY) * EYE_CONFIG.motion.lidLerp;
        state.currentBottomY += (state.targetBottomY - state.currentBottomY) * EYE_CONFIG.motion.lidLerp;
    }

    function renderFrame() {
        renderLids();
        renderEyeShape();
        renderEyeParts();
        renderPupil();
    }

    function animateBootFrame() {
        const bootPose = EYE_CONFIG.lids.boot;

        state.currentTopY += (bootPose.top - state.currentTopY) * 0.14;
        state.currentBottomY += (bootPose.bottom - state.currentBottomY) * 0.14;

        renderFrame();
    }

    function animateBootExitFrame() {
        const elapsed = Date.now() - state.bootExitStartedAt;
        const t = clamp(elapsed / state.bootExitDurationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);

        const bootPose = EYE_CONFIG.lids.boot;
        const idlePose = EYE_CONFIG.lids.idle;

        state.targetTopY = lerp(bootPose.top, idlePose.top, ease);
        state.targetBottomY = lerp(bootPose.bottom, idlePose.bottom, ease);

        state.currentTopY += (state.targetTopY - state.currentTopY) * 0.12;
        state.currentBottomY += (state.targetBottomY - state.currentBottomY) * 0.12;

        renderFrame();

        if (t >= 1) {
            state.bootFinished = true;
        }
    }

    function animateFrame() {
        state.idleFrames++;

        if (state.teleporting) {
            animateTeleportFrame();
            requestAnimationFrame(animateFrame);
            return;
        }

        if (!state.materializeFinished) {
            animateMaterializeBootFrame();
            requestAnimationFrame(animateFrame);
            return;
        }

        if (!state.bootFinished) {
            animateBootExitFrame();
            requestAnimationFrame(animateFrame);
            return;
        }

        updateTargetPosition();
        updateMotion();
        updateBaseLidTargets();
        applyBreathing();
        applyMicroSaccades();
        applyShock();
        applyGlitch();
        renderGlow();

        state.currentTopY += (state.targetTopY - state.currentTopY) * EYE_CONFIG.motion.lidLerp;
        state.currentBottomY += (state.targetBottomY - state.currentBottomY) * EYE_CONFIG.motion.lidLerp;

        renderFrame();
        requestAnimationFrame(animateFrame);
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function lerp(start, end, t) {
        return start + (end - start) * t;
    }

    function createEyeDockController() {
        if (!dom.eyeDock || !dom.eyeWrapper) {
            return {
                init() {},
                update() {}
            };
        }

        const stateDock = {
            eyeWidth: 0,
            eyeHeight: 0,
            initialized: false,
            revealed: false,
            currentAnchor: null,
            isNodePage,
            rafScheduled: false
        };

        function measureSize() {
            stateDock.eyeWidth = dom.eyeWrapper.offsetWidth;
            stateDock.eyeHeight = dom.eyeWrapper.offsetHeight;
            stateDock.initialized = true;
        }

        function getAnchors() {
            if (isOperatorPage) {
                const signalAnchor = document.getElementById('operatorSignal');
                return signalAnchor ? [signalAnchor] : [];
            }
            
            if (stateDock.isNodePage) {
                const title = document.querySelector('.section-heading__title');
                return title ? [title] : [];
            }

            return [
                document.querySelector('.hero__title'),
                document.getElementById('active-nodes-title'),
                document.getElementById('system-status-title')
            ].filter(Boolean);
        }

        function getActiveAnchor() {
            const anchors = getAnchors();
            if (anchors.length === 0) return null;

            if (isOperatorPage) {
                return anchors[0];
            }

            const heroAnchor = anchors.find((anchor) => anchor.classList.contains('hero__title'));

            if (heroAnchor) {
                const heroRect = heroAnchor.getBoundingClientRect();
                const heroStillActive = heroRect.bottom > window.innerHeight * 0.18;

                if (heroStillActive) {
                    return heroAnchor;
                }
            }

            const focusY = window.innerHeight * 0.28;

            let best = anchors[0];
            let bestDistance = Infinity;

            for (const anchor of anchors) {
                if (anchor === heroAnchor) continue;

                const rect = anchor.getBoundingClientRect();
                const centerY = rect.top + rect.height / 2;
                const distance = Math.abs(centerY - focusY);

                if (distance < bestDistance) {
                    bestDistance = distance;
                    best = anchor;
                }
            }

            return best;
        }

        function isPrimaryAnchor(anchor) {
            if (!anchor) return false;
            return anchor.classList.contains('hero__title') || anchor.tagName === 'H1';
        }

        function getAnchorPosition(anchor) {
            if (!anchor) {
                return { left: 24, top: 24, scale: 1 };
            }
            
            if (isOperatorPage && anchor.id === 'operatorSignal') {
                const scale = 0.82;
                const scaledEyeWidth = stateDock.eyeWidth * scale;
                const scaledEyeHeight = stateDock.eyeHeight * scale;

                const rect = anchor.getBoundingClientRect();
                const absoluteLeft = rect.left + window.scrollX;
                const absoluteTop = rect.top + window.scrollY;

                return {
                    left: absoluteLeft + rect.width - scaledEyeWidth * 1,
                    top: absoluteTop - scaledEyeHeight + 120,
                    scale
                };
            }

            const primary = isPrimaryAnchor(anchor);
            const scale = primary ? 0.9 : 0.64;

            const scaledEyeWidth = stateDock.eyeWidth * scale;
            const scaledEyeHeight = stateDock.eyeHeight * scale;

            const anchorBox = anchor.closest('.section-heading') || anchor;
            const rect = anchorBox.getBoundingClientRect();

            const absoluteLeft = rect.left + window.scrollX;
            const absoluteTop = rect.top + window.scrollY;
            const centerX = absoluteLeft + rect.width / 2;
            const centerY = absoluteTop + rect.height / 2;

            if (primary) {
                return {
                    left: centerX - scaledEyeWidth / 2,
                    top: centerY - scaledEyeHeight / 2 + EYE_CONFIG.dock.titleOffsetY,
                    scale
                };
            }

            return {
                left: absoluteLeft - 50,
                top: absoluteTop - scaledEyeHeight - 38,
                scale
            };
        }

        function applyPosition(anchor, { instant = false } = {}) {
            const pos = getAnchorPosition(anchor);

            if (state.teleporting) {
                state.teleportTargetAnchor = anchor;
                return;
            }

            if (!instant && stateDock.currentAnchor && anchor !== stateDock.currentAnchor) {
                state.teleportTargetAnchor = anchor;
                startTeleport(anchor);
                return;
            }

            dom.eyeDock.style.transform =
                `translate3d(${pos.left}px, ${pos.top}px, 0) scale(${pos.scale})`;

            stateDock.currentAnchor = anchor;

            if (!stateDock.revealed) {
                dom.eyeDock.classList.add('is-ready');
                stateDock.revealed = true;
            }
        }

        function updatePosition(forceInstant = false) {
            if (!stateDock.initialized) return;

            const anchor = getActiveAnchor();
            if (!anchor) return;

            applyPosition(anchor, { instant: forceInstant || !stateDock.revealed });
        }

        function scheduleUpdate(forceInstant = false) {
            if (stateDock.rafScheduled) return;

            stateDock.rafScheduled = true;

            requestAnimationFrame(() => {
                stateDock.rafScheduled = false;
                updatePosition(forceInstant);
            });
        }

        function remount() {
            requestAnimationFrame(() => {
                measureSize();
                updatePosition(true);
            });
        }

        function init() {
            remount();

            window.addEventListener('scroll', () => {
                scheduleUpdate(false);
            }, { passive: true });

            window.addEventListener('resize', () => {
                remount();
            });
        }

        setDockAnchor = (anchor) => {
            stateDock.currentAnchor = anchor;
        };
        getDockAnchorPosition = (anchor) => getAnchorPosition(anchor);

        return {
            init,
            update: updatePosition
        };
    }

    function bindInteractiveTargets() {
        const targets = Array.from(document.querySelectorAll('a, button, .node-card')).filter((el) => {
            return !(el.matches('a, button') && el.closest('.node-card'));
        });

        if (targets.length === 0) return;

        targets.forEach((el) => {
            bindFocusTarget(el, { pulseOnClick: true });
        });
    }

    function bindFocusTarget(element, { pulseOnClick = false } = {}) {
        if (!element) return;

        element.addEventListener('mouseenter', () => {
            activateFocus(element);
        });

        element.addEventListener('mouseleave', () => {
            if (state.targetElement === element) {
                deactivateFocus();
            }
        });

        element.addEventListener('focus', () => {
            activateFocus(element);
        });

        element.addEventListener('blur', () => {
            if (state.targetElement === element) {
                deactivateFocus();
            }
        });

        if (pulseOnClick) {
            element.addEventListener('click', () => {
                pulseActiveState();
            });
        }
    }

    const dockController = createEyeDockController();
    
    function bindEvents() {
        state.bootStartedAt = Date.now();
        dom.iris.style.opacity = '0';
        dom.pupil.style.opacity = '0';
        dom.highlight.style.opacity = '0';

        window.addEventListener('load', () => {
            setTimeout(() => {
                state.bootExitStartedAt = Date.now();
            }, EYE_CONFIG.boot.unlockDelayMs);
        });

        if (document.readyState === 'complete') {
            setTimeout(() => {
                state.bootExitStartedAt = Date.now();
            }, EYE_CONFIG.boot.unlockDelayMs);
        }

        document.addEventListener('mousemove', (event) => {
            setMousePosition(event.clientX, event.clientY);
        });

        if (dom.eyeScene) {
            dom.eyeScene.addEventListener('click', () => {
                if (state.glitchPower < 0.1) {
                    triggerGlitch(1);
                }
                dom.flashOverlay.style.setProperty('--flash-color', 'rgba(255, 40, 60, 0.18)');
                dom.flashOverlay.classList.remove('active');
                void dom.flashOverlay.offsetWidth;
                dom.flashOverlay.classList.add('active');

                dom.eyeWrapper.classList.add('danger');

                setTimeout(() => {
                    dom.eyeWrapper.classList.remove('danger');
                    dom.flashOverlay.classList.remove('active');
                    dom.flashOverlay.style.removeProperty('--flash-color');
                }, 260);
            });

            dom.eyeScene.addEventListener('dblclick', () => {
                triggerGlitch(2);
                dom.flashOverlay.style.setProperty('--flash-color', 'rgba(255, 40, 60, 0.18)');
                dom.flashOverlay.classList.remove('active');
                void dom.flashOverlay.offsetWidth;
                dom.flashOverlay.classList.add('active');

                dom.eyeWrapper.classList.add('danger');

                setTimeout(() => {
                    dom.eyeWrapper.classList.remove('danger');
                    dom.flashOverlay.classList.remove('active');
                    dom.flashOverlay.style.removeProperty('--flash-color');
                }, 420);
            });
        }
    }

    bindEvents();
    bindInteractiveTargets();
    renderEyeShape();
    renderEyeParts();
    renderPupil();
    dockController.init();
    state.bootStartedAt = Date.now();
    state.materializeFinished = false;

    dom.iris.style.opacity = '0';
    dom.pupil.style.opacity = '0';
    dom.highlight.style.opacity = '0';
    animateFrame();
    scheduleBlink();
}
