// Tank Workshop
const TANKS_URL = 'https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json';
const PARTS = [['hull', 'Hull'], ['turret', 'Turret'], ['gun', 'Gun']];
const COMBO_PARAM = 'tanks';

class ModelLoader {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.model = null;
        this.tanks = [];
        this.choice = {};
        this.parts = new Map();
        this.dropdowns = {};
        this.busy = true;
        this.clock = new THREE.Clock();
        this.cameraMode = 'orbit';
        this.cameraAnim = null;
        this.cameraResetDuration = 0.5;
        this.currentEnvironment = 'default';
        this.environmentPresets = {
            default: {
                lighting: {
                    toneMapping: 'aces',      // aces, linear, reinhard, cineon, none
                    exposure: 1,
                    // Image based lighting. url: "" turns it off
                    hdri: {
                        url: "https://cdn4.heatlabs.net/environments/HDRI/snow_field_2_puresky_1k.exr",
                        intensity: 0.6,       // on the tank
                        floorIntensity: 0.6,  // on the floor
                        rotation: 20,         // degrees
                        showBackground: false,
                        backgroundBlurriness: 0.4
                    },
                    // Multipliers for the lights below while the HDRI is active (0 = off)
                    lightScale: { ambient: 0.25, key: 0.8, fill: 0.0 },
                    ambient: { color: 0x404040, intensity: 0.6 * Math.PI },
                    // Key light (main floodlight)
                    key: {
                        color: 0xffffff, intensity: 1 * Math.PI,
                        position: [10, 10, 5], target: [0, 0, 0], castShadow: true,
                        shadow: { mapSize: 2048, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 4 }
                    },
                    // Fill light
                    fill: {
                        color: 0xffffff, intensity: 0.3 * Math.PI,
                        position: [-5, 5, -5], target: [0, 0, 0], castShadow: false,
                        shadow: { mapSize: 2048, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 4 }
                    },
                    shadowOpacity: 0.45,       // tank shadow on the ground
                    // Soft light pool painted on the studio floor
                    floorGlow: { color: '255, 255, 255', size: 28, center: 0.14, middle: 0.06 }
                },
                floor: {
                    mode: 'pbr',
                    pbr: {
                        map: "https://cdn4.heatlabs.net/environments/default/floor.png",
                        normalMap: "https://cdn4.heatlabs.net/environments/default/floor_normal.png",
                        roughnessMap: "https://cdn4.heatlabs.net/environments/default/floor_roughness.png",
                        metalnessMap: "https://cdn4.heatlabs.net/environments/default/floor_metallic.png",
                        aoMap: "https://cdn4.heatlabs.net/environments/default/floor_ao.png",
                        displacementMap: "https://cdn4.heatlabs.net/environments/default/floor_displacement.png",
                        repeat: [8, 8],
                        color: 0xffffff,
                        roughness: 0.95,
                        metalness: 0.0
                    }
                }
            }
        };
        // Free cam settings
        this.freeCamConfig = {
            // Speed levels 1-9 (keys 1-9), in units per second
            speedLevels: [1, 2, 4, 6, 9, 13, 18, 25, 35],
            speedLevel: 3,
            lookSpeed: 0.0025,   // radians per pixel dragged
            rollSpeed: 1.4,      // radians per second (Q / E)
            wheelSpeed: 0.01,    // units moved per wheel pixel
            smoothing: 12,       // higher = snappier acceleration / braking
            maxDistance: 40,     // how far from the model the camera may fly
            maxPitchDeg: 90,     // max camera pitch angle (up / down)
            defaultFov: 45,      // double tapping Z or X goes back to this
            minFov: 10,          // most zoomed in
            maxFov: 90,          // most zoomed out
            zoomSpeed: 35,       // degrees of FOV per second
            doubleTapMs: 300,    // max length of a double tap
            keys: {
                forward:     ['KeyW'],
                back:        ['KeyS'],
                left:        ['KeyA'],
                right:       ['KeyD'],
                up:          ['KeyR'],
                down:        ['KeyF'],
                zoomIn:      ['KeyZ'],
                zoomOut:     ['KeyX'],
                rollLeft:    ['KeyQ'],
                rollRight:   ['KeyE']
            }
        };
        this.freeCam = {
            yaw: 0,
            pitch: 0,
            roll: 0,
            velocity: new THREE.Vector3(),
            desired: new THREE.Vector3(),
            axisForward: new THREE.Vector3(),
            axisRight: new THREE.Vector3(),
            axisUp: new THREE.Vector3(),
            offset: new THREE.Vector3(),
            euler: new THREE.Euler(0, 0, 0, 'YXZ'),
            keys: new Set(),
            fovTarget: 45,
            heightTarget: null,
            rollReset: false,
            pressedAt: new Map(),
            lastTap: null,
            ignoredKeys: new Set(),
            dragging: false,
            pointerId: null,
            lastX: 0,
            lastY: 0,
            hovering: false,
            hintEl: null,
            helpEl: null,
            hintTimer: null
        };
        this.freeCamCodes = new Set();
        this.rigConfig = {
            // Exact node names from the GLB (checked first).
            turretNames: [],
            gunNames: [],

            // Auto-detection patterns, used when no exact name is given
            turretPattern: /turret/i,
            turretExclude: /gun|barrel|cannon|mantlet|coax|machine|smoke|(^|[^a-z])mg([^a-z]|$)/i,
            gunPattern: /gun|cannon|barrel/i,
            gunExclude: /machine|coax|smoke|launcher|loader|commander|sight|hatch|cloth|canvas|cover|tarp|(^|[^a-z])mg([^a-z]|$)/i,

            // A name that is only the gun itself, e.g. "gun", "base_gun_", "main_cannon", "gun_barrel"
            gunPrimary: /^((base|main)[\s_.-]*)?((gun|cannon|barrel)[\s_.-]*)+\d*$/i,
            // Parts that sit on or around a gun. Only picked when nothing better exists
            gunAccessory: /armou?r|custom|mantlet|mount|shield|camo|decal/i,

            // Gun elevation limits in degrees
            gunMinDeg: -8,
            gunMaxDeg: 18,

            // How quickly the model follows the dial
            smoothing: 14
        };
        this.groundY = 0.1;

        // Floor Texture Configuration
        this.floorTextureConfig = {
            mode: 'pbr',

            // SIMPLE mode config
            simple: {
                map: "",
                repeat: [8, 8],
                color: 0xbbbbbb,
                roughness: 0.95,
                metalness: 0.0
            },

            // PBR mode config
            pbr: {
                map: "https://cdn4.heatlabs.net/environments/default/floor.png",
                normalMap: "https://cdn4.heatlabs.net/environments/default/floor_normal.png",
                roughnessMap: "https://cdn4.heatlabs.net/environments/default/floor_roughness.png",
                metalnessMap: "https://cdn4.heatlabs.net/environments/default/floor_metallic.png",
                aoMap: "https://cdn4.heatlabs.net/environments/default/floor_ao.png",
                displacementMap: "https://cdn4.heatlabs.net/environments/default/floor_displacement.png",

                repeat: [8, 8],
                color: 0xffffff,
                roughness: 0.95,
                metalness: 0.0
            }
        };

        this.floorTextureMesh = null;
        this.floorTextureMaterial = null;
        this.floorTexture = null;
        this.floorTextures = { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, aoMap: null };
        this.floorGridMesh = null;
        this.shadowGround = null;

        // Shared by all model materials
        this.flatUniforms = {
            uFlat: { value: 0 },
            uFlatBrightness: { value: 1 },
            uFlatShading: { value: 1 }
        };

        // Shared fade uniforms
        this.floorFadeUniforms = {
            uFadeStart: { value: 3.0 },
            uFadeEnd: { value: 22.0 }
        };
        this.hdriConfig = {};
        this.hdriActive = false;
        this.envMap = null;
        this.envMapTarget = null;
        this.hdriCache = new Map();
        this.loadTimes = {};
        // Screenshots are always 16:9
        this.screenshot = { resolution: 'hd', background: true };
        this.screenshotSizes = {
            hd: { width: 1920, height: 1080, tiles: 1 },
            '4k': { width: 3840, height: 2160, tiles: 2 },
            '8k': { width: 7680, height: 4320, tiles: 4 }
        };
        this.isCapturing = false;

        // Sizes for x1 to x5
        this.uiScales = [1, 1.2, 1.4, 1.6, 1.8];
        this.uiScaleIndex = 0;

        // Logo stamped on every screenshot
        this.watermark = { url: 'https://cdn5.heatlabs.net/logo/logo.webp', size: 0.09, margin: 0.04 };
        this.watermarkPromise = null;
        this.defaultBackground = null;
        this.baseLightIntensity = null;
        this.init();
    }

    async init() {
        this.showLoadingState();
        try {
            this.setupScene();
            this.setupCamera();
            this.setupRenderer();
            this.setupControls();
            this.setupFreeCam();
            this.setupLighting();
            const hdri = this.setupHDRI();
            await this.setupGrid();
            this.createUI();
            this.animate();
            await this.fetchTanks();
            await hdri;
            await this.loadInitialBuild();
            this.hideLoadingState();
            this.ui.forEach(el => el.classList.remove('mv-ui--hidden'));
        } catch (error) {
            console.error('Workshop failed to start:', error);
            this.hideLoadingState();
            this.showErrorState('Failed to load 3D model');
        }
    }

    // Every non-bot tank with a real SD model
    async fetchTanks() {
        const response = await fetch(TANKS_URL);
        if (!response.ok) throw new Error(`tanks.json: ${response.status}`);
        this.tanks = (await response.json())
            .filter(t => t.class !== 'Only for Bots' && !this.isPlaceholderModel(t.modelSD))
            .map(t => ({ id: String(t.id), name: t.name, url: t.modelSD }))
            .sort((a, b) => a.name.localeCompare(b.name));
        if (!this.tanks.length) throw new Error('No SD models in tanks.json');
        Object.values(this.dropdowns).forEach(d => this.fillDropdown(d));
        this.updateComboCount();
    }

    // Every hull x turret x gun. Tanks sharing a model file count once
    updateComboCount() {
        const models = new Set(this.tanks.map(t => t.url)).size;
        const total = models ** PARTS.length;
        this.comboCount.textContent = `${total.toLocaleString('en-US')} unique combination${total === 1 ? '' : 's'}`;
    }

    async loadPart(id) {
        const { url } = this.tanks.find(t => t.id === id);
        if (!this.parts.has(url)) {
            const glb = await this.loadGLB(url, (xhr) => this.updateQualityProgress(xhr));
            this.parts.set(url, this.centerModel(glb.scene));
        }
        return this.parts.get(url);
    }

    // Builds the chosen combination and puts it on screen
    async build(choice) {
        const hull = await this.loadPart(choice.hull);
        const turret = await this.loadPart(choice.turret);
        const gun = await this.loadPart(choice.gun);
        const model = this.cloneAtRest(hull);
        this.replacePart(model, this.cloneAtRest(turret), 'turret');
        this.replacePart(model, this.cloneAtRest(gun), 'gun');

        if (this.model) this.scene.remove(this.model);
        this.model = model;
        this.scene.add(model);
        this.choice = { ...choice };
        this.updateShadowCasting();
        this.applyEnvIntensity();
        this.controls.target.set(0, model.position.y + 0.3, 0);
        this.initialTarget = this.controls.target.clone();
        this.updateDropdowns();
        this.updateURL();
        this.renderer.render(this.scene, this.camera);
    }

    // URL combination
    getURLChoice() {
        const value = new URLSearchParams(window.location.search).get(COMBO_PARAM);
        const ids = value ? value.split(',').map(id => id.trim()) : [];
        if (ids.length !== PARTS.length) return null;
        if (!ids.every(id => this.tanks.some(t => t.id === id))) return null;
        return Object.fromEntries(PARTS.map(([key], i) => [key, ids[i]]));
    }

    // Keep the address bar
    updateURL() {
        const url = new URL(window.location.href);
        url.searchParams.delete(COMBO_PARAM);
        const others = url.searchParams.toString();
        const combo = `${COMBO_PARAM}=${PARTS.map(([key]) => encodeURIComponent(this.choice[key])).join(',')}`;
        url.search = others ? `${others}&${combo}` : combo;
        window.history.replaceState(window.history.state, '', url);
    }

    // Show the shared combination
    async loadInitialBuild() {
        const shared = this.getURLChoice();
        if (shared) {
            try {
                await this.runBuild(() => this.build(shared), true);
                return;
            } catch (error) {
                console.warn('Could not load the shared combination:', error.message);
            }
        }
        await this.randomize(true);
    }

    async copyShareLink() {
        if (!this.model) return;
        this.updateURL();
        const copied = await this.copyText(window.location.href);

        const btn = this.shareBtn;
        btn.innerHTML = `<i class="fas ${copied ? 'fa-check' : 'fa-xmark'}"></i>`;
        btn.dataset.mvTip = copied ? 'Link copied!' : 'Copy failed, use the address bar';
        clearTimeout(this.shareTimer);
        this.shareTimer = setTimeout(() => this.resetShareButton(), 2000);
    }

    resetShareButton() {
        this.shareBtn.innerHTML = '<i class="fas fa-share-nodes"></i>';
        this.shareBtn.dataset.mvTip = 'Share Combination';
    }

    async copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            // Fallback for non HTTPS pages and older browsers
            const area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.cssText = 'position:absolute;opacity:0;pointer-events:none;';
            this.container.appendChild(area);
            area.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { /* not supported */ }
            area.remove();
            return ok;
        }
    }

    randomChoice() {
        const pick = list => list[Math.floor(Math.random() * list.length)];
        const hull = pick(this.tanks);
        // Turret and gun come from a different model than the hull whenever possible
        const others = this.tanks.filter(t => t.url !== hull.url);
        const pool = others.length ? others : this.tanks;
        return { hull: hull.id, turret: pick(pool).id, gun: pick(pool).id };
    }

    async randomize(initial = false) {
        if (this.busy && !initial) return;
        await this.runBuild(async () => {
            let lastError;
            // Some models can't be split, so try another combination if one fails
            for (let attempt = 0; attempt < 12; attempt++) {
                const next = this.randomChoice();
                if (PARTS.every(([k]) => next[k] === this.choice[k])) continue;
                try {
                    return await this.build(next);
                } catch (error) {
                    lastError = error;
                    console.warn('Skipping combination:', error.message);
                }
            }
            if (lastError) throw lastError;
        }, initial, 'Randomizing tank');
    }

    async runBuild(job, initial = false, label = 'Loading tank part') {
        this.busy = true;
        this.updateDropdowns();
        if (!initial) this.showQualityLoadingState(label);
        try {
            await job();
            if (!initial) this.hideQualityLoadingState();
        } catch (error) {
            if (initial) throw error;
            console.error('Build failed:', error);
            this.showQualityLoadingError(error.userMessage || 'Could not load that combination');
        } finally {
            this.busy = false;
            this.updateDropdowns();
        }
    }

    createUI() {
        const add = (className, html = '') => {
            const el = document.createElement('div');
            el.className = `mv-ui mv-ui--hidden ${className}`;
            el.innerHTML = html;
            this.container.appendChild(el);
            return el;
        };

        const left = add('ws-left', `<div class="mv-shot-bar" role="group" aria-label="Screenshot">
                <button type="button" class="mv-shot-res is-active" data-res="hd" aria-pressed="true">HD</button>
                <button type="button" class="mv-shot-res" data-res="4k" data-mv-tip="Screenshot quality" aria-pressed="false">4K</button>
                <button type="button" class="mv-shot-res" data-res="8k" aria-pressed="false">8K</button>
                <span class="mv-shot-sep"></span>
                <button type="button" class="mv-shot-btn mv-shot-bg is-active" data-mv-tip="Background on" aria-label="Background" aria-pressed="true">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 5h18v14H3zM3 17l6-6 5 5 3-3 4 4"/></svg>
                </button>
                <button type="button" class="mv-shot-btn mv-shot-take" data-mv-tip="Take screenshot" aria-label="Take screenshot">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
                </button>
            </div>`);
        this.setupScreenshotBar(left);

        const top = add('ws-top');
        this.comboCount = top;
        this.watchHeader();

        const center = add('ws-center');
        PARTS.forEach(([key, label]) => this.createDropdown(center, key, label));
        const random = document.createElement('button');
        random.type = 'button';
        random.className = 'mv-quality-trigger ws-random';
        random.innerHTML = '<i class="fas fa-shuffle"></i><span>Randomize</span>';
        random.addEventListener('click', () => this.randomize());
        center.appendChild(random);
        this.randomBtn = random;

        const right = add('model-viewer-controls mv-controls-br');
        const button = (icon, tip, onClick) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'mv-btn';
            b.innerHTML = icon;
            b.dataset.mvTip = tip;
            b.setAttribute('aria-label', tip);
            b.addEventListener('click', () => { onClick(); b.blur(); });
            right.appendChild(b);
            return b;
        };
        this.shareBtn = button('', 'Share Combination', () => this.copyShareLink());
        this.resetShareButton();
        this.cameraModeBtn = button('', 'Free Cam', () => this.toggleCameraMode());
        this.scaleBtn = button('', 'UI scaling', () => this.setUIScale((this.uiScaleIndex + 1) % this.uiScales.length));
        this.fullscreenBtn = button('<i class="fas fa-expand"></i>', 'Enter fullscreen', () => this.toggleFullscreen());

        this.ui = [left, top, center, right];
        this.updateCameraModeButton();
        let saved = 0;
        try { saved = Number(localStorage.getItem('mv-ui-scale')) || 0; } catch (err) { /* storage blocked */ }
        this.setUIScale(saved);

        document.addEventListener('click', e => this.closeMenus(e.target));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') this.closeMenus(); });
    }

    // Keeps top UI below the site header, whatever its height
    watchHeader() {
        let header = null;
        const update = () => {
            const fullscreen = document.fullscreenElement || document.webkitFullscreenElement;
            const overlap = header && fullscreen !== this.container
                ? Math.max(0, header.getBoundingClientRect().bottom - this.container.getBoundingClientRect().top)
                : 0;
            this.container.style.setProperty('--ws-header-h', `${overlap}px`);
        };
        const sizes = new ResizeObserver(update);
        sizes.observe(this.container);

        const find = () => {
            header = document.querySelector('.navbar');
            if (!header) return false;
            sizes.observe(header);
            update();
            return true;
        };
        // The header may be added to the page after this script runs
        if (!find()) {
            const added = new MutationObserver(() => { if (find()) added.disconnect(); });
            added.observe(document.body, { childList: true, subtree: true });
        }
        document.addEventListener('fullscreenchange', update);
        document.addEventListener('webkitfullscreenchange', update);
    }

    createDropdown(parent, key, label) {
        const root = document.createElement('div');
        root.className = 'mv-quality';
        root.innerHTML = `
            <button type="button" class="mv-quality-trigger" aria-haspopup="listbox" aria-expanded="false" disabled>
                <span class="mv-quality-label">${label}</span>
                <i class="fas fa-chevron-up mv-quality-chevron"></i>
            </button>
            <div class="mv-quality-menu" role="listbox" aria-label="${label}"></div>`;
        const trigger = root.querySelector('button');
        trigger.addEventListener('click', () => {
            const open = !root.classList.contains('is-open');
            this.closeMenus();
            root.classList.toggle('is-open', open);
            trigger.setAttribute('aria-expanded', String(open));
        });
        parent.appendChild(root);
        this.dropdowns[key] = { key, label, root, trigger, menu: root.querySelector('.mv-quality-menu') };
    }

    fillDropdown({ key, menu }) {
        this.tanks.forEach(tank => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'mv-quality-item';
            item.setAttribute('role', 'option');
            item.dataset.id = tank.id;
            const name = document.createElement('span');
            name.className = 'mv-q-name';
            name.textContent = tank.name;
            item.appendChild(name);
            item.insertAdjacentHTML('beforeend', '<i class="fas fa-check mv-q-check"></i>');
            item.addEventListener('click', () => {
                this.closeMenus();
                if (this.busy || this.choice[key] === tank.id) return;
                this.runBuild(() => this.build({ ...this.choice, [key]: tank.id }));
            });
            menu.appendChild(item);
        });
    }

    updateDropdowns() {
        Object.values(this.dropdowns).forEach(({ key, label, trigger, menu }) => {
            const tank = this.tanks.find(t => t.id === this.choice[key]);
            trigger.querySelector('.mv-quality-label').textContent = `${label}: ${tank ? tank.name : '...'}`;
            trigger.disabled = this.busy;
            menu.querySelectorAll('.mv-quality-item').forEach(item => {
                const active = item.dataset.id === this.choice[key];
                item.classList.toggle('is-active', active);
                item.setAttribute('aria-selected', String(active));
            });
        });
        if (this.randomBtn) this.randomBtn.disabled = this.busy;
    }

    closeMenus(target) {
        Object.values(this.dropdowns).forEach(({ root, trigger }) => {
            if (target && root.contains(target)) return;
            root.classList.remove('is-open');
            trigger.setAttribute('aria-expanded', 'false');
        });
    }

    // Finds a node by exact name first, then by pattern. The highest rank wins
    findRigNode(model, { names = [], pattern, exclude = null, prefer = null, rank = () => 0 }) {
        for (const n of names) {
            const found = model.getObjectByName(n);
            if (found && found !== model) return found;
        }
        let best = null;
        let bestScore = null;
        model.traverse((o) => {
            if (o === model || o === prefer || !o.name) return;
            if (!pattern.test(o.name) || (exclude && exclude.test(o.name))) return;
            let depth = 0;
            for (let p = o; p && p !== model; p = p.parent) depth++;
            const score = [rank(o.name), prefer && this.isAncestor(prefer, o) ? 1 : 0, -depth];
            const i = bestScore ? score.findIndex((v, k) => v !== bestScore[k]) : 0;
            if (i >= 0 && (!bestScore || score[i] > bestScore[i])) {
                best = o;
                bestScore = score;
            }
        });
        return best;
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const delta = this.clock.getDelta();
        this.updateCameraAnimation(delta);
        this.updateFreeCam(delta);
        if (this.cameraMode === 'orbit' && !this.cameraAnim?.freeform) this.controls.update();
        if (this.camera.position.y < this.groundY) this.camera.position.y = this.groundY;
        this.renderer.render(this.scene, this.camera);
    }

    restoreOriginalSize() {
        setTimeout(() => this.onWindowResize(), 50);
    }

    createGlowTexture(glow) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
        gradient.addColorStop(0, `rgba(${glow.color}, ${glow.center})`);
        gradient.addColorStop(0.45, `rgba(${glow.color}, ${glow.middle})`);
        gradient.addColorStop(1, `rgba(${glow.color}, 0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);
        return new THREE.CanvasTexture(canvas);
    }

    setupScene() {
        this.scene = new THREE.Scene();
        this.defaultBackground = new THREE.Color(0x1a1a1a);
        this.scene.background = this.defaultBackground;
        this.studioFog = new THREE.Fog(0x1a1a1a, 20, 100);
        this.scene.fog = this.studioFog;
    }

    setupCamera() {
        this.camera = new THREE.PerspectiveCamera(
            45,
            this.container.clientWidth / this.container.clientHeight,
            0.1,
            1000
        );
        this.camera.position.set(24, 0, -24);
    }

    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true
        });

        // Store original dimensions
        this.originalWidth = this.container.clientWidth;
        this.originalHeight = this.container.clientHeight;

        this.renderer.setSize(this.originalWidth, this.originalHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
        this.container.appendChild(this.renderer.domElement);
        this.renderer.domElement.className = 'model-viewer-canvas';
        this.renderer.domElement.style.position = 'relative';
        this.renderer.domElement.style.zIndex = '1';

        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    setupControls() {
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.enablePan = false;
        this.controls.screenSpacePanning = false;
        this.controls.minDistance = 0.5;
        this.controls.maxDistance = 8;
        this.controls.maxPolarAngle = Math.PI / 2 + 0.35;
        this.controls.minPolarAngle = 0.05;
        this.controls.target.set(0, 0.5, 0);
        this.initialCameraPosition = this.camera.position.clone();
        this.initialTarget = this.controls.target.clone();
    }

    setupLighting() {
        // Store lighting references
        this.lights = {
            ambient: null,
            directional: null,
            fill: null
        };

        this.lights.ambient = new THREE.AmbientLight();
        this.lights.directional = new THREE.DirectionalLight(); // key light
        this.lights.fill = new THREE.DirectionalLight();
        const { ambient, directional, fill } = this.lights;
        // Targets must be in the scene for their position to apply
        this.scene.add(ambient, directional, directional.target, fill, fill.target);

        // Unscaled intensities, so HDRI mode can scale them and restore them later
        this.baseLightIntensity = {};
        this.applyLighting(this.getActiveEnvironmentPreset().lighting);
    }

    // Applies a preset's lighting block. applyHDRIState() then applies lightScale on top
    applyLighting(cfg) {
        const { url, ...hdri } = cfg.hdri;
        Object.assign(this.hdriConfig, hdri, {
            url,
            enabled: !!url,
            toneMapping: cfg.toneMapping,
            exposure: cfg.exposure,
            lightScale: {
                ambient: cfg.lightScale.ambient,
                directional: cfg.lightScale.key,
                fill: cfg.lightScale.fill
            }
        });

        this.flatUniforms.uFlat.value = cfg.flat ? 1 : 0;
        this.flatUniforms.uFlatBrightness.value = cfg.flat?.brightness ?? 1;
        this.flatUniforms.uFlatShading.value = cfg.flat?.shading ?? 1;

        const names = { ambient: 'ambient', directional: 'key', fill: 'fill' };
        for (const [id, name] of Object.entries(names)) {
            const light = this.lights[id];
            const c = cfg[name];
            light.color.setHex(c.color);
            light.intensity = c.intensity;
            light.visible = c.intensity > 0;
            this.baseLightIntensity[id] = c.intensity;
            if (!c.position) continue;

            light.position.set(...c.position);
            light.target.position.set(...c.target);
            light.castShadow = c.castShadow;

            const sh = light.shadow;
            const o = c.shadow;
            if (sh.map && sh.mapSize.x !== o.mapSize) {
                sh.map.dispose();
                sh.map = null;
            }
            sh.mapSize.set(o.mapSize, o.mapSize);
            sh.bias = o.bias;
            sh.normalBias = o.normalBias;
            sh.radius = o.radius;
            Object.assign(sh.camera, {
                near: o.near, far: o.far,
                left: -o.size, right: o.size, top: o.size, bottom: -o.size
            });
            sh.camera.updateProjectionMatrix();
        }
        if (this.shadowGround) this.shadowGround.material.opacity = cfg.shadowOpacity;
    }

    // Orbit and free cam limits. Leaving underside mode pulls the camera back up on the next frame
    applyCameraLimits(allowUnderside) {
        const under = allowUnderside;
        this.groundY = under ? -Infinity : 0.1;
        if (this.controls) {
            this.controls.maxPolarAngle = under ? Math.PI - 0.05 : Math.PI / 2 + 0.35;
        }
    }

    // Environment preset helpers
    getActiveEnvironmentPreset() {
        const id = this.currentEnvironment || 'default';
        return this.environmentPresets[id] || this.environmentPresets.default;
    }

    // Applies an environment preset's HDRI + floor settings onto the live configs.
    applyEnvironmentPresetToConfig(id) {
        const preset = this.environmentPresets[id] || this.environmentPresets.default;

        this.applyLighting(preset.lighting);

        this.applyCameraLimits(preset.allowUnderside);

        // Backdrop and fog
        this.defaultBackground.setHex(preset.background ?? 0x1a1a1a);
        this.scene.fog = preset.fog === false ? null : this.studioFog;

        // Floor
        if (preset.floor) {
            this.floorTextureConfig = {
                mode: preset.floor.mode || 'pbr',
                simple: {
                    ...this.floorTextureConfig.simple,
                    ...(preset.floor.simple || {})
                },
                pbr: {
                    ...this.floorTextureConfig.pbr,
                    ...(preset.floor.pbr || {})
                }
            };
        }
    }

    // HDRI / Image Based Lighting
    getHDRILoader(url) {
        const ext = url.split('?')[0].split('.').pop().toLowerCase();
        if (ext === 'exr') {
            if (!THREE.EXRLoader) {
                console.warn('THREE.EXRLoader is not loaded, cannot load .exr HDRI');
                return null;
            }
            return new THREE.EXRLoader();
        }
        if (!THREE.RGBELoader) {
            console.warn('THREE.RGBELoader is not loaded, cannot load .hdr HDRI');
            return null;
        }
        return new THREE.RGBELoader();
    }

    loadHDRITexture(url) {
        return new Promise((resolve) => {
            const loader = this.getHDRILoader(url);
            if (!loader) {
                resolve(null);
                return;
            }
            if (loader.setDataType) {
                loader.setDataType(THREE.HalfFloatType);
            }
            loader.load(url, (tex) => resolve(tex), undefined, (err) => {
                console.warn('Failed to load HDRI:', url, err);
                resolve(null);
            });
        });
    }

    // Loads the configured HDRI, prefilters it (PMREM) and applies it to the scene.
    // Never rejects: on any failure the viewer falls back to the normal lighting.
    async setupHDRI() {
        const cfg = this.hdriConfig;
        if (!cfg.enabled || !cfg.url) {
            this.applyHDRIState(false);
            return;
        }

        // Each HDRI is downloaded and processed only once
        const cached = this.hdriCache.get(cfg.url);
        if (cached) {
            this.useEnvironmentTarget(cached);
            return;
        }

        try {
            const source = await this.loadHDRITexture(cfg.url);
            if (!source) {
                this.applyHDRIState(false);
                return;
            }

            source.mapping = THREE.EquirectangularReflectionMapping;

            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();
            const target = pmrem.fromEquirectangular(source);
            source.dispose();
            pmrem.dispose();

            this.hdriCache.set(cfg.url, target);
            this.useEnvironmentTarget(target);
        } catch (error) {
            console.warn('HDRI setup failed, using default lighting:', error);
            this.applyHDRIState(false);
        }
    }

    useEnvironmentTarget(target) {
        this.envMapTarget = target;
        this.envMap = target.texture;
        this.applyHDRIState(true);
    }

    getToneMappingConstant(name) {
        switch ((name || '').toLowerCase()) {
            case 'aces': return THREE.ACESFilmicToneMapping;
            case 'linear': return THREE.LinearToneMapping;
            case 'reinhard': return THREE.ReinhardToneMapping;
            case 'cineon': return THREE.CineonToneMapping;
            default: return THREE.NoToneMapping;
        }
    }

    // Switches the scene between HDRI lighting and the original studio lighting
    applyHDRIState(active) {
        if (!this.scene || !this.renderer) return;

        const cfg = this.hdriConfig;
        this.hdriActive = !!(active && this.envMap);

        if (this.hdriActive) {
            this.scene.environment = this.envMap;

            if (cfg.showBackground) {
                this.scene.background = this.envMap;
                if ('backgroundBlurriness' in this.scene) {
                    this.scene.backgroundBlurriness = cfg.backgroundBlurriness;
                }
            } else {
                this.scene.background = this.defaultBackground;
            }

            // Environment rotation only exists on newer three versions
            const rot = THREE.MathUtils.degToRad(cfg.rotation || 0);
            if (this.scene.environmentRotation) this.scene.environmentRotation.y = rot;
            if (this.scene.backgroundRotation) this.scene.backgroundRotation.y = rot;

            this.renderer.toneMapping = this.getToneMappingConstant(cfg.toneMapping);
            this.renderer.toneMappingExposure = cfg.exposure;
        } else {
            this.scene.environment = null;
            this.scene.background = this.defaultBackground;
            this.renderer.toneMapping = THREE.NoToneMapping;
            this.renderer.toneMappingExposure = 1.0;
        }

        // Scale the manual lights
        if (this.lights && this.baseLightIntensity) {
            const s = this.hdriActive ? cfg.lightScale : { ambient: 1, directional: 1, fill: 1 };
            this.lights.ambient.intensity = this.baseLightIntensity.ambient * s.ambient;
            this.lights.directional.intensity = this.baseLightIntensity.directional * s.directional;
            this.lights.fill.intensity = this.baseLightIntensity.fill * s.fill;
        }

        this.applyEnvIntensity();
    }

    // Pushes the HDRI intensity onto the model and floor materials
    applyEnvIntensity() {
        const cfg = this.hdriConfig;

        if ('environmentIntensity' in this.scene) {
            this.scene.environmentIntensity = cfg.intensity;
        }

        const setIntensity = (mat, value) => {
            if (mat && 'envMapIntensity' in mat) {
                mat.envMapIntensity = value;
            }
        };

        if (this.model) {
            this.model.traverse((child) => {
                if (!child.isMesh || !child.material) return;
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((mat) => {
                    setIntensity(mat, cfg.intensity);
                    this.addFlatMode(mat);
                });
            });
        }

        if (this.floorTextureMaterial) {
            setIntensity(this.floorTextureMaterial, cfg.floorIntensity);
        }
    }

    // Lets a material switch to flat colour
    addFlatMode(mat) {
        if (!mat.isMeshStandardMaterial || mat.userData.flatReady) return;
        mat.userData.flatReady = true;
        mat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.flatUniforms);
            const chunk = shader.fragmentShader.includes('#include <opaque_fragment>')
                ? '#include <opaque_fragment>'
                : '#include <output_fragment>';
            shader.fragmentShader = 'uniform float uFlat;\nuniform float uFlatBrightness;\nuniform float uFlatShading;\n' +
                shader.fragmentShader.replace(chunk, `
                    vec3 flatColor = diffuseColor.rgb * uFlatBrightness;
                    #ifdef USE_AOMAP
                        flatColor *= mix(1.0, ambientOcclusion, uFlatShading);
                    #endif
                    outgoingLight = mix(outgoingLight, flatColor + totalEmissiveRadiance, uFlat);
                    ${chunk}`);
        };
        mat.needsUpdate = true;
    }

    // Texture loading helpers
    loadTexture(url, kind = 'map') {
        return new Promise((resolve, reject) => {
            if (!url) {
                resolve(null);
                return;
            }
            const isColor = (kind === 'map' || kind === 'emissiveMap');
            const loader = new THREE.TextureLoader();

            loader.load(url, (tex) => {
                try {
                    tex.wrapS = THREE.RepeatWrapping;
                    tex.wrapT = THREE.RepeatWrapping;
                    const cfg = this.getActiveFloorConfig();
                    const [rx, ry] = cfg.repeat || [1, 1];
                    tex.repeat.set(rx, ry);
                    tex.anisotropy = this.maxAnisotropy || 1;
                    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
                    tex.needsUpdate = true;
                    resolve(tex);
                } catch (err) {
                    reject(err);
                }
            }, undefined, (err) => {
                console.warn(`Failed to load floor texture (${kind}):`, url, err);
                resolve(null);
            });
        });
    }

    // Returns the active sub-config based on mode
    getActiveFloorConfig() {
        const cfg = this.floorTextureConfig;
        return cfg.mode === 'simple' ? cfg.simple : cfg.pbr;
    }

    async loadFloorTextures() {
        const kinds = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'];

        for (const k of kinds) {
            if (this.floorTextures[k] && this.floorTextures[k].dispose) {
                this.floorTextures[k].dispose();
            }
            this.floorTextures[k] = null;
        }

        if (this.floorTextureConfig.mode === 'simple') {
            // Simple mode: only the single map
            const simpleCfg = this.floorTextureConfig.simple;
            if (simpleCfg.map) {
                this.floorTextures.map = await this.loadTexture(simpleCfg.map, 'map');
            }
        } else {
            // PBR mode: load all defined maps in parallel
            const pbrCfg = this.floorTextureConfig.pbr;
            const promises = kinds.map(async (kind) => {
                if (pbrCfg[kind]) {
                    this.floorTextures[kind] = await this.loadTexture(pbrCfg[kind], kind);
                }
            });
            await Promise.all(promises);
        }

        this.floorTexture = this.floorTextures.map;
    }

    // Grid + floor
    async setupGrid() {
        // Tear down any previous floor group
        if (this.floor) {
            this.scene.remove(this.floor);
            this.floor.traverse((o) => {
                if (o.geometry) o.geometry.dispose();
                if (o.material) {
                    if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
                    else o.material.dispose();
                }
            });
        }

        this.floorTextureMesh = null;
        this.floorTextureMaterial = null;
        this.floorGridMesh = null;

        this.floor = new THREE.Group();
        this.floor.name = 'studio-floor';

        const FLOOR_ORDER = -10;
        const glow = this.getActiveEnvironmentPreset().lighting.floorGlow;

        const pool = new THREE.Mesh(
            new THREE.PlaneGeometry(glow.size, glow.size),
            new THREE.MeshBasicMaterial({
                map: this.createGlowTexture(glow),
                transparent: true,
                depthWrite: false,
                fog: false
            })
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.y = 0.001;
        pool.renderOrder = FLOOR_ORDER;
        pool.name = 'floor-pool';
        this.floor.add(pool);

        // Load floor textures first so we know whether a floor texture is present
        await this.loadFloorTextures();

        // If any floor texture is being used, the grid is fully invisible
        const hasFloorTexture = !!this.floorTextures.map;

        // Anti-aliased grid that fades out smoothly
        if (!hasFloorTexture) {
            const gridMaterial = new THREE.ShaderMaterial({
                transparent: true,
                depthWrite: false,
                side: THREE.DoubleSide,
                extensions: { derivatives: true },
                uniforms: {
                    uMinorSize: { value: 1.0 },
                    uMajorSize: { value: 5.0 },
                    uFadeStart: this.floorFadeUniforms.uFadeStart,
                    uFadeEnd: this.floorFadeUniforms.uFadeEnd,
                    uColor: { value: new THREE.Color(0x8fa3b8) }
                },
                vertexShader: `
                    varying vec2 vPos;
                    void main() {
                        vPos = (modelMatrix * vec4(position, 1.0)).xz;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    varying vec2 vPos;
                    uniform float uMinorSize;
                    uniform float uMajorSize;
                    uniform float uFadeStart;
                    uniform float uFadeEnd;
                    uniform vec3 uColor;

                    float gridLine(vec2 p, float size) {
                        vec2 coord = p / size;
                        vec2 g = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
                        return 1.0 - min(min(g.x, g.y), 1.0);
                    }

                    void main() {
                        float minor = gridLine(vPos, uMinorSize);
                        float major = gridLine(vPos, uMajorSize);
                        float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, length(vPos));
                        float alpha = max(minor * 0.16, major * 0.42) * fade;
                        if (alpha < 0.003) discard;
                        gl_FragColor = vec4(uColor, alpha);
                    }
                `
            });

            const grid = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), gridMaterial);
            grid.rotation.x = -Math.PI / 2;
            grid.position.y = 0.003;
            grid.renderOrder = FLOOR_ORDER + 1;
            this.floor.add(grid);
            this.floorGridMesh = grid;
        }

        // Tiled floor texture
        if (hasFloorTexture) {
            const cfg = this.getActiveFloorConfig();
            const tex = this.floorTextures;

            this.floorTextureMaterial = new THREE.MeshStandardMaterial({
                map: tex.map || null,
                normalMap: tex.normalMap || null,
                roughnessMap: tex.roughnessMap || null,
                metalnessMap: tex.metalnessMap || null,
                aoMap: tex.aoMap || null,
                color: cfg.color,
                roughness: cfg.roughness,
                metalness: cfg.metalness,
                transparent: true,
                opacity: 1.0,
                depthWrite: false,
                side: THREE.FrontSide
            });

            // Inject a radial alpha fade that matches the grid's fade exactly
            const sharedFadeUniforms = this.floorFadeUniforms;
            this.floorTextureMaterial.onBeforeCompile = (shader) => {
                // Share the same uniform objects as the grid so both fade identically
                shader.uniforms.uFadeStart = sharedFadeUniforms.uFadeStart;
                shader.uniforms.uFadeEnd = sharedFadeUniforms.uFadeEnd;

                // Vertex
                shader.vertexShader = shader.vertexShader
                    .replace(
                        '#include <common>',
                        `#include <common>
                         varying vec2 vFloorPos;`
                    )
                    .replace(
                        '#include <begin_vertex>',
                        `#include <begin_vertex>
                         vFloorPos = (modelMatrix * vec4(position, 1.0)).xz;`
                    );

                // Fragment
                shader.fragmentShader = shader.fragmentShader
                    .replace(
                        '#include <common>',
                        `#include <common>
                         varying vec2 vFloorPos;
                         uniform float uFadeStart;
                         uniform float uFadeEnd;`
                    )
                    .replace(
                        '#include <dithering_fragment>',
                        `#include <dithering_fragment>
                         float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, length(vFloorPos));
                         gl_FragColor.a *= fade;
                         if (gl_FragColor.a < 0.01) discard;`
                    );
            };

            // Sized generously so the hard edge is never visible
            this.floorTextureMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(60, 60),
                this.floorTextureMaterial
            );
            this.floorTextureMesh.rotation.x = -Math.PI / 2;
            this.floorTextureMesh.position.y = 0.004;
            this.floorTextureMesh.renderOrder = FLOOR_ORDER + 2;
            this.floorTextureMesh.receiveShadow = true;
            this.floorTextureMesh.name = 'floor-texture';
            this.floor.add(this.floorTextureMesh);
        }

        this.scene.add(this.floor);
        this.builtFloor = this.getActiveEnvironmentPreset().floor;

        // Floor material now exists, so give it its HDRI intensity
        this.applyEnvIntensity();

        // Add a ground plane for shadows (reuse if it exists)
        if (!this.shadowGround) {
            const groundMaterial = new THREE.ShadowMaterial({
                opacity: this.getActiveEnvironmentPreset().lighting.shadowOpacity,
                transparent: true,
                depthWrite: false
            });
            const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), groundMaterial);
            ground.rotation.x = -Math.PI / 2;
            ground.position.y = 0.0;
            ground.renderOrder = FLOOR_ORDER - 1;
            ground.receiveShadow = true;
            ground.name = 'shadow-ground';
            this.scene.add(ground);
            this.shadowGround = ground;
        }
    }

    // Scales the on screen controls
    setUIScale(index) {
        this.uiScaleIndex = this.uiScales[index] ? index : 0;
        this.container.style.setProperty('--mv-scale', this.uiScales[this.uiScaleIndex]);

        const label = `x${this.uiScaleIndex + 1}`;
        this.scaleBtn.textContent = label;
        this.scaleBtn.dataset.mvTip = `UI scaling: ${label}`;
        this.scaleBtn.setAttribute('aria-label', `UI scaling ${label}`);

        try { localStorage.setItem('mv-ui-scale', this.uiScaleIndex); } catch (err) { /* storage blocked */ }
    }

    // Screenshot bar above the dial
    setupScreenshotBar(wrap) {
        const resButtons = wrap.querySelectorAll('.mv-shot-res');
        resButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                this.screenshot.resolution = btn.dataset.res;
                resButtons.forEach((b) => {
                    b.classList.toggle('is-active', b === btn);
                    b.setAttribute('aria-pressed', String(b === btn));
                });
            });
        });

        const bg = wrap.querySelector('.mv-shot-bg');
        bg.addEventListener('click', () => {
            const on = !this.screenshot.background;
            this.screenshot.background = on;
            bg.classList.toggle('is-active', on);
            bg.setAttribute('aria-pressed', String(on));
            bg.dataset.mvTip = on ? 'Background on' : 'Background off';
        });

        const take = wrap.querySelector('.mv-shot-take');
        take.addEventListener('click', () => this.takeScreenshot(take));
    }

    async takeScreenshot(button) {
        const busy = this.isCapturing || this.busy;
        if (busy || !this.model) return;

        const { resolution, background } = this.screenshot;
        const { width, height, tiles } = this.screenshotSizes[resolution];
        this.isCapturing = true;
        button.disabled = true;
        button.classList.add('is-busy');

        try {
            // Let the spinner show before the page gets busy
            await this.waitForNextFrame();

            // Screenshots are never saved without the logo
            const logo = await this.loadWatermark();

            const image = this.renderScreenshot(width, height, tiles, background);
            this.drawWatermark(image, logo);
            const blob = await new Promise(resolve => image.toBlob(resolve, 'image/png'));
            image.width = image.height = 0; // free the memory
            if (!blob) throw new Error('The browser could not create an image this large');

            const name = PARTS.map(([k]) => this.tanks.find(t => t.id === this.choice[k])?.name || k)
                .join('_').replace(/[^\w-]+/g, '-');
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `${name}_${stamp}.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        } catch (error) {
            console.error('Screenshot failed:', error);
            this.showQualityLoadingError(error.message === 'logo'
                ? 'Screenshot failed, the logo could not be loaded'
                : 'Screenshot failed, try a lower resolution');
        } finally {
            this.isCapturing = false;
            button.disabled = false;
            button.classList.remove('is-busy');
        }
    }

    // Loads the logo once and finds its visible area, ignoring transparent padding
    loadWatermark() {
        this.watermarkPromise ??= new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous'; // otherwise the screenshot can't be saved
            img.onload = () => resolve({ img, ...this.getVisibleArea(img) });
            img.onerror = () => {
                this.watermarkPromise = null; // try again next time
                reject(new Error('logo'));
            };
            img.src = this.watermark.url;
        });
        return this.watermarkPromise;
    }

    getVisibleArea(img) {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, w, h).data;

        let left = w, top = h, right = -1, bottom = -1;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (data[(y * w + x) * 4 + 3] < 8) continue;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
        if (right < 0) return { x: 0, y: 0, width: w, height: h };
        return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
    }

    // Bottom right corner, same gap to both edges, same relative size at every resolution
    drawWatermark(canvas, logo) {
        const size = Math.round(canvas.height * this.watermark.size);
        const margin = Math.round(canvas.height * this.watermark.margin);
        const x = canvas.width - margin - size;
        const y = canvas.height - margin - size;

        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.imageSmoothingQuality = 'high';
        // The logo is round, so this also drops any corners baked into the file
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logo.img, logo.x, logo.y, logo.width, logo.height, x, y, size, size);
        ctx.restore();
    }

    // Renders the view at any size, in tiles, into a 2D canvas
    renderScreenshot(width, height, tiles, withBackground) {
        const renderer = this.renderer;
        const camera = this.camera;

        const output = document.createElement('canvas');
        output.width = width;
        output.height = height;
        const ctx = output.getContext('2d');
        if (!ctx) throw new Error('Canvas too large for this device');

        const old = {
            size: renderer.getSize(new THREE.Vector2()),
            pixelRatio: renderer.getPixelRatio(),
            clearColor: renderer.getClearColor(new THREE.Color()),
            clearAlpha: renderer.getClearAlpha(),
            aspect: camera.aspect,
            fov: camera.fov,
            background: this.scene.background
        };

        const hidden = withBackground ? [] : [this.floor, this.shadowGround];
        const wasVisible = hidden.map((o) => o?.visible);

        try {
            hidden.forEach((o) => { if (o) o.visible = false; });
            if (!withBackground) {
                this.scene.background = null;
                renderer.setClearColor(0x000000, 0);
            }

            // On screens wider than 16:9, widen the view so the sides aren't cut off
            const widen = Math.max(1, old.aspect / (width / height));
            camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(old.fov) / 2) * widen));
            camera.aspect = width / height;

            const tileW = width / tiles;
            const tileH = height / tiles;
            renderer.setPixelRatio(1);
            renderer.setSize(tileW, tileH, false);


            for (let y = 0; y < tiles; y++) {
                for (let x = 0; x < tiles; x++) {
                    camera.setViewOffset(width, height, x * tileW, y * tileH, tileW, tileH);
                    renderer.render(this.scene, camera);
                    ctx.drawImage(renderer.domElement, x * tileW, y * tileH);
                }
            }
        } finally {
            camera.clearViewOffset();
            camera.aspect = old.aspect;
            camera.fov = old.fov;
            camera.updateProjectionMatrix();
            this.scene.background = old.background;
            renderer.setClearColor(old.clearColor, old.clearAlpha);
            hidden.forEach((o, i) => { if (o) o.visible = wasVisible[i]; });
            renderer.setPixelRatio(old.pixelRatio);
            renderer.setSize(old.size.x, old.size.y, false);
            renderer.render(this.scene, camera);
        }
        return output;
    }

    // Turret / gun rig
    isAncestor(ancestor, node) {
        let p = node ? node.parent : null;
        while (p) {
            if (p === ancestor) return true;
            p = p.parent;
        }
        return false;
    }

    // Bounding box of a node's meshes
    getBoxExcluding(root, exclude) {
        const box = new THREE.Box3();
        const tmp = new THREE.Box3();
        root.traverse((o) => {
            if (!o.isMesh) return;
            if (exclude && (o === exclude || this.isAncestor(exclude, o))) return;
            tmp.setFromObject(o);
            if (!tmp.isEmpty()) box.union(tmp);
        });
        return box;
    }

    // Turns a world-space axis and pivot into the parent space of the node, and remembers the rest pose
    makeRigPart(node, axisModel, pivotWorld, model) {
        const parent = node.parent;
        const modelQuat = model.getWorldQuaternion(new THREE.Quaternion());
        const parentQuat = parent.getWorldQuaternion(new THREE.Quaternion());

        const axis = axisModel.clone().applyQuaternion(modelQuat).applyQuaternion(parentQuat.invert()).normalize();
        const pivot = parent.worldToLocal(pivotWorld.clone());

        return {
            node,
            axis,
            pivot,
            baseQuat: node.quaternion.clone(),
            basePos: node.position.clone(),
            q: new THREE.Quaternion()
        };
    }

    // Finds the turret and gun in a model and prepares them to be rotated
    setupTurretRig(model) {
        if (!model) return null;
        if (model.userData.mvRig !== undefined) return model.userData.mvRig;

        const cfg = this.rigConfig;
        model.updateMatrixWorld(true);

        const turretNode = this.findRigNode(model, {
            names: cfg.turretNames,
            pattern: cfg.turretPattern,
            exclude: cfg.turretExclude
        });

        // Search the whole model
        let gunNode = this.findRigNode(model, {
            names: cfg.gunNames,
            pattern: cfg.gunPattern,
            exclude: cfg.gunExclude,
            prefer: turretNode,
            rank: (name) => cfg.gunPrimary.test(name) ? 2 : cfg.gunAccessory.test(name) ? 0 : 1
        });

        // The gun must be a separate node that does not contain the turret
        if (gunNode && turretNode && (gunNode === turretNode || this.isAncestor(gunNode, turretNode))) {
            gunNode = null;
        }

        const up = new THREE.Vector3(0, 1, 0);
        let turret = null;
        let gun = null;
        let turretPivotWorld = null;
        let gunPivotWorld = null;
        let gunForward = new THREE.Vector3(0, 0, -1);

        // Turret
        if (turretNode) {
            const box = this.getBoxExcluding(turretNode, gunNode);
            const origin = turretNode.getWorldPosition(new THREE.Vector3());
            turretPivotWorld = origin.clone();

            // Use the node origin when it sits near the middle of the turret, otherwise the middle of the turret body
            if (!box.isEmpty()) {
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                const tolerance = Math.max(size.x, size.z) * 0.25;
                if (Math.hypot(origin.x - center.x, origin.z - center.z) > tolerance) {
                    turretPivotWorld.set(center.x, origin.y, center.z);
                }
            }
            turret = this.makeRigPart(turretNode, up.clone().negate(), turretPivotWorld, model);
        }

        // Gun
        if (gunNode) {
            // Make the gun follow the turret when it is not already part of it
            if (turretNode && !this.isAncestor(turretNode, gunNode)) {
                turretNode.attach(gunNode);
                model.updateMatrixWorld(true);
            }

            const gunBox = new THREE.Box3().setFromObject(gunNode);
            const size = gunBox.getSize(new THREE.Vector3());
            const key = size.x >= size.z ? 'x' : 'z';
            const length = Math.max(size.x, size.z) || 1;

            // The end of the gun that is furthest from the turret centre is the muzzle
            const ref = turretPivotWorld || new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
            const sign = (gunBox.max[key] - ref[key]) >= (ref[key] - gunBox.min[key]) ? 1 : -1;
            const rear = sign > 0 ? gunBox.min[key] : gunBox.max[key];

            const forward = new THREE.Vector3();
            forward[key] = sign;
            // Positive angle raises the muzzle
            const pitchAxis = forward.clone().cross(up).normalize();

            // Use the node origin when it is near the back of the gun, otherwise estimate it
            const origin = gunNode.getWorldPosition(new THREE.Vector3());
            const along = ((origin[key] - rear) * sign) / length;
            const inside = gunBox.clone().expandByScalar(length * 0.05).containsPoint(origin);
            let pivotWorld;
            if (inside && along >= -0.05 && along <= 0.35) {
                pivotWorld = origin;
            } else {
                pivotWorld = gunBox.getCenter(new THREE.Vector3());
                pivotWorld[key] = rear + sign * length * 0.12;
            }
            gun = this.makeRigPart(gunNode, pitchAxis, pivotWorld, model);
            gunPivotWorld = pivotWorld.clone();
            gunForward = forward;
        }

        const toModel = (v) => v ? model.worldToLocal(v.clone()) : null;
        const aim = {
            forward: gunForward,
            turretPivot: toModel(turretPivotWorld),
            gunPivot: toModel(gunPivotWorld || turretPivotWorld)
        };
        const rig = (turret || gun) ? { turret, gun, aim } : null;
        model.userData.mvRig = rig;

        if (rig) {
            console.info('[ModelLoader] Turret rig ready:', {
                turret: turretNode ? turretNode.name : null,
                gun: gunNode ? gunNode.name : null
            });
        } else {
            const names = [];
            model.traverse((o) => { if (o !== model && o.name) names.push(o.name); });
            console.info('[ModelLoader] No turret or gun node found, the turret dial is hidden. ' +
                'Set rigConfig.turretNames / rigConfig.gunNames to one of these node names:', names.slice(0, 120));
        }
        return rig;
    }

    poseRigPart(part, radians) {
        part.q.setFromAxisAngle(part.axis, radians);
        part.node.quaternion.copy(part.q).multiply(part.baseQuat);
        part.node.position.copy(part.basePos).sub(part.pivot).applyQuaternion(part.q).add(part.pivot);
    }

    // GLB loading
    loadGLB(url, onProgress) {
        if (!this.gltfLoader) {
            const loader = new THREE.GLTFLoader();
            const dracoLoader = new THREE.DRACOLoader();
            dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
            loader.setDRACOLoader(dracoLoader);
            this.gltfLoader = loader;
        }
        return new Promise((resolve, reject) => {
            const start = performance.now();
            this.gltfLoader.load(url, (glb) => {
                this.loadTimes[url] = performance.now() - start;
                resolve(glb);
            }, onProgress, reject);
        });
    }

    isPlaceholderModel(url) {
        if (!url) return true;
        const path = url.split('?')[0].split('#')[0].toLowerCase();
        return path.includes('/models/placeholder/');
    }

    // Copy of a committed model in its rest pose
    cloneAtRest(base) {
        const rig = this.setupTurretRig(base);
        if (rig) [rig.turret, rig.gun].forEach(part => part && this.poseRigPart(part, 0));
        base.position.copy(base.userData.restPosition);
        base.quaternion.copy(base.userData.restQuaternion);

        // The rig and rest pose hold live objects
        const { mvRig, restPosition, restQuaternion } = base.userData;
        delete base.userData.mvRig;
        const model = base.clone(true);
        base.userData.mvRig = mvRig;
        model.userData.restPosition = restPosition.clone();
        model.userData.restQuaternion = restQuaternion.clone();

        return model;
    }

    // Swaps the turret or gun of model for the donor's
    replacePart(model, donor, kind) {
        delete model.userData.mvRig;
        const rig = this.setupTurretRig(model);
        const donorRig = this.setupTurretRig(donor);
        if (!rig?.[kind] || !donorRig?.[kind]) {
            const error = new Error(`No separate ${kind} node found in one of these models`);
            error.userMessage = error.message;
            throw error;
        }

        const oldNode = rig[kind].node;
        const node = donorRig[kind].node;
        const meshes = [];
        node.traverse(o => { if (o.isMesh) meshes.push(o); });
        model.updateMatrixWorld(true);
        donor.updateMatrixWorld(true);

        // Turn the new part to face the way the old one did
        let yaw = 0;
        if (rig.gun && donorRig.gun) {
            const a = donorRig.aim.forward;
            const b = rig.aim.forward;
            yaw = Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z);
        }

        // Seat the donor's pivot on the old one
        const pivot = kind === 'turret' ? 'turretPivot' : 'gunPivot';
        const from = donorRig.aim[pivot];
        const to = rig.aim[pivot];
        const world = model.matrixWorld.clone()
            .multiply(new THREE.Matrix4().makeTranslation(to.x, to.y, to.z))
            .multiply(new THREE.Matrix4().makeRotationY(yaw))
            .multiply(new THREE.Matrix4().makeTranslation(-from.x, -from.y, -from.z))
            .multiply(donor.matrixWorld.clone().invert())
            .multiply(node.matrixWorld);

        const parent = oldNode.parent;
        parent.matrixWorld.clone().invert().multiply(world)
            .decompose(node.position, node.quaternion, node.scale);
        parent.remove(oldNode);
        parent.add(node);
        return meshes;
    }

    // Quality switch overlay
    showQualityLoadingState(label) {
        this.hideQualityLoadingState(true);

        const el = document.createElement('div');
        el.className = 'model-loading model-loading--quality';
        el.style.cssText = [
            'position:absolute', 'top:0', 'left:0', 'width:100%', 'height:100%',
            'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
            'background:rgba(10,10,10,0.6)', 'backdrop-filter:blur(4px)', '-webkit-backdrop-filter:blur(4px)',
            'color:#fff', 'z-index:15', 'pointer-events:auto', 'opacity:0', 'transition:opacity 0.25s ease'
        ].join(';');
        el.innerHTML = `
            <div class="model-loading-spinner"></div>
            <p class="model-quality-loading-text">${label}...</p>
            <div style="width:180px;height:4px;border-radius:2px;background:rgba(255,255,255,0.2);overflow:hidden;margin-top:6px;">
                <div class="model-quality-loading-bar" style="width:0%;height:100%;background:var(--accent-color, #fff);transition:width 0.2s ease;"></div>
            </div>
        `;
        this.container.appendChild(el);
        this.qualityLoadingElement = el;
        this.qualityLoadingLabel = label;

        requestAnimationFrame(() => { el.style.opacity = '1'; });
    }

    updateQualityProgress(xhr) {
        const el = this.qualityLoadingElement;
        if (!el || !xhr) return;
        const text = el.querySelector('.model-quality-loading-text');
        const bar = el.querySelector('.model-quality-loading-bar');
        const label = this.qualityLoadingLabel || '';

        if (xhr.lengthComputable && xhr.total > 0) {
            const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
            if (bar) bar.style.width = pct + '%';
            if (text) text.textContent = `${label}... ${pct}%`;
        } else if (xhr.loaded) {
            // Server didn't send a size
            if (bar) bar.style.width = '100%';
            if (text) text.textContent = `${label}... ${(xhr.loaded / 1048576).toFixed(1)} MB`;
        }
    }

    showQualityLoadingError(message) {
        const el = this.qualityLoadingElement;
        if (!el) return;
        const text = el.querySelector('.model-quality-loading-text');
        const bar = el.querySelector('.model-quality-loading-bar');
        const spinner = el.querySelector('.model-loading-spinner');
        if (text) text.textContent = message;
        if (bar) bar.style.width = '0%';
        if (spinner) spinner.style.display = 'none';
        setTimeout(() => this.hideQualityLoadingState(), 1800);
    }

    hideQualityLoadingState(immediate = false) {
        const el = this.qualityLoadingElement;
        if (!el) return;
        this.qualityLoadingElement = null;

        if (immediate) {
            if (el.parentNode) el.parentNode.removeChild(el);
            return;
        }
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        setTimeout(() => {
            if (el.parentNode) el.parentNode.removeChild(el);
        }, 300);
    }

    async uploadTextures(root) {
        if (root.userData.texturesUploaded || !this.renderer.initTexture) return;
        const textures = new Set();
        root.traverse((o) => {
            if (!o.isMesh) return;
            this.getMaterials(o).forEach((m) => {
                Object.values(m).forEach((v) => { if (v && v.isTexture) textures.add(v); });
            });
        });
        for (const texture of textures) {
            this.renderer.initTexture(texture);
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        root.userData.texturesUploaded = true;
    }

    // Waits until the overlay has faded in
    async waitForOverlay() {
        await this.waitForNextFrame();
        await new Promise(resolve => setTimeout(resolve, 280));
    }

    // Wait for the next animation frame
    waitForNextFrame() {
        return new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => resolve());
            });
        });
    }

    centerModel(model) {
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        // Center the model
        if (model.position.x !== 0 ) {
            model.position.x = -center.x;
        }
        if (model.position.y !== 0 ) {
            model.position.y = -center.y;
        }
        if (model.position.z !== 0 ) {
            model.position.z = -center.z;
        }
        // Scale the model to fit nicely in view
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 6 / maxDim;
        model.scale.setScalar(scale);

        // Position the model so it sits on the grid
        const boxAfterScale = new THREE.Box3().setFromObject(model);
        const minY = boxAfterScale.min.y;
        model.position.y -= minY;

        // The turntable rotates from this pose
        model.userData.restPosition = model.position.clone();
        model.userData.restQuaternion = model.quaternion.clone();

        if (this.controls) {
            this.controls.target.set(0, model.position.y + 0.3, 0);
            // OrbitControls.update() would pull a free camera back to the orbit, so only run it in orbit mode
            if (this.cameraMode === 'orbit') {
                this.controls.update();
            }
            this.initialTarget = this.controls.target.clone();
        }
        return model;
    }

    updateShadowCasting() {
        if (!this.model) return;

        this.model.traverse((child) => {
            if (!child.isMesh) return;
            // Fully invisible meshes must not leave a shadow behind
            const visible = this.getMaterials(child).some(m => m.opacity > 0);
            child.castShadow = visible ;
            child.receiveShadow = true;
        });
    }

    // Eases the camera and orbit target toward the initial pose every frame
    updateCameraAnimation(delta) {
        const anim = this.cameraAnim;
        if (!anim) return;

        anim.elapsed += delta;
        const t = Math.min(1, anim.elapsed / anim.duration);

        // Ease in-out cubic for a smooth, natural feel
        const eased = t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;

        // Interpolate camera position
        this.camera.position.lerpVectors(anim.fromPosition, anim.toPosition, eased);
        if (anim.freeform) {
            this.camera.quaternion.copy(anim.fromQuat).slerp(anim.toQuat, eased);
        }
        if (anim.fromTarget && anim.toTarget) {
            this.controls.target.lerpVectors(anim.fromTarget, anim.toTarget, eased);
        }

        if (t >= 1) {
            // Snap to exact final values and clear
            this.camera.position.copy(anim.toPosition);
            if (anim.freeform) this.camera.quaternion.copy(anim.toQuat);
            if (anim.toTarget) this.controls.target.copy(anim.toTarget);
            this.cameraAnim = null;
            if (anim.onComplete) anim.onComplete();
        }
    }

    updateFullscreenTip() {
        const btn = this.fullscreenBtn;
        if (!btn) return;
        const isFs = this.container.classList.contains('fullscreen-model');
        const tip = isFs ? 'Exit fullscreen' : 'Enter fullscreen';
        btn.dataset.mvTip = tip;
        btn.setAttribute('aria-label', tip);
    }

    // Camera mode toggle
    toggleCameraMode() {
        this.setCameraMode(this.cameraMode === 'orbit' ? 'free' : 'orbit');
    }

    setCameraMode(mode) {
        if ((mode !== 'orbit' && mode !== 'free') || mode === this.cameraMode) return;

        // Drop any reset / transition that is still running
        this.cameraAnim = null;
        this.cameraMode = mode;

        if (mode === 'free') {
            this.enterFreeCam();
        } else {
            this.exitFreeCam();
        }

        this.updateKeyboardLock();
        this.updateCameraModeButton();
    }

    updateCameraModeButton() {
        const btn = this.cameraModeBtn;
        if (!btn) return;
        const isFree = this.cameraMode === 'free';
        btn.classList.remove('active');
        btn.innerHTML = '<i class="fas fa-video"></i>';
        btn.dataset.mvTip = isFree
            ? 'Free Cam is ON'
            : 'Free Cam is OFF';
    }

    // Free cam
    setupFreeCam() {
        const canvas = this.renderer.domElement;
        const fc = this.freeCam;
        const cfg = this.freeCamConfig;
        const isFree = () => this.cameraMode === 'free';
        const maxPitch = THREE.MathUtils.degToRad(cfg.maxPitchDeg);

        this.freeCamCodes = new Set(Object.values(cfg.keys).flat());

        // Hold any mouse button (or a finger) on the canvas to look around
        canvas.addEventListener('pointerdown', (e) => {
            if (!isFree() || fc.dragging) return;
            this.cancelFreeCamAnimation();
            fc.dragging = true;
            fc.pointerId = e.pointerId;
            fc.lastX = e.clientX;
            fc.lastY = e.clientY;
            try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            canvas.style.cursor = 'grabbing';
            e.preventDefault();
        });

        canvas.addEventListener('pointermove', (e) => {
            if (!fc.dragging || e.pointerId !== fc.pointerId) return;
            const dx = e.clientX - fc.lastX;
            const dy = e.clientY - fc.lastY;
            fc.lastX = e.clientX;
            fc.lastY = e.clientY;
            const cr = Math.cos(fc.roll), sr = Math.sin(fc.roll);
            const turn = dx * cr + dy * sr;
            const tilt = dx * sr - dy * cr;
            fc.yaw -= turn * cfg.lookSpeed;
            fc.pitch = THREE.MathUtils.clamp(fc.pitch + tilt * cfg.lookSpeed, -maxPitch, maxPitch);
        });

        const endLook = (e) => {
            if (!fc.dragging || (e && e.pointerId !== fc.pointerId)) return;
            fc.dragging = false;
            try { canvas.releasePointerCapture(fc.pointerId); } catch (err) { /* ignore */ }
            fc.pointerId = null;
            canvas.style.cursor = isFree() ? 'grab' : '';
        };
        canvas.addEventListener('pointerup', endLook);
        canvas.addEventListener('pointercancel', endLook);
        canvas.addEventListener('lostpointercapture', endLook);
        this.endFreeCamLook = endLook;

        // Any mouse button can look around, so keep the context menu out of the way
        canvas.addEventListener('contextmenu', (e) => {
            if (isFree()) e.preventDefault();
        });

        // Mouse wheel moves the camera along the view direction
        canvas.addEventListener('wheel', (e) => {
            if (!isFree()) return;
            e.preventDefault();
            this.cancelFreeCamAnimation();
            const unit = e.deltaMode === 1 ? 33 : (e.deltaMode === 2 ? 400 : 1);
            const amount = -e.deltaY * unit * cfg.wheelSpeed;
            const cosP = Math.cos(fc.pitch);
            this.camera.position.x += -Math.sin(fc.yaw) * cosP * amount;
            this.camera.position.y += Math.sin(fc.pitch) * amount;
            this.camera.position.z += -Math.cos(fc.yaw) * cosP * amount;
            this.constrainFreeCamPosition();
        }, { passive: false });

        // Keyboard only counts while the pointer is over the viewer
        this.container.addEventListener('pointerenter', () => { fc.hovering = true; });
        this.container.addEventListener('pointerleave', () => { fc.hovering = false; });

        const speedKey = /^(?:Digit|Numpad)([1-9])$/;

        window.addEventListener('keydown', (e) => {
            if (!isFree()) return;
            const speedMatch = speedKey.exec(e.code);
            if (!speedMatch && !this.freeCamCodes.has(e.code)) return;
            // Leave browser shortcuts (Ctrl+R, Ctrl+1, Cmd+...) alone
            if (e.metaKey || e.altKey || e.ctrlKey) return;
            if (this.isTypingTarget(e.target)) return;
            const active = fc.hovering || fc.dragging || this.container.classList.contains('fullscreen-model');
            if (!active) return;

            e.preventDefault();
            this.blurViewerButtons();

            // 1-9 pick the movement speed
            if (speedMatch) {
                this.setFreeCamSpeed(Number(speedMatch[1]));
                return;
            }

            this.pressFreeCamKey(e.code, e.timeStamp);
        });
        window.addEventListener('keyup', (e) => this.releaseFreeCamKey(e.code, e.timeStamp));
        const releaseAll = () => {
            fc.keys.clear();
            fc.pressedAt.clear();
            fc.ignoredKeys.clear();
            fc.lastTap = null;
        };
        window.addEventListener('blur', releaseAll);
        document.addEventListener('visibilitychange', releaseAll);

        // Keyboard Lock
        document.addEventListener('fullscreenchange', () => this.updateKeyboardLock());
        document.addEventListener('webkitfullscreenchange', () => this.updateKeyboardLock());
    }

    pressFreeCamKey(code, time) {
        const fc = this.freeCam;
        // Key repeat of a key that is already down
        if (fc.ignoredKeys.has(code) || fc.keys.has(code)) return;

        this.cancelFreeCamAnimation();
        const tap = fc.lastTap;
        fc.lastTap = null;

        if (tap && tap.code === code && time - tap.time <= this.freeCamConfig.doubleTapMs
            && this.resetFreeCamAxis(code)) {
            fc.ignoredKeys.add(code); // so holding it doesn't undo the reset
            return;
        }
        fc.pressedAt.set(code, time);
        fc.keys.add(code);
    }

    releaseFreeCamKey(code, time) {
        const fc = this.freeCam;
        const downAt = fc.pressedAt.get(code);
        if (downAt !== undefined && time - downAt <= this.freeCamConfig.doubleTapMs) {
            fc.lastTap = { code, time };
        }
        fc.pressedAt.delete(code);
        fc.ignoredKeys.delete(code);
        fc.keys.delete(code);
    }

    // Double tap reset for whatever the key controls
    resetFreeCamAxis(code) {
        const fc = this.freeCam;
        const k = this.freeCamConfig.keys;
        const controls = (a, b) => k[a].includes(code) || k[b].includes(code);

        if (controls('rollLeft', 'rollRight')) fc.rollReset = true;
        else if (controls('up', 'down')) this.resetFreeCamHeight();
        else if (controls('zoomIn', 'zoomOut')) fc.fovTarget = this.freeCamConfig.defaultFov;
        else return false;
        return true;
    }

    isTypingTarget(el) {
        if (!el || !el.tagName) return false;
        const tag = el.tagName.toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
    }

    updateKeyboardLock() {
        const kb = navigator.keyboard;
        if (!kb || !kb.lock) return;
        const fullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
        try {
            if (this.cameraMode === 'free' && fullscreen) {
                const codes = [...this.freeCamCodes].filter((c) => c.startsWith('Key'));
                const p = kb.lock(codes);
                if (p && p.catch) p.catch(() => { /* ignore */ });
            } else {
                kb.unlock();
            }
        } catch (err) { /* ignore */ }
    }

    // Read yaw / pitch / roll back from wherever the camera currently points
    syncFreeCamFromCamera() {
        const fc = this.freeCam;
        const maxPitch = THREE.MathUtils.degToRad(this.freeCamConfig.maxPitchDeg);
        fc.euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
        fc.pitch = THREE.MathUtils.clamp(fc.euler.x, -maxPitch, maxPitch);
        fc.yaw = fc.euler.y;
        fc.roll = fc.euler.z;
        fc.rollReset = false;
        fc.velocity.set(0, 0, 0);
    }

    // The user took over while a free cam reset was flying
    cancelFreeCamAnimation() {
        if (this.cameraMode === 'free' && this.cameraAnim && this.cameraAnim.freeform) {
            this.cameraAnim = null;
            this.syncFreeCamFromCamera();
        }
    }

    enterFreeCam() {
        const fc = this.freeCam;
        // Hand the camera over from OrbitControls without any jump
        if (this.controls) this.controls.enabled = false;
        this.syncFreeCamFromCamera();
        fc.keys.clear();

        const canvas = this.renderer.domElement;
        canvas.style.cursor = 'grab';
        canvas.style.touchAction = 'none';
        this.blurViewerButtons();
        this.showFreeCamHint();
    }

    exitFreeCam() {
        const fc = this.freeCam;
        if (this.endFreeCamLook) this.endFreeCamLook();
        fc.keys.clear();
        fc.velocity.set(0, 0, 0);
        this.hideFreeCamHint();

        const canvas = this.renderer.domElement;
        canvas.style.cursor = '';
        canvas.style.touchAction = 'none';

        if (!this.controls || !this.initialTarget) return;

        // Fly to the nearest valid orbit position around the fixed point and look at it then give the camera back to OrbitControls
        const target = this.initialTarget.clone();
        const toPosition = this.clampToOrbitRange(this.camera.position, target);
        this.controls.target.copy(target);

        this.cameraAnim = {
            freeform: true,
            elapsed: 0,
            duration: this.cameraResetDuration,
            fromPosition: this.camera.position.clone(),
            toPosition,
            fromQuat: this.camera.quaternion.clone(),
            toQuat: this.lookAtQuaternion(toPosition, target),
            fromTarget: null,
            toTarget: null,
            onComplete: () => {
                if (this.cameraMode !== 'orbit') return;
                this.controls.enabled = true;
                this.controls.target.copy(target);
                this.controls.update();
            }
        };
    }

    // Smoothly flies the free camera back to the default pose
    startFreeCamReset() {
        if (!this.initialCameraPosition || !this.initialTarget) return;

        const toPosition = this.clampToOrbitRange(this.initialCameraPosition, this.initialTarget);
        const distance = this.camera.position.distanceTo(toPosition);

        this.freeCam.velocity.set(0, 0, 0);
        this.cameraAnim = {
            freeform: true,
            elapsed: 0,
            // Longer trips take a little longer so they stay smooth
            duration: Math.min(1.2, this.cameraResetDuration + distance * 0.02),
            fromPosition: this.camera.position.clone(),
            toPosition,
            fromQuat: this.camera.quaternion.clone(),
            toQuat: this.lookAtQuaternion(toPosition, this.initialTarget),
            fromTarget: null,
            toTarget: null,
            onComplete: () => this.syncFreeCamFromCamera()
        };
    }

    clampToOrbitRange(position, target) {
        const c = this.controls;
        const sph = new THREE.Spherical().setFromVector3(position.clone().sub(target));
        sph.radius = THREE.MathUtils.clamp(sph.radius, c.minDistance, c.maxDistance);
        sph.phi = THREE.MathUtils.clamp(sph.phi, c.minPolarAngle, c.maxPolarAngle);
        sph.makeSafe();
        const out = new THREE.Vector3().setFromSpherical(sph).add(target);
        out.y = Math.max(out.y, this.groundY);
        return out;
    }

    lookAtQuaternion(position, target) {
        const cam = new THREE.PerspectiveCamera();
        cam.position.copy(position);
        cam.up.set(0, 1, 0);
        cam.lookAt(target);
        return cam.quaternion.clone();
    }

    constrainFreeCamPosition() {
        const fc = this.freeCam;
        const pos = this.camera.position;
        const center = this.initialTarget || this.controls.target;

        fc.offset.copy(pos).sub(center);
        const max = this.freeCamConfig.maxDistance;
        if (fc.offset.length() > max) {
            fc.offset.setLength(max);
            pos.copy(center).add(fc.offset);
        }
        if (pos.y < this.groundY) {
            pos.y = this.groundY;
            if (fc.velocity.y < 0) fc.velocity.y = 0;
        }
    }

    // Eases the height back to where the default view has it
    resetFreeCamHeight() {
        if (!this.initialCameraPosition || !this.initialTarget) return;
        this.freeCam.heightTarget = this.clampToOrbitRange(this.initialCameraPosition, this.initialTarget).y;
    }

    // Zoom only on free cam
    updateZoom(dt) {
        const fc = this.freeCam;
        const cfg = this.freeCamConfig;
        if (!this.camera) return;

        if (this.cameraMode !== 'free') {
            fc.fovTarget = cfg.defaultFov;
            fc.heightTarget = null;
        } else {
            const held = (codes) => codes.some((c) => fc.keys.has(c));
            const dir = (held(cfg.keys.zoomOut) ? 1 : 0) - (held(cfg.keys.zoomIn) ? 1 : 0);
            fc.fovTarget = THREE.MathUtils.clamp(fc.fovTarget + dir * cfg.zoomSpeed * dt, cfg.minFov, cfg.maxFov);
        }

        const diff = fc.fovTarget - this.camera.fov;
        if (diff === 0) return;
        this.camera.fov = Math.abs(diff) < 0.01
            ? fc.fovTarget
            : this.camera.fov + diff * (1 - Math.exp(-cfg.smoothing * dt));
        this.camera.updateProjectionMatrix();
    }

    updateFreeCam(delta) {
        this.updateZoom(Math.min(delta, 0.1));

        // A reset animation owns the camera until it finishes or the user takes over
        if (this.cameraMode !== 'free' || !this.camera || this.cameraAnim) return;

        const fc = this.freeCam;
        const cfg = this.freeCamConfig;
        const dt = Math.min(delta, 0.1);

        const held = (codes) => codes.some((c) => fc.keys.has(c));
        const axis = (pos, neg) => (held(pos) ? 1 : 0) - (held(neg) ? 1 : 0);

        // Q / E roll the camera around its view direction
        const rollInput = axis(cfg.keys.rollLeft, cfg.keys.rollRight);
        fc.roll += rollInput * cfg.rollSpeed * dt;

        // Level out after a double tap on Q / E, the short way round
        if (rollInput !== 0) fc.rollReset = false;
        if (fc.rollReset) {
            const roll = Math.atan2(Math.sin(fc.roll), Math.cos(fc.roll));
            fc.roll = roll * Math.exp(-cfg.smoothing * dt);
            if (Math.abs(fc.roll) < 0.001) {
                fc.roll = 0;
                fc.rollReset = false;
            }
        }

        // Orientation from mouse look + roll
        fc.euler.set(fc.pitch, fc.yaw, fc.roll, 'YXZ');
        this.camera.quaternion.setFromEuler(fc.euler);

        // WASD follows the view direction, Ctrl / Shift move straight up / down in the world
        const fwd = axis(cfg.keys.forward, cfg.keys.back);
        const strafe = axis(cfg.keys.right, cfg.keys.left);
        const vert = axis(cfg.keys.up, cfg.keys.down);

        const q = this.camera.quaternion;
        fc.axisForward.set(0, 0, -1).applyQuaternion(q);
        fc.axisRight.set(1, 0, 0).applyQuaternion(q);
        fc.axisUp.set(0, 1, 0).applyQuaternion(q);

        const desired = fc.desired;
        desired.set(0, 0, 0)
            .addScaledVector(fc.axisForward, fwd)
            .addScaledVector(fc.axisRight, strafe)
            .addScaledVector(fc.axisUp, vert);
        if (desired.lengthSq() > 1) desired.normalize();
        desired.multiplyScalar(cfg.speedLevels[cfg.speedLevel - 1]);

        // Ease toward the wanted velocity so starting and stopping feel smooth
        fc.velocity.lerp(desired, 1 - Math.exp(-cfg.smoothing * dt));
        if (desired.lengthSq() === 0 && fc.velocity.lengthSq() < 1e-6) fc.velocity.set(0, 0, 0);

        this.camera.position.addScaledVector(fc.velocity, dt);

        // Height reset
        if (vert !== 0) fc.heightTarget = null;
        if (fc.heightTarget !== null) {
            const diff = fc.heightTarget - this.camera.position.y;
            this.camera.position.y += diff * (1 - Math.exp(-cfg.smoothing * 0.5 * dt));
            if (Math.abs(diff) < 0.001) fc.heightTarget = null;
        }
        this.constrainFreeCamPosition();
    }

    setFreeCamSpeed(level) {
        const cfg = this.freeCamConfig;
        cfg.speedLevel = THREE.MathUtils.clamp(Math.round(level), 1, cfg.speedLevels.length);
        this.showFreeCamToast('Speed set to ' + cfg.speedLevel, 1400);
    }

    // A focused toolbar button would keep its highlight
    blurViewerButtons() {
        const el = document.activeElement;
        if (el && el !== document.body && el.tagName === 'BUTTON' && this.container.contains(el)) {
            el.blur();
        }
    }

    // Free cam controls box
    showFreeCamHint() {
        const fc = this.freeCam;
        let dismissed = false;
        try { dismissed = localStorage.getItem('mv-freecam-help-hidden') === '1'; } catch (err) { /* storage blocked */ }
        if (dismissed) return;

        if (!fc.helpEl) {
            const binds = [
                [['W', 'A', 'S', 'D'], 'Move'],
                [['R', 'F'], 'Up / down'],
                [['Z', 'X'], 'Zoom in / out'],
                [['Q', 'E'], 'Roll'],
                [['1 – 9'], 'Movement speed'],
                [['Hold mouse'], 'Look around'],
                [['Scroll'], 'Move forward / back']
            ];
            const toRows = (list) => list.map(([keys, action]) => `
                <dt>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</dt>
                <dd>${action}</dd>`).join('');

            const el = document.createElement('div');
            el.className = 'mv-freecam-help';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-label', 'Free cam controls');
            el.innerHTML = `
                <h3>Free Cam controls</h3>
                <dl>${toRows(binds)}</dl>
                <p>Double tap a roll, height or zoom key to reset it</p>
                <label class="mv-freecam-skip">
                    <input type="checkbox"> Don't show this again
                </label>
                <button type="button" class="mv-freecam-ok">OK</button>`;
            const skip = el.querySelector('.mv-freecam-skip input');
            // A focused checkbox would swallow the movement keys
            skip.addEventListener('change', () => skip.blur());
            el.querySelector('.mv-freecam-ok').addEventListener('click', () => {
                if (skip.checked) {
                    try { localStorage.setItem('mv-freecam-help-hidden', '1'); } catch (err) { /* storage blocked */ }
                }
                this.hideFreeCamHint();
            });
            // Scrolling the box must not move the camera or the page
            el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
            this.container.appendChild(el);
            fc.helpEl = el;
        }
        void fc.helpEl.offsetWidth;
        fc.helpEl.classList.add('is-open');
    }

    showFreeCamToast(text, duration) {
        const fc = this.freeCam;
        if (!fc.hintEl) {
            const el = document.createElement('div');
            el.className = 'mv-freecam-hint';
            Object.assign(el.style, {
                position: 'absolute',
                left: '50%',
                bottom: '18px',
                transform: 'translateX(-50%)',
                width: 'max-content',
                maxWidth: 'calc(100% - 32px)',
                padding: '8px 14px',
                borderRadius: '8px',
                background: 'rgba(0, 0, 0, 0.65)',
                color: '#fff',
                fontSize: '12px',
                lineHeight: '1.4',
                textAlign: 'center',
                pointerEvents: 'none',
                zIndex: '6',
                opacity: '0',
                transition: 'opacity 0.3s ease'
            });
            this.container.appendChild(el);
            fc.hintEl = el;
        }
        const el = fc.hintEl;
        el.textContent = text;
        void el.offsetWidth;
        el.style.opacity = '1';
        clearTimeout(fc.hintTimer);
        fc.hintTimer = setTimeout(() => { el.style.opacity = '0'; }, duration);
    }

    hideFreeCamHint() {
        const fc = this.freeCam;
        clearTimeout(fc.hintTimer);
        if (fc.hintEl) fc.hintEl.style.opacity = '0';
        if (fc.helpEl) fc.helpEl.classList.remove('is-open');
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            this.enterFullscreen();
        } else {
            this.exitFullscreen();
        }
    }

    enterFullscreen() {
        // Store current dimensions before entering fullscreen
        this.originalWidth = this.container.clientWidth;
        this.originalHeight = this.container.clientHeight;

        this.container.classList.add('fullscreen-model');
        this.updateFullscreenTip();

        if (this.container.requestFullscreen) {
            this.container.requestFullscreen();
        } else if (this.container.webkitRequestFullscreen) {
            this.container.webkitRequestFullscreen();
        } else if (this.container.msRequestFullscreen) {
            this.container.msRequestFullscreen();
        }

        // Add close button for fullscreen
        const closeBtn = document.createElement('button');
        closeBtn.className = 'fullscreen-close';
        closeBtn.innerHTML = '<i class="fas fa-times"></i>';
        closeBtn.addEventListener('click', () => this.exitFullscreen());
        this.container.appendChild(closeBtn);

        // Force resize after a brief delay to ensure fullscreen is active
        setTimeout(() => {
            this.onWindowResize();
        }, 100);
    }

    exitFullscreen() {
        // Exit fullscreen first
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }

        // Remove fullscreen class
        this.container.classList.remove('fullscreen-model');
        this.updateFullscreenTip();

        // Remove close button
        const closeBtn = this.container.querySelector('.fullscreen-close');
        if (closeBtn) {
            closeBtn.remove();
        }

        // Restore original dimensions and trigger resize
        this.restoreOriginalSize();
    }

    onWindowResize() {
        if (!this.camera || !this.renderer) return;

        // Only update if we're not in fullscreen mode
        if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.msFullscreenElement) {
            const width = this.container.clientWidth;
            const height = this.container.clientHeight;

            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
        } else {
            // In fullscreen, use the full container size
            const width = this.container.clientWidth;
            const height = this.container.clientHeight;

            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
        }
    }

    showLoadingState() {
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'model-loading';
        loadingDiv.innerHTML = `
            <div class="model-loading-spinner"></div>
            <p>Loading workshop...</p>
        `;

        // Make the loading state non-blocking
        loadingDiv.style.pointerEvents = 'none';
        loadingDiv.style.zIndex = '10';

        this.container.appendChild(loadingDiv);
        this.loadingElement = loadingDiv;

        // Allow user interaction with the rest of the page
        this.container.style.pointerEvents = 'auto';

        // Ensure the canvas itself wont block interactions during loading
        if (this.renderer && this.renderer.domElement) {
            this.renderer.domElement.style.pointerEvents = 'auto';
        }
    }

    hideLoadingState() {
        if (!this.loadingElement) return;

        const el = this.loadingElement;
        this.loadingElement = null;

        // Fade out smoothly, then remove from DOM
        el.classList.add('model-loading--hidden');
        el.style.pointerEvents = 'none';

        const removeAfter = 320;
        setTimeout(() => {
            if (el.parentNode) {
                el.parentNode.removeChild(el);
            }
        }, removeAfter);

        // Restore normal pointer events for the container
        this.container.style.pointerEvents = '';

        // Ensure canvas has proper pointer events after loading
        if (this.renderer && this.renderer.domElement) {
            this.renderer.domElement.style.pointerEvents = 'auto';
        }
    }

    showErrorState(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'model-error';
        errorDiv.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <h3>Model Load Error</h3>
            <p>${message}</p>
            <button class="btn-accent mt-4" onclick="location.reload()">Retry</button>
        `;

        // Make error state non-blocking
        errorDiv.style.pointerEvents = 'auto';
        errorDiv.style.zIndex = '20';

        this.container.appendChild(errorDiv);

        // Ensure user can still interact with the page
        this.container.style.pointerEvents = 'auto';
    }

    getMaterials(mesh) {
        return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    const modelViewer = document.getElementById('tank-model-viewer');
    if (modelViewer) {
        if (typeof THREE !== 'undefined') {
            window.modelLoaderInstance = new ModelLoader('tank-model-viewer');
        } else {
            console.error('Three.js is not loaded');
            modelViewer.innerHTML = `
                <div class="model-error">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>3D Engine Not Available</h3>
                    <p>Three.js library failed to load. Please refresh the page.</p>
                </div>
            `;
        }
    }
});

// Handle fullscreen changes globally
document.addEventListener('fullscreenchange', function() {
    const modelViewer = document.getElementById('tank-model-viewer');
    if (!document.fullscreenElement && modelViewer) {
        modelViewer.classList.remove('fullscreen-model');
        const closeBtn = modelViewer.querySelector('.fullscreen-close');
        if (closeBtn) {
            closeBtn.remove();
        }
        // Trigger size restoration when exiting via Escape key
        const modelLoader = window.modelLoaderInstance;
        if (modelLoader && modelLoader.restoreOriginalSize) {
            modelLoader.restoreOriginalSize();
        }
        if (modelLoader && modelLoader.updateFullscreenTip) {
            modelLoader.updateFullscreenTip();
        }
    }
});

document.addEventListener('webkitfullscreenchange', function() {
    const modelViewer = document.getElementById('tank-model-viewer');
    if (!document.webkitFullscreenElement && modelViewer) {
        modelViewer.classList.remove('fullscreen-model');
        const closeBtn = modelViewer.querySelector('.fullscreen-close');
        if (closeBtn) {
            closeBtn.remove();
        }
        // Trigger size restoration when exiting via Escape key
        const modelLoader = window.modelLoaderInstance;
        if (modelLoader && modelLoader.restoreOriginalSize) {
            modelLoader.restoreOriginalSize();
        }
        if (modelLoader && modelLoader.updateFullscreenTip) {
            modelLoader.updateFullscreenTip();
        }
    }
});