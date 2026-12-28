// 3D Model Loader
const MV_DEV_MODE = true;
class ModelLoader {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error('Model container not found:', containerId);
            return;
        }

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.model = null;
        this.modelPath = null;

        this.tankId = document.querySelector('meta[name="tank-id"]').content;

        // SD / HD model switching
        this.modelPathSD = null;
        this.modelPathHD = null;
        this.currentQuality = 'sd';
        this.isSwitchingQuality = false;
        this.modelCache = { sd: null, hd: null };
        this.localModel = null;
        this.swapModel = null;
        this.swapChoice = { turret: '', gun: '' };
        this.swapBoth = true;
        this.tankList = [];
        this.baseQuality = 'sd';
        this.qualityOptions = [
            {
                id: 'sd',
                name: 'SD Model',
                tip: 'Standard detail, loads faster',
                unavailableTip: 'Standard visual model is not available for this tank yet.',
                available: () => true,
                path: () => this.modelPathSD
            },
            {
                id: 'hd',
                name: 'HD Model',
                tip: 'High detail, larger download',
                unavailableTip: 'High detail visual model is not available for this tank yet.',
                available: () => this.hasHDModel(),
                path: () => this.modelPathHD
            }
        ];
        this.qualityDropdown = null;
        this.qualityTrigger = null;
        this.qualityTriggerLabel = null;
        this.qualityMenu = null;
        this.qualityItems = {};
        this.qualityLoadingElement = null;
        this.gltfLoader = null;

        // Environment switching
        this.currentEnvironment = 'default';
        this.environmentDropdown = null;
        this.environmentTrigger = null;
        this.environmentTriggerLabel = null;
        this.environmentMenu = null;
        this.environmentItems = {};
        this.isSwitchingEnvironment = false;
        this.environmentOptions = [
            {
                id: 'default',
                name: 'Showcase',
                tip: 'Default showcase environment',
                unavailableTip: 'Showcase environment is not available.',
                available: () => true
            },
            {
                id: 'exhibition',
                name: 'Exhibition',
                tip: 'HEAT Labs exhibition environment',
                unavailableTip: 'Exhibition environment is not available.',
                available: () => true
            },
            {
                id: 'lightweight',
                name: 'Lightweight',
                tip: 'Flat even lighting, no shadows',
                unavailableTip: 'Lightweight environment is not available.',
                available: () => true
            }
        ];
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
            },
            exhibition: {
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
                        position: [0, 14, 0], target: [0, 0, 0], castShadow: true,
                        shadow: { mapSize: 2048, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 4 }
                    },
                    // Fill light
                    fill: {
                        color: 0xffffff, intensity: 0.3 * Math.PI,
                        position: [0, 14, 0], target: [0, 0, 0], castShadow: false,
                        shadow: { mapSize: 2048, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 4 }
                    },
                    shadowOpacity: 0.45,       // tank shadow on the ground
                    // Lights built into hangar.glb, if it has any. Their names are logged to the console
                    modelLights: {
                        enabled: true,
                        intensityScale: 1,
                        castShadow: false,
                        overrides: {}
                    }
                },
                // 3D scene around the tank. It replaces the studio floor
                scene: {
                    url: "https://cdn4.heatlabs.net/environments/hangar/hangar.glb",
                    fitSize: 40,          // longest horizontal side in viewer units, used when scale is null
                    scale: null,          // set a number to size the hangar by hand
                    rotationY: 0,         // degrees
                    offset: [0, 0, 0]     // nudge after auto placement (x, y, z)
                },
                // Exhibition turntable
                turntable: {
                    names: [],
                    pattern: /platform/i,
                    exclude: null,
                    degreesPerSecond: 8,
                    smoothing: 2
                }
            },
            lightweight: {
                allowUnderside: true,         // camera may go below the floor line
                background: 0x1a1a1a,
                showFloor: false,
                fog: false,
                lighting: {
                    toneMapping: 'none',      // keeps the texture colours as they are
                    exposure: 1,
                    // flat shows the texture colours directly: same on every side, no reflections
                    flat: {
                        brightness: 1,        // lower if too bright
                        shading: 1            // baked shading from the model textures, 0 to 1
                    },
                    hdri: {
                        url: "",
                        intensity: 0,
                        floorIntensity: 0,
                        rotation: 0,
                        showBackground: false,
                        backgroundBlurriness: 0
                    },
                    lightScale: { ambient: 1, key: 1, fill: 1 },
                    // All off. Give one an intensity to switch it on
                    ambient: { color: 0xffffff, intensity: 0 },
                    key: {
                        color: 0xffffff, intensity: 0,
                        position: [0, 14, 0], target: [0, 0, 0], castShadow: false,
                        shadow: { mapSize: 512, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 1 }
                    },
                    fill: {
                        color: 0xffffff, intensity: 0,
                        position: [0, 14, 0], target: [0, 0, 0], castShadow: false,
                        shadow: { mapSize: 512, near: 1, far: 30, size: 6, bias: -0.0004, normalBias: 0.02, radius: 1 }
                    },
                    shadowOpacity: 0
                }
            }
        };
        this.environmentScenes = {};
        this.activeEnvironmentScene = null;

        // Turntable rotation
        this.rotateBtn = null;
        this.turntable = null;
        this.isRotating = false;
        this.spinAngle = 0;
        this.spinSpeed = 0;
        this.spinReturning = false;

        // Top right bar
        this.topbar = null;

        // Toolbar buttons
        this.resetBtn = null;
        this.xrayBtn = null;
        this.fullscreenBtn = null;
        this.cameraModeBtn = null;

        // Camera mode
        this.cameraMode = 'orbit';

        // Free cam settings. Keys are KeyboardEvent.code values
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

        // Turret / gun rig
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
        this.rig = null;
        this.turretAngle = 0;
        this.turretTarget = 0;
        this.gunAngle = 0;
        this.gunTarget = 0;
        this.dialWrap = null;
        this.dialRefs = null;
        this.dialDrag = null;
        this.gaugeDrag = null;
        this.lastDialTap = 0;

        this.mixer = null;
        this.clock = new THREE.Clock();

        // Toggle XRay
        this.xray = false;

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
        this.hdriPromise = null;
        this.envMap = null;
        this.envMapTarget = null;
        this.hdriCache = new Map();
        this.lookAtCamera = false;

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

        // Store initial camera & target state for reset
        this.initialCameraPosition = null;
        this.initialTarget = null;

        // Camera reset animation state
        this.cameraAnim = null;
        this.cameraResetDuration = 0.5;

        // Controls UI container
        this.controlsContainer = null;

        // Dev mode
        this.dev = null;
        this.devBtn = null;
        this.loadTimes = {};

        this.init();
    }

    async init() {
        this.setupScene();
        this.setupCamera();
        this.setupRenderer();
        this.setupControls();
        this.setupFreeCam();
        this.setupLighting();
        this.hdriPromise = this.setupHDRI();
        await this.setupGrid();
        this.createControlsUI();
        await this.fetchModel(this.tankId);
        await this.loadModel();
        this.animate();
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
        const under = allowUnderside || !!this.dev?.flags.hideFloor;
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

    // Public helpers
    async setHDRI(url) {
        this.hdriConfig.url = url;
        this.hdriConfig.enabled = !!url;
        await this.setupHDRI();
    }

    setHDRIEnabled(enabled) {
        this.hdriConfig.enabled = !!enabled;
        if (enabled && !this.envMap) {
            this.setupHDRI();
        } else {
            this.applyHDRIState(!!enabled);
        }
    }

    setHDRIIntensity(value, floorValue) {
        this.hdriConfig.intensity = value;
        if (floorValue !== undefined) this.hdriConfig.floorIntensity = floorValue;
        this.applyEnvIntensity();
    }

    setHDRIBackground(show) {
        this.hdriConfig.showBackground = !!show;
        this.applyHDRIState(this.hdriActive);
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

    createControlsUI() {
        // Bottom right toolbar
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'model-viewer-controls mv-controls-br model-viewer-controls--hidden';
        controlsContainer.style.opacity = '0';
        controlsContainer.style.pointerEvents = 'none';

        // Dev Mode button
        if (MV_DEV_MODE) {
            const devBtn = document.createElement('button');
            devBtn.type = 'button';
            devBtn.className = 'mv-btn mv-dev-btn';
            devBtn.innerHTML = '<i class="fas fa-code"></i>';
            devBtn.dataset.mvTip = 'Dev Mode is OFF';
            devBtn.setAttribute('aria-label', 'Dev Mode');
            devBtn.setAttribute('aria-pressed', 'false');
            devBtn.addEventListener('click', () => this.toggleDevMode());
            controlsContainer.appendChild(devBtn);
            this.devBtn = devBtn;
        }

        // X-Ray button
        const xrayBtn = document.createElement('button');
        xrayBtn.type = 'button';
        xrayBtn.className = 'mv-btn mv-xray-btn';
        xrayBtn.innerHTML = '<i class="fa-regular fa-eye-slash"></i>';
        xrayBtn.dataset.mvTip = 'X-Ray is OFF';
        xrayBtn.setAttribute('aria-label', 'Toggle X-Ray');
        xrayBtn.addEventListener('click', () => this.toggleXRay());

        controlsContainer.appendChild(xrayBtn);
        this.xrayBtn = xrayBtn;

        // Camera mode button
        const cameraModeBtn = document.createElement('button');
        cameraModeBtn.type = 'button';
        cameraModeBtn.className = 'mv-btn mv-camera-btn';
        cameraModeBtn.innerHTML = '<i class="fas fa-video"></i>';
        cameraModeBtn.dataset.mvTip = 'Camera mode: Orbit';
        cameraModeBtn.setAttribute('aria-label', 'Toggle camera mode');
        cameraModeBtn.addEventListener('click', () => {
            this.toggleCameraMode();
            // Let go of focus so the button doesn't keep a highlight
            cameraModeBtn.blur();
        });

        controlsContainer.appendChild(cameraModeBtn);
        this.cameraModeBtn = cameraModeBtn;

        // UI size button, cycles x1 to x5
        const scaleBtn = document.createElement('button');
        scaleBtn.type = 'button';
        scaleBtn.className = 'mv-btn mv-scale-btn';
        scaleBtn.addEventListener('click', () => {
            this.setUIScale((this.uiScaleIndex + 1) % this.uiScales.length);
        });
        controlsContainer.appendChild(scaleBtn);
        this.scaleBtn = scaleBtn;

        // Fullscreen button
        const fullscreenBtn = document.createElement('button');
        fullscreenBtn.type = 'button';
        fullscreenBtn.className = 'mv-btn';
        fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
        fullscreenBtn.dataset.mvTip = 'Enter fullscreen';
        fullscreenBtn.setAttribute('aria-label', 'Enter fullscreen');
        fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

        controlsContainer.appendChild(fullscreenBtn);
        this.fullscreenBtn = fullscreenBtn;

        this.container.appendChild(controlsContainer);
        this.controlsContainer = controlsContainer;
        this.createRotateButton();

        // Top right bar
        const topbar = document.createElement('div');
        topbar.className = 'mv-ui mv-topbar mv-ui--hidden';

        this.container.appendChild(topbar);
        this.topbar = topbar;

        // Top Right Order
        this.createEnvironmentDropdown();
        this.createQualityDropdown();
        this.createTurretDial();

        this.updateQualityButton();
        this.updateEnvironmentButton();
        this.updateCameraModeButton();

        let saved = 0;
        try { saved = Number(localStorage.getItem('mv-ui-scale')) || 0; } catch (err) { /* storage blocked */ }
        this.setUIScale(saved);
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

    // Fade the controls in
    showControls() {
        if (this.controlsContainer) {
            void this.controlsContainer.offsetWidth;
            this.controlsContainer.classList.remove('model-viewer-controls--hidden');
            this.controlsContainer.style.opacity = '';
            this.controlsContainer.style.pointerEvents = '';
        }
        [this.topbar, this.dialWrap].forEach((el) => {
            if (!el) return;
            void el.offsetWidth;
            el.classList.remove('mv-ui--hidden');
        });
    }

    // SD / HD dropdown
    createQualityDropdown() {
        const dropdown = document.createElement('div');
        dropdown.className = 'mv-quality';

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'mv-quality-trigger';
        trigger.disabled = true;
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.innerHTML = `
            <span class="mv-quality-label">SD Visual</span>
            <span class="mv-quality-spinner"></span>
            <i class="fas fa-chevron-down mv-quality-chevron"></i>
        `;
        trigger.addEventListener('click', () => this.toggleQualityMenu());

        const menu = document.createElement('div');
        menu.className = 'mv-quality-menu';
        menu.setAttribute('role', 'listbox');

        this.qualityOptions.forEach((opt) => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'mv-quality-item';
            item.setAttribute('role', 'option');
            item.innerHTML = `
                <span class="mv-q-name">${opt.name}</span>
                <i class="fas fa-check mv-q-check"></i>
            `;
            item.addEventListener('click', () => {
                this.toggleQualityMenu(false);
                this.setQuality(opt.id);
            });
            menu.appendChild(item);
            this.qualityItems[opt.id] = item;
        });

        dropdown.appendChild(trigger);
        dropdown.appendChild(menu);
        (this.topbar || this.container).appendChild(dropdown);

        this.qualityDropdown = dropdown;
        this.qualityTrigger = trigger;
        this.qualityTriggerLabel = trigger.querySelector('.mv-quality-label');
        this.qualityMenu = menu;

        // Close on outside click / Escape
        document.addEventListener('pointerdown', (e) => {
            if (!dropdown.contains(e.target)) this.toggleQualityMenu(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.toggleQualityMenu(false);
        });
    }

    toggleQualityMenu(force) {
        const dropdown = this.qualityDropdown;
        if (!dropdown) return;
        const open = force !== undefined ? !!force : !dropdown.classList.contains('is-open');
        if (open && this.qualityTrigger.disabled) return;
        dropdown.classList.toggle('is-open', open);
        this.qualityTrigger.setAttribute('aria-expanded', String(open));
    }

    // Environment dropdown
    createEnvironmentDropdown() {
        const dropdown = document.createElement('div');
        dropdown.className = 'mv-env';

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'mv-env-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.innerHTML = `
            <span class="mv-env-label">Default</span>
            <span class="mv-env-spinner"></span>
            <i class="fas fa-chevron-down mv-env-chevron"></i>
        `;
        trigger.addEventListener('click', () => this.toggleEnvironmentMenu());

        const menu = document.createElement('div');
        menu.className = 'mv-env-menu';
        menu.setAttribute('role', 'listbox');

        this.environmentOptions.forEach((opt) => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'mv-env-item';
            item.setAttribute('role', 'option');
            item.innerHTML = `
                <span class="mv-e-name">${opt.name}</span>
                <i class="fas fa-check mv-e-check"></i>
            `;
            item.addEventListener('click', () => {
                this.toggleEnvironmentMenu(false);
                this.setEnvironment(opt.id);
            });
            menu.appendChild(item);
            this.environmentItems[opt.id] = item;
        });

        dropdown.appendChild(trigger);
        dropdown.appendChild(menu);
        (this.topbar || this.container).appendChild(dropdown);

        this.environmentDropdown = dropdown;
        this.environmentTrigger = trigger;
        this.environmentTriggerLabel = trigger.querySelector('.mv-env-label');
        this.environmentMenu = menu;

        // Close on outside click / Escape
        document.addEventListener('pointerdown', (e) => {
            if (!dropdown.contains(e.target)) this.toggleEnvironmentMenu(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.toggleEnvironmentMenu(false);
        });
    }

    toggleEnvironmentMenu(force) {
        const dropdown = this.environmentDropdown;
        if (!dropdown) return;
        const open = force !== undefined ? !!force : !dropdown.classList.contains('is-open');
        if (open && this.environmentTrigger.disabled) return;
        dropdown.classList.toggle('is-open', open);
        this.environmentTrigger.setAttribute('aria-expanded', String(open));
    }

    updateEnvironmentButton() {
        const dropdown = this.environmentDropdown;
        if (!dropdown) return;

        const busy = this.isSwitchingEnvironment || this.isSwitchingQuality;
        this.environmentTrigger.disabled = busy;
        if (busy) this.toggleEnvironmentMenu(false);
        dropdown.classList.toggle('is-busy', busy);

        const current = this.environmentOptions.find((opt) => opt.id === this.currentEnvironment);
        this.environmentTriggerLabel.textContent = current ? current.name : '';

        this.environmentOptions.forEach((opt) => {
            const item = this.environmentItems[opt.id];
            const available = opt.available();
            const active = this.currentEnvironment === opt.id;

            item.disabled = !available || busy;
            item.classList.toggle('is-active', active);
            item.setAttribute('aria-selected', String(active));

            // Tooltip text, shown on hover. Unavailable options get the unavailable tip and are greyed out.
            item.dataset.mvTip = available ? opt.tip : (opt.unavailableTip || opt.tip);
        });
    }

    async setEnvironment(environmentId) {
        // No-op if already active (prevents refreshing the current view)
        if (environmentId === this.currentEnvironment) return;
        if (this.isSwitchingEnvironment || this.isSwitchingQuality) return;

        const option = this.environmentOptions.find((opt) => opt.id === environmentId);
        if (!option || !option.available()) return;

        const preset = this.environmentPresets[environmentId];
        this.isSwitchingEnvironment = true;
        this.updateEnvironmentButton();
        this.updateQualityButton();

        try {
            this.showQualityLoadingState(option.name, '');
            await this.waitForOverlay();

            // Load the 3D scene first, so a failed download leaves the current environment as it was
            let nextScene = null;
            if (preset.scene) {
                if (!this.environmentScenes[environmentId]) {
                    const glb = await this.loadGLB(preset.scene.url, (xhr) => this.updateQualityProgress(xhr));
                    this.environmentScenes[environmentId] = this.prepareEnvironmentScene(glb.scene, preset.scene, preset.lighting.modelLights);
                }
                nextScene = this.environmentScenes[environmentId];
            }

            this.currentEnvironment = environmentId;

            // Push the preset's HDRI + floor settings onto the live configs
            this.applyEnvironmentPresetToConfig(environmentId);

            // Reload HDRI (never rejects)
            this.hdriPromise = this.setupHDRI();
            await this.hdriPromise;

            // Rebuild the studio floor only for presets that define one
            if (preset.floor && this.builtFloor !== preset.floor) await this.setupGrid();

            this.showEnvironmentScene(nextScene, preset.showFloor !== false);

            // Dev light helpers don't follow a moved light by themselves
            if (this.dev) this.buildDevHelpers();

            // Re-apply intensity to the model (if any) and floor
            this.applyEnvIntensity();

            // Send new textures to the GPU one per frame, not all in the first render
            if (nextScene) await this.uploadTextures(nextScene);

            // Compile the new shaders without blocking the page, where three.js supports it
            if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera);
            this.renderer.render(this.scene, this.camera);
            await this.waitForNextFrame();
            const bar = this.qualityLoadingElement?.querySelector('.model-quality-loading-bar');
            if (bar) bar.style.width = '100%';
            this.hideQualityLoadingState();
        } catch (error) {
            console.error('Error switching environment:', environmentId, error);
            this.showQualityLoadingError(`Failed to load ${option.name}`);
        } finally {
            this.isSwitchingEnvironment = false;
            this.updateEnvironmentButton();
            this.updateQualityButton();
        }
    }

    // Sizes and places an environment GLB so its floor is at y = 0, under the tank
    prepareEnvironmentScene(root, cfg, lightCfg) {
        if (lightCfg) this.applyModelLights(root, lightCfg);
        const group = new THREE.Group();
        group.name = 'environment-scene';
        group.add(root);
        group.rotation.y = THREE.MathUtils.degToRad(cfg.rotationY || 0);
        group.updateMatrixWorld(true);

        const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
        group.scale.setScalar(cfg.scale || cfg.fitSize / (Math.max(size.x, size.z) || 1));
        group.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        group.position.set(-center.x, -box.min.y, -center.z);
        group.updateMatrixWorld(true);

        // look for the floor under the tank
        const height = box.max.y - box.min.y;
        const ray = new THREE.Raycaster(new THREE.Vector3(0, height * 0.25, 0), new THREE.Vector3(0, -1, 0));
        const hit = ray.intersectObject(group, true)[0];
        if (hit) group.position.y -= hit.point.y;

        const [x, y, z] = cfg.offset || [0, 0, 0];
        group.position.add(new THREE.Vector3(x, y, z));

        root.traverse((o) => {
            if (!o.isMesh) return;
            // A shadow casting roof would leave the tank in the dark
            o.castShadow = false;
            o.receiveShadow = false; // tank shadow is drawn by shadowGround
            this.getMaterials(o).forEach((m) => { m.fog = false; });
        });
        return group;
    }

    // Applies the preset's modelLights settings to lights that came with the GLB
    applyModelLights(root, cfg) {
        root.traverse((o) => {
            if (!o.isLight) return;
            console.info('Environment light:', o.name, o.type, o.intensity);
            o.visible = cfg.enabled;
            o.intensity *= cfg.intensityScale;
            o.castShadow = cfg.castShadow;
            const { color, ...rest } = cfg.overrides[o.name] || {};
            if (color !== undefined) o.color.setHex(color);
            Object.assign(o, rest);
        });
    }

    // Swaps the 3D environment
    showEnvironmentScene(next, showFloor = true) {
        if (this.activeEnvironmentScene) this.scene.remove(this.activeEnvironmentScene);
        this.activeEnvironmentScene = next;
        if (next) this.scene.add(next);
        if (this.floor) this.floor.visible = !next && showFloor;
        if (this.shadowGround) this.shadowGround.position.y = next ? 0.005 : 0;
        this.refreshTurntable();
    }

    // Turntable rig
    refreshTurntable() {
        this.isRotating = false;
        this.spinReturning = false;
        this.spinSpeed = 0;
        this.spinAngle = 0;
        this.applySpinPose();
        this.turntable = null;
        this.updateRotateButton();

        const cfg = this.getActiveEnvironmentPreset().turntable;
        if (!cfg || !this.activeEnvironmentScene) return;

        this.turntable = this.setupTurntable(this.activeEnvironmentScene, cfg);
        this.updateRotateButton();
    }

    // Finds the platform nodes and prepares them to be rotated
    setupTurntable(scene, cfg) {
        if (scene.userData.mvTurntable !== undefined) return scene.userData.mvTurntable;
        scene.updateMatrixWorld(true);

        let nodes = cfg.names.map((n) => scene.getObjectByName(n)).filter(Boolean);
        if (!nodes.length) {
            const matches = [];
            scene.traverse((o) => {
                if (o === scene || !cfg.pattern.test(o.name)) return;
                if (cfg.exclude && cfg.exclude.test(o.name)) return;
                // Children of a matched node already turn with it
                if (matches.some((m) => this.isAncestor(m, o))) return;
                matches.push(o);
            });

            const parts = matches
                .map((node) => ({ node, box: new THREE.Box3().setFromObject(node) }))
                .filter((part) => !part.box.isEmpty());

            const under = ({ box }) => box.min.x <= 0 && box.max.x >= 0 && box.min.z <= 0 && box.max.z >= 0;
            const main = new THREE.Box3();
            parts.filter(under).forEach((part) => main.union(part.box));
            nodes = parts.filter(({ box }) => {
                const c = box.getCenter(new THREE.Vector3());
                return c.x >= main.min.x && c.x <= main.max.x && c.z >= main.min.z && c.z <= main.max.z;
            }).map((part) => part.node);
        }

        let turntable = null;
        if (nodes.length) {
            const box = new THREE.Box3();
            nodes.forEach((node) => box.expandByObject(node));
            const pivot = box.getCenter(new THREE.Vector3());
            const up = new THREE.Vector3(0, 1, 0);
            turntable = {
                pivot,
                parts: nodes.map((node) => this.makeRigPart(node, up, pivot, scene))
            };
            console.info('[ModelLoader] Turntable rig ready:', nodes.map((n) => n.name));
        } else {
            const names = [];
            scene.traverse((o) => { if (o !== scene && o.name) names.push(o.name); });
            console.info('[ModelLoader] No platform node found, the Rotation button is hidden. ' +
                'Set turntable.names to one of these node names:', names.slice(0, 120));
        }
        scene.userData.mvTurntable = turntable;
        return turntable;
    }

    // Turns the platform and the tank
    applySpinPose() {
        const radians = THREE.MathUtils.degToRad(this.spinAngle);
        if (this.turntable) {
            this.turntable.parts.forEach((part) => this.poseRigPart(part, radians));
        }

        const model = this.model;
        if (!model || !model.userData.restPosition) return;
        const { restPosition, restQuaternion } = model.userData;
        model.position.copy(restPosition);
        model.quaternion.copy(restQuaternion);
        if (this.turntable && radians !== 0) {
            const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), radians);
            const pivot = this.turntable.pivot;
            model.position.sub(pivot).applyQuaternion(q).add(pivot);
            model.quaternion.premultiply(q);
        }
        model.updateMatrixWorld(true);
    }

    // Runs every frame
    updateSpin(delta) {
        if (!this.turntable) return;
        const cfg = this.getActiveEnvironmentPreset().turntable;
        if (!cfg) return;

        const dt = Math.min(delta, 0.1);
        const k = 1 - Math.exp(-dt * cfg.smoothing);
        const previous = this.spinAngle;

        if (this.spinReturning) {
            this.spinAngle -= this.spinAngle * (1 - Math.exp(-dt * 8));
            if (Math.abs(this.spinAngle) < 0.01) {
                this.spinAngle = 0;
                this.spinReturning = false;
            }
        } else {
            const wanted = this.isRotating ? cfg.degreesPerSecond : 0;
            this.spinSpeed += (wanted - this.spinSpeed) * k;
            if (!this.isRotating && Math.abs(this.spinSpeed) < 0.01) this.spinSpeed = 0;
            this.spinAngle = (this.spinAngle + this.spinSpeed * dt) % 360;
        }

        if (this.spinAngle !== previous) {
            this.applySpinPose();
        }
    }

    createRotateButton() {
        if (!this.controlsContainer || this.rotateBtn) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mv-btn mv-rotate-btn';
        btn.innerHTML = '<i class="fas fa-rotate"></i>';
        btn.addEventListener('click', () => {
            this.setRotating(!this.isRotating);
            btn.blur();
        });
        // Sits right after the camera mode button
        this.controlsContainer.insertBefore(btn, this.scaleBtn);
        this.rotateBtn = btn;
        this.updateRotateButton();
    }

    setRotating(on) {
        this.isRotating = !!on && !!this.turntable;
        if (this.isRotating) this.spinReturning = false;
        this.updateRotateButton();
    }

    updateRotateButton() {
        const btn = this.rotateBtn;
        if (!btn) return;
        const available = !!this.turntable;
        btn.classList.toggle('active', this.isRotating);
        btn.setAttribute('aria-pressed', String(this.isRotating));
        btn.setAttribute('aria-disabled', String(!available));
        const tip = available
            ? `Rotation is ${this.isRotating ? 'ON' : 'OFF'}`
            : 'Rotation unavailable';
        btn.dataset.mvTip = tip;
        btn.setAttribute('aria-label', available ? 'Toggle rotation' : tip);
    }

    // Turret and gun dial (bottom left)
    createTurretDial() {
        const cfg = this.rigConfig;
        const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

        const wrap = document.createElement('div');
        wrap.className = 'mv-ui mv-dial-wrap mv-dial-wrap--no-rig mv-ui--hidden';

        // Compass ticks, 0 degrees (the hull front) is at the top
        let ticks = '';
        for (let i = 0; i < 24; i++) {
            const a = (i * 15) * Math.PI / 180;
            const major = i % 6 === 0;
            const mid = i % 2 === 0;
            const outer = 56;
            const inner = outer - (major ? 7 : (mid ? 4.5 : 3));
            const x1 = (60 + Math.sin(a) * outer).toFixed(2);
            const y1 = (60 - Math.cos(a) * outer).toFixed(2);
            const x2 = (60 + Math.sin(a) * inner).toFixed(2);
            const y2 = (60 - Math.cos(a) * inner).toFixed(2);
            const cls = 'mv-dial-tick' + (major ? ' mv-dial-tick--major' : '') + (i === 0 ? ' mv-dial-tick--front' : '');
            ticks += `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
        }

        wrap.innerHTML = `
            <div class="mv-shot-bar" role="group" aria-label="Screenshot">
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
            </div>
            <div class="mv-dial-row">
                <div class="mv-dial" data-mv-tip="Change turret angle" aria-hidden="true">
                    <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
                        <circle class="mv-dial-ring" cx="60" cy="60" r="45.5"/>
                        <circle class="mv-dial-ring-hl" cx="60" cy="60" r="45.5"/>
                        <circle class="mv-dial-disc" cx="60" cy="60" r="32"/>
                        <g>${ticks}</g>
                        <g class="mv-dial-heading"><line x1="60" y1="11" x2="60" y2="20"/></g>
                        <rect class="mv-tank-track" x="45" y="42" width="5" height="36" rx="1.6"/>
                        <rect class="mv-tank-track" x="70" y="42" width="5" height="36" rx="1.6"/>
                        <rect class="mv-tank-hull" x="49" y="43" width="22" height="34" rx="4"/>
                        <g class="mv-tank-turret">
                            <rect class="mv-tank-barrel" x="58.6" y="33" width="2.8" height="27" rx="1.2"/>
                            <circle class="mv-tank-body" cx="60" cy="60" r="9"/>
                        </g>
                    </svg>
                </div>
                <div class="mv-gauge" data-mv-tip="Change gun angle" aria-hidden="true">
                    <span>+</span>
                    <div class="mv-gauge-track">
                        <div class="mv-gauge-zero"></div>
                        <div class="mv-gauge-dot"></div>
                    </div>
                    <span>&minus;</span>
                </div>
                <button type="button" class="mv-btn mv-btn--sm mv-look-btn" data-mv-tip="Aim turret and gun at camera" aria-label="Look at Me" aria-pressed="false">
                    <svg class="mv-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
                </button>
            </div>
            <div class="mv-dial-footer">
                <div class="mv-dial-readout">
                    <span class="mv-read-turret-wrap">Turret<b class="mv-read-turret">000&deg;</b></span>
                    <span class="mv-read-gun-wrap">Gun<b class="mv-read-gun">+00.0&deg;</b></span>
                </div>
                <button type="button" class="mv-btn mv-btn--sm mv-reset-btn" data-mv-tip="Reset camera, turret and gun" aria-label="Reset view">
                    <svg class="mv-icon" viewBox="16 24 464 464" aria-hidden="true" focusable="false"><path fill="currentColor" d="M48.5 224L40 224c-13.3 0-24-10.7-24-24L16 72c0-9.7 5.8-18.5 14.8-22.2s19.3-1.7 26.2 5.2L98.6 96.6c87.6-86.5 228.7-86.2 315.8 1c87.5 87.5 87.5 229.3 0 316.8s-229.3 87.5-316.8 0c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0c62.5 62.5 163.8 62.5 226.3 0s62.5-163.8 0-226.3c-62.2-62.2-162.7-62.5-225.3-1L185 183c6.9 6.9 8.9 17.2 5.2 26.2s-12.5 14.8-22.2 14.8L48.5 224z"/></svg>
                </button>
            </div>
        `;

        this.container.appendChild(wrap);
        this.dialWrap = wrap;

        // Reset view button lives in the readout row
        const resetBtn = wrap.querySelector('.mv-reset-btn');
        resetBtn.addEventListener('click', () => this.resetView());
        this.resetBtn = resetBtn;

        this.setupScreenshotBar(wrap);

        this.lookBtn = wrap.querySelector('.mv-look-btn');
        this.lookBtn.addEventListener('click', () => this.setLookAtCamera(!this.lookAtCamera));

        const dial = wrap.querySelector('.mv-dial');
        this.dialRefs = {
            dial,
            heading: wrap.querySelector('.mv-dial-heading'),
            turret: wrap.querySelector('.mv-tank-turret'),
            dot: wrap.querySelector('.mv-gauge-dot'),
            zero: wrap.querySelector('.mv-gauge-zero'),
            turretRead: wrap.querySelector('.mv-read-turret'),
            gunRead: wrap.querySelector('.mv-read-gun')
        };

        // Zero line on the elevation gauge
        const range = cfg.gunMaxDeg - cfg.gunMinDeg;
        this.dialRefs.zero.style.top = ((cfg.gunMaxDeg / range) * 100) + '%';

        // Pointer geometry
        const geometry = () => {
            const r = dial.getBoundingClientRect();
            return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 };
        };
        // The outer ring turns the turret, the inner disc moves the gun
        const zoneAt = (e) => {
            const g = geometry();
            return Math.hypot(e.clientX - g.cx, e.clientY - g.cy) / g.R > 0.55 ? 'turret' : 'gun';
        };
        const angleAt = (e, g) => Math.atan2(e.clientX - g.cx, -(e.clientY - g.cy)) * 180 / Math.PI;

        const clearHover = () => dial.classList.remove('is-hover-turret');

        dial.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            if (!this.rig) return;
            // Only the outer ring is interactive, the centre is just decoration
            if (zoneAt(e) !== 'turret' || !this.rig.turret) return;
            const zone = 'turret';
            this.setLookAtCamera(false);

            e.preventDefault();
            e.stopPropagation();
            try { dial.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }

            const g = geometry();
            this.dialDrag = {
                id: e.pointerId,
                zone,
                lastAngle: angleAt(e, g),
                startX: e.clientX,
                startY: e.clientY,
                moved: false
            };
            clearHover();
            dial.classList.add('is-dragging-' + zone);
        });

        dial.addEventListener('pointermove', (e) => {
            const drag = this.dialDrag;
            if (!drag || drag.id !== e.pointerId) {
                // Hover feedback (mouse only)
                if (!drag && this.rig && e.pointerType === 'mouse') {
                    dial.classList.toggle('is-hover-turret', zoneAt(e) === 'turret' && !!this.rig.turret);
                }
                return;
            }

            if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) drag.moved = true;
            const g = geometry();

            // Follow the pointer around the ring using the change in angle, so nothing jumps on press
            const a = angleAt(e, g);
            let d = a - drag.lastAngle;
            if (d > 180) d -= 360;
            else if (d < -180) d += 360;
            drag.lastAngle = a;
            this.turretTarget += d;
        });

        const endDrag = (e) => {
            const drag = this.dialDrag;
            if (!drag || (e && drag.id !== e.pointerId)) return;
            this.dialDrag = null;
            dial.classList.remove('is-dragging-turret');
            try { dial.releasePointerCapture(drag.id); } catch (err) { /* ignore */ }

            // Keep the numbers small without any visible change
            const shift = (((this.turretTarget % 360) + 360) % 360) - this.turretTarget;
            this.turretTarget += shift;
            this.turretAngle += shift;

            // Double click / double tap resets the turret and gun
            if (!drag.moved) {
                const now = performance.now();
                if (now - this.lastDialTap < 320) {
                    this.lastDialTap = 0;
                    this.resetRig();
                } else {
                    this.lastDialTap = now;
                }
            }
        };
        dial.addEventListener('pointerup', endDrag);
        dial.addEventListener('pointercancel', endDrag);
        dial.addEventListener('pointerleave', clearHover);
        dial.addEventListener('contextmenu', (e) => e.preventDefault());

        // Elevation slider
        const gauge = wrap.querySelector('.mv-gauge');
        const track = wrap.querySelector('.mv-gauge-track');
        const valueAt = (clientY, offset) => {
            const r = track.getBoundingClientRect();
            const t = clamp((clientY - offset - r.top) / r.height, 0, 1);
            return cfg.gunMaxDeg - t * (cfg.gunMaxDeg - cfg.gunMinDeg);
        };

        track.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            if (!this.rig || !this.rig.gun) return;

            e.preventDefault();
            e.stopPropagation();
            try { track.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }

            // Grabbing the handle keeps it where it is, pressing elsewhere on the track moves it there
            const handle = this.dialRefs.dot.getBoundingClientRect();
            const handleY = handle.top + handle.height / 2;
            const offset = Math.abs(e.clientY - handleY) <= handle.height / 2 + 4 ? e.clientY - handleY : 0;

            this.setLookAtCamera(false);
            this.gaugeDrag = { id: e.pointerId, offset };
            gauge.classList.add('is-dragging');
            this.gunTarget = valueAt(e.clientY, offset);
        });

        track.addEventListener('pointermove', (e) => {
            const drag = this.gaugeDrag;
            if (!drag || drag.id !== e.pointerId) return;
            this.gunTarget = valueAt(e.clientY, drag.offset);
        });

        const endGauge = (e) => {
            const drag = this.gaugeDrag;
            if (!drag || drag.id !== e.pointerId) return;
            this.gaugeDrag = null;
            gauge.classList.remove('is-dragging');
            try { track.releasePointerCapture(drag.id); } catch (err) { /* ignore */ }
        };
        track.addEventListener('pointerup', endGauge);
        track.addEventListener('pointercancel', endGauge);
        track.addEventListener('contextmenu', (e) => e.preventDefault());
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
        const busy = this.isCapturing || this.isSwitchingEnvironment || this.isSwitchingQuality;
        if (busy || !this.model) return;

        const { resolution, background } = this.screenshot;
        const { width, height, tiles } = this.screenshotSizes[resolution];
        this.isCapturing = true;
        button.disabled = true;
        button.classList.add('is-busy');

        try {
            // Let the spinner show before the page gets busy
            await this.waitForNextFrame();
            if (this.isSwitchingEnvironment || this.isSwitchingQuality) return;

            // Screenshots are never saved without the logo
            const logo = await this.loadWatermark();
            if (this.isSwitchingEnvironment || this.isSwitchingQuality) return;

            const image = this.renderScreenshot(width, height, tiles, background);
            this.drawWatermark(image, logo);
            const blob = await new Promise(resolve => image.toBlob(resolve, 'image/png'));
            image.width = image.height = 0; // free the memory
            if (!blob) throw new Error('The browser could not create an image this large');

            const source = this.currentQuality === 'local' ? this.localModel.name : this.modelPath || 'tank';
            const name = source.split('/').pop().replace(/(_[sh]d)?\.glb.*$/i, '');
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

        // Dev helpers
        const hidden = withBackground ? [] : [this.floor, this.shadowGround, this.activeEnvironmentScene];
        const wasVisible = hidden.map((o) => o?.visible);
        let restoreDevView = null;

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

            restoreDevView = this.dev && this.applyDevView();

            for (let y = 0; y < tiles; y++) {
                for (let x = 0; x < tiles; x++) {
                    camera.setViewOffset(width, height, x * tileW, y * tileH, tileW, tileH);
                    renderer.render(this.scene, camera);
                    ctx.drawImage(renderer.domElement, x * tileW, y * tileH);
                }
            }
        } finally {
            if (restoreDevView) restoreDevView();
            camera.clearViewOffset();
            camera.aspect = old.aspect;
            camera.fov = old.fov;
            camera.updateProjectionMatrix();
            this.scene.background = old.background;
            renderer.setClearColor(old.clearColor, old.clearAlpha);
            hidden.forEach((o, i) => { if (o) o.visible = wasVisible[i]; });
            renderer.setPixelRatio(old.pixelRatio);
            renderer.setSize(old.size.x, old.size.y, false);
            const restoreScreenView = this.dev && this.applyDevView();
            renderer.render(this.scene, camera);
            if (restoreScreenView) restoreScreenView();
        }
        return output;
    }

    // Shows or hides the dial depending on what the current model offers
    refreshDialState() {
        const wrap = this.dialWrap;
        if (!wrap) return;
        const rig = this.rig;
        // Without a rig only the reset button stays visible
        wrap.classList.toggle('mv-dial-wrap--no-rig', !rig);
        wrap.classList.toggle('mv-dial-wrap--no-gun', !(rig && rig.gun));
        wrap.classList.toggle('mv-dial-wrap--no-turret', !(rig && rig.turret));
        this.updateDialVisual();
    }

    updateDialVisual() {
        const refs = this.dialRefs;
        if (!refs) return;
        const cfg = this.rigConfig;
        const t = this.turretAngle;
        const g = this.gunAngle;

        refs.heading.setAttribute('transform', `rotate(${t.toFixed(2)} 60 60)`);
        refs.turret.setAttribute('transform', `rotate(${t.toFixed(2)} 60 60)`);

        const span = cfg.gunMaxDeg - cfg.gunMinDeg;
        const pct = ((cfg.gunMaxDeg - Math.min(cfg.gunMaxDeg, Math.max(cfg.gunMinDeg, g))) / span) * 100;
        refs.dot.style.top = pct + '%';

        const wrapped = ((t % 360) + 360) % 360;
        refs.turretRead.textContent = String(Math.round(wrapped) % 360).padStart(3, '0') + '\u00b0';
        refs.gunRead.textContent = (g < -0.05 ? '\u2212' : '+') + Math.abs(g).toFixed(1).padStart(4, '0') + '\u00b0';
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

    // Bounding box of a node's meshes, optionally leaving out one sub-tree (the gun)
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

    // Finds the turret and gun in a model and prepares them to be rotated. Result is cached on the model.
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

    applyRigPose() {
        const rig = this.rig;
        if (!rig) return;
        if (rig.turret) this.poseRigPart(rig.turret, THREE.MathUtils.degToRad(this.turretAngle));
        if (rig.gun) this.poseRigPart(rig.gun, THREE.MathUtils.degToRad(this.gunAngle));
    }

    setLookAtCamera(on) {
        this.lookAtCamera = !!on;
        const btn = this.lookBtn;
        if (!btn) return;
        btn.setAttribute('aria-pressed', String(this.lookAtCamera));
        btn.classList.toggle('active', this.lookAtCamera);
    }

    // Sets the turret and gun targets so the barrel points at the camera
    aimAtCamera() {
        const aim = this.rig.aim;
        if (!aim || !this.model || !this.camera) return;

        this.model.updateMatrixWorld();
        const cam = this.model.worldToLocal(this.camera.position.clone());
        const f = aim.forward;
        const up = new THREE.Vector3(0, 1, 0);
        const gunPivot = aim.gunPivot.clone();

        if (this.rig.turret) {
            const d = cam.clone().sub(aim.turretPivot);
            // Angle from the gun's rest direction to the camera, counter clockwise seen from above
            const yaw = Math.atan2(f.z * d.x - f.x * d.z, f.x * d.x + f.z * d.z);
            // Dial angles run clockwise. Take the shortest way round
            const wanted = -THREE.MathUtils.radToDeg(yaw);
            this.turretTarget += ((((wanted - this.turretTarget) % 360) + 540) % 360) - 180;
            // The gun's pivot swings round with the turret (if this isnt ABV)
            gunPivot.sub(aim.turretPivot).applyAxisAngle(up, yaw).add(aim.turretPivot);
        }

        if (this.rig.gun) {
            const d = cam.sub(gunPivot);
            this.gunTarget = THREE.MathUtils.radToDeg(Math.atan2(d.y, Math.hypot(d.x, d.z)));
        }
    }

    // Eases the model toward the dial every frame
    updateRig(delta) {
        if (!this.rig) return;

        // Dev rig override ignores limits
        if (this.dev?.flags.rigManual) {
            this.turretAngle = this.dev.manual.turret;
            this.gunAngle = this.dev.manual.gun;
            this.applyRigPose();
            this.updateDialVisual();
            return;
        }

        const cfg = this.rigConfig;
        if (this.lookAtCamera) this.aimAtCamera();
        this.gunTarget = Math.min(cfg.gunMaxDeg, Math.max(cfg.gunMinDeg, this.gunTarget));

        const k = 1 - Math.exp(-delta * cfg.smoothing);
        const step = (current, target) => {
            const d = target - current;
            return Math.abs(d) < 0.005 ? target : current + d * k;
        };
        const t = step(this.turretAngle, this.turretTarget);
        const g = step(this.gunAngle, this.gunTarget);

        if (t !== this.turretAngle || g !== this.gunAngle) {
            this.turretAngle = t;
            this.gunAngle = g;
            this.applyRigPose();
            this.updateDialVisual();
        }
    }

    // Sends the turret and gun back to their original pose by the shortest way round
    resetRig() {
        this.setLookAtCamera(false);
        const shift = (((this.turretTarget + 180) % 360 + 360) % 360 - 180) - this.turretTarget;
        this.turretTarget += shift;
        this.turretAngle += shift;
        this.turretTarget = 0;
        this.gunTarget = Math.min(this.rigConfig.gunMaxDeg, Math.max(this.rigConfig.gunMinDeg, 0));
    }

    async fetchModel(id) {
        try {
            const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
            const tanksData = await tanksResponse.json();
            this.tankList = tanksData;

            try {
                const tank = tanksData.find(t => t.id.toString() === id.toString());
                if (tank) {
                    if (tank.modelSD) {
                        this.modelPath = tank.modelSD;
                    } else {
                        console.warn('No modelSD for tank ID:', id, '- using default model path');
                    }
                    this.modelPathSD = this.modelPath;

                    // HD is only stored here, it is NOT downloaded until the user clicks the SD / HD button
                    this.modelPathHD = tank.modelHD || null;
                }
            } catch (error){
                console.error('Error in find ID: ',error);
            }

        } catch (error) {
            console.error('Could not fetch tank model with ID:', id);
            console.error('Fetch Error: ',error);

        }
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
        const file = url.split('?')[0].split('#')[0].split('/').pop().toLowerCase();
        return file === 'placeholder.glb';
    }

    hasHDModel() {
        return !!this.modelPathHD
            && !this.isPlaceholderModel(this.modelPathHD)
            && this.modelPathHD !== this.modelPathSD;
    }

    updateQualityButton() {
        const dropdown = this.qualityDropdown;
        if (!dropdown) return;

        const ready = !!this.model;
        const busy = this.isSwitchingQuality || this.isSwitchingEnvironment;

        dropdown.classList.toggle('is-busy', busy);
        this.qualityTrigger.disabled = !ready || busy;
        this.qualityTrigger.setAttribute('aria-label', busy ? 'Loading model' : 'Model quality');
        if (!ready || busy) this.toggleQualityMenu(false);

        // The trigger shows the option that is currently displayed
        const current = this.qualityOptions.find((opt) => opt.id === this.currentQuality);
        this.qualityTriggerLabel.textContent = current ? current.name : this.currentQuality === 'swap' ? 'Turret Swap' : 'Local Model';

        this.qualityOptions.forEach((opt) => {
            const item = this.qualityItems[opt.id];
            const available = opt.available();
            const active = this.currentQuality === opt.id;

            item.disabled = !available || busy;
            item.classList.toggle('is-active', active);
            item.setAttribute('aria-selected', String(active));

            // Tooltip text, shown on hover
            item.dataset.mvTip = available ? opt.tip : (opt.unavailableTip || opt.tip);
        });
    }

    toggleQuality() {
        return this.setQuality(this.currentQuality === 'sd' ? 'hd' : 'sd');
    }

    async setQuality(quality) {
        if (this.isSwitchingQuality || this.isSwitchingEnvironment) return;
        if (quality === this.currentQuality || !this.model) return;

        const option = this.qualityOptions.find((opt) => opt.id === quality);
        if (!option || !option.available()) return;

        const label = quality.toUpperCase();
        const url = option.path();
        const needsLoad = !this.modelCache[quality];

        this.isSwitchingQuality = true;
        this.updateQualityButton();
        this.updateEnvironmentButton();

        try {
            // Only download the model the first time it is requested
            if (needsLoad) {
                this.showQualityLoadingState(label);
                const glb = await this.loadGLB(url, (xhr) => this.updateQualityProgress(xhr));
                this.modelCache[quality] = this.centerModel(glb.scene);
                this.setupTurretRig(this.modelCache[quality]);
            }

            this.showModel(this.modelCache[quality], quality);
            await this.waitForNextFrame();
            this.hideQualityLoadingState();
        } catch (error) {
            console.error(`Error loading ${label} model:`, error);
            this.showQualityLoadingError(`Failed to load ${label} model`);
        } finally {
            this.isSwitchingQuality = false;
            this.updateQualityButton();
            this.updateEnvironmentButton();
        }
    }

    // Swaps the tank on screen
    showModel(next, quality) {
        // X-ray is applied per model
        const wasXray = this.xray;
        if (wasXray) this.toggleXRay();

        this.scene.remove(this.model);
        this.scene.add(next);
        this.model = next;
        this.currentQuality = quality;
        if (quality === 'sd' || quality === 'hd') this.baseQuality = quality;

        // Keep the current spin so the swap isn't visible as a jump
        this.applySpinPose();

        // Carry the current turret and gun pose over to the new model
        this.rig = this.setupTurretRig(next);
        this.applyRigPose();
        this.refreshDialState();

        this.updateShadowCasting();
        this.applyEnvIntensity();
        if (wasXray) this.toggleXRay();
        if (quality !== 'swap') this.swapChoice = { turret: '', gun: '' };
        this.dev?.fillDonors?.();

        this.renderer.render(this.scene, this.camera);
    }

    // Previews a GLB from disk
    async parseLocalFile(file) {
        const buffer = await file.arrayBuffer();
        const glb = await new Promise((resolve, reject) => this.gltfLoader.parse(buffer, '', resolve, reject));
        return glb.scene;
    }

    // Shows the loading overlay around a Dev Mode model job and reports failures
    async runModelJob(name, job) {
        if (this.isSwitchingQuality || this.isSwitchingEnvironment || this.isCapturing || !this.model) return;

        this.isSwitchingQuality = true;
        this.updateQualityButton();
        this.updateEnvironmentButton();

        try {
            this.showQualityLoadingState(name);
            await this.waitForOverlay();

            const start = performance.now();
            await job();
            this.loadTimes.local = performance.now() - start;

            this.devLog('Model loaded', name);
            await this.waitForNextFrame();
            this.hideQualityLoadingState();
        } catch (error) {
            console.error('Error loading model:', error);
            this.devLog('Model failed', `${name}\n${error?.message || error}`);
            this.showQualityLoadingError(error?.userMessage || 'Failed to load model');
        } finally {
            this.isSwitchingQuality = false;
            this.updateQualityButton();
            this.updateEnvironmentButton();
        }
    }

    // Previews a whole GLB from disk
    loadLocalModel(file) {
        return this.runModelJob('Local', async () => {
            const model = this.centerModel(await this.parseLocalFile(file));
            const previous = this.localModel?.model;
            this.localModel = { name: file.name, bytes: file.size, model };
            this.showModel(model, 'local');
            if (previous) this.disposeModel(previous);
        });
    }

    // Find donor parts
    getSwapDonors() {
        const key = this.baseQuality === 'hd' ? 'modelHD' : 'modelSD';
        const baseUrl = this.baseQuality === 'hd' ? this.modelPathHD : this.modelPathSD;
        return this.tankList
            .filter(t => t.id.toString() !== this.tankId.toString() &&
                !this.isPlaceholderModel(t[key]) && t[key] !== baseUrl)
            .map(t => ({ id: t.id.toString(), name: t.name, url: t[key] }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    // Rebuilds the viewed tank with the chosen turret and gun, SD with SD and HD with HD
    async applySwap(choice) {
        // With "both" on, the gun is whatever the turret brings
        const swapBoth = this.swapBoth;
        const turretId = choice.turret;
        const gunId = swapBoth ? '' : choice.gun;
        const donors = this.getSwapDonors();
        const turretTank = donors.find(t => t.id === turretId);
        const gunTank = donors.find(t => t.id === gunId);
        const base = this.modelCache[this.baseQuality];

        if (!turretTank && !gunTank) {
            if (this.currentQuality === 'swap' && !this.isSwitchingQuality) {
                this.showModel(base, this.baseQuality);
                this.updateQualityButton();
            }
        } else {
            const names = [
                turretTank && `${swapBoth ? 'Turret + gun' : 'Turret'}: ${turretTank.name}`,
                gunTank && `Gun: ${gunTank.name}`
            ].filter(Boolean).join(', ');

            await this.runModelJob(names, async () => {
                let bytes = 0;
                const load = async (tank) => {
                    const glb = await this.loadGLB(tank.url, (xhr) => this.updateQualityProgress(xhr));
                    const entry = performance.getEntriesByName(new URL(tank.url, location.href).href).pop();
                    bytes += entry ? entry.encodedBodySize || entry.transferSize : 0;
                    return glb.scene;
                };
                const turretDonor = turretTank && await load(turretTank);
                const gunDonor = gunTank && await load(gunTank);
                const { model, meshes } = this.buildSwap(base, turretDonor, gunDonor, swapBoth);
                const previous = this.swapModel?.meshes || [];
                this.swapModel = { name: names, bytes, model, meshes };
                this.showModel(model, 'swap');
                previous.forEach(mesh => this.disposeModel(mesh));
            });
        }
        this.dev?.fillDonors?.();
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

        // If anything below fails
        if (base === this.model) {
            this.applySpinPose();
            this.applyRigPose();
        }
        return model;
    }

    // Builds a copy of base with parts from the donors
    buildSwap(base, turretDonor, gunDonor, swapBoth) {
        const model = this.cloneAtRest(base);
        const meshes = []; // donor meshes, freed when the swap is replaced

        if (turretDonor) meshes.push(...this.replacePart(model, turretDonor, 'turret'));
        if (!swapBoth) {
            if (gunDonor) meshes.push(...this.replacePart(model, gunDonor, 'gun'));
            else if (turretDonor) this.replacePart(model, this.cloneAtRest(base), 'gun');
        }

        // Rig the finished model while it is still at rest
        delete model.userData.mvRig;
        this.setupTurretRig(model);
        return { model, meshes };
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

    // Frees the GPU memory of a model that is no longer shown
    disposeModel(model) {
        model.traverse((o) => {
            if (!o.isMesh) return;
            o.geometry.dispose();
            this.getMaterials(o).forEach((m) => {
                Object.values(m).forEach(v => { if (v && v.isTexture && v !== this.envMap) v.dispose(); });
                m.dispose();
            });
        });
    }

    // Quality switch overlay
    showQualityLoadingState(label, noun = 'Model') {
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
            <p class="model-quality-loading-text">Loading ${label} ${noun}...</p>
            <div style="width:180px;height:4px;border-radius:2px;background:rgba(255,255,255,0.2);overflow:hidden;margin-top:6px;">
                <div class="model-quality-loading-bar" style="width:0%;height:100%;background:var(--accent-color, #fff);transition:width 0.2s ease;"></div>
            </div>
        `;
        this.container.appendChild(el);
        this.qualityLoadingElement = el;
        this.qualityLoadingLabel = `${label} ${noun}`.trim();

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
            if (text) text.textContent = `Loading ${label}... ${pct}%`;
        } else if (xhr.loaded) {
            // Server didn't send a size
            if (bar) bar.style.width = '100%';
            if (text) text.textContent = `Loading ${label}... ${(xhr.loaded / 1048576).toFixed(1)} MB`;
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

    async loadModel(){
        this.showLoadingState();
        try {
            const glb = await this.loadGLB(this.modelPath);
            this.model = this.centerModel(glb.scene);
            this.modelCache.sd = this.model;
            this.currentQuality = 'sd';

            // Find the turret and gun so the dial can drive them
            this.rig = this.setupTurretRig(this.model);
            this.applyRigPose();

            this.scene.add(this.model);
            this.updateShadowCasting();

            // Make sure the HDRI is ready (it never rejects) and the model's materials use it
            if (this.hdriPromise) {
                await this.hdriPromise;
            }
            this.applyEnvIntensity();

            // Force one render so the model is actually visible
            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera);
            }

            // Wait for the next animation frame so the model is visible before hiding the spinner
            await this.waitForNextFrame();

            // Hide the spinner, then fade the controls in
            this.hideLoadingState();
            this.refreshDialState();
            this.showControls();
            this.updateQualityButton();
            this.updateEnvironmentButton();
            this.updateCameraModeButton();
        } catch (error) {
            console.error('Error loading model:', error);
            this.hideLoadingState();
            this.showErrorState('Failed to load 3D model');
        }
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
            child.castShadow = visible && !this.xray;
            child.receiveShadow = true;
        });
    }

    toggleXRay() {
        this.xray = !this.xray;

        this.model.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            this.getMaterials(child).forEach((mat) => {
                if (this.xray) {
                    if (mat.userData.xrayRest || mat.opacity === 0) return;
                    const { transparent, opacity, depthWrite } = mat;
                    mat.userData.xrayRest = { transparent, opacity, depthWrite };
                    Object.assign(mat, { transparent: true, opacity: 0.25, depthWrite: false });
                } else if (mat.userData.xrayRest) {
                    Object.assign(mat, mat.userData.xrayRest);
                    delete mat.userData.xrayRest;
                } else {
                    return;
                }
                mat.needsUpdate = true;
            });
        });
        this.updateShadowCasting();

        const xrayBtn = this.xrayBtn;
        if (xrayBtn) {
            xrayBtn.classList.toggle('active', this.xray);
            xrayBtn.innerHTML = this.xray
                ? '<i class="fa-solid fa-eye"></i>'
                : '<i class="fa-regular fa-eye-slash"></i>';
            xrayBtn.dataset.mvTip = `X-Ray is ${this.xray ? 'ON' : 'OFF'}`;
        }
    }

    // Smoothly resets the camera, model rotation and turret/gun pose
    resetView() {
        this.freeCam.fovTarget = this.freeCamConfig.defaultFov;
        this.freeCam.heightTarget = null;
        if (this.cameraMode === 'free') {
            // Free cam: just fly smoothly back to the default pose
            this.startFreeCamReset();
        } else if (this.controls && this.initialCameraPosition && this.initialTarget) {
            // A free -> orbit transition may still be running, hand control back to OrbitControls
            if (this.cameraAnim && this.cameraAnim.freeform) {
                this.controls.enabled = true;
                this.controls.target.copy(this.initialTarget);
            }

            // Cancel any in-progress camera animation and start from the current pose
            this.cameraAnim = {
                elapsed: 0,
                duration: this.cameraResetDuration,
                fromPosition: this.camera.position.clone(),
                fromTarget: this.controls.target.clone(),
                toPosition: this.initialCameraPosition.clone(),
                toTarget: this.initialTarget.clone()
            };
        }

        // Stop the turntable and turn it back to the start by the shortest way
        if (this.turntable) {
            this.setRotating(false);
            this.spinSpeed = 0;
            this.spinAngle = ((this.spinAngle % 360) + 540) % 360 - 180;
            this.spinReturning = this.spinAngle !== 0;
        }

        // Bring the turret and gun back to their original pose
        this.resetRig();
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

    // The same position limits OrbitControls enforces (distance, polar angle, floor)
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

    restoreOriginalSize() {
        if (!this.camera || !this.renderer) return;

        // Use a small delay to ensure the DOM has updated
        setTimeout(() => {
            const width = this.originalWidth || this.container.clientWidth;
            const height = this.originalHeight || this.container.clientHeight;

            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);

            // Force a render update
            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera);
            }
        }, 50);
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
            <p>Loading 3D Model...</p>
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

    animate() {
        requestAnimationFrame(() => this.animate());

        const delta = this.clock.getDelta();

        // Turn the showroom platform and tank
        this.updateSpin(delta);

        // Ease the turret and gun toward the dial
        this.updateRig(delta);

        // Smooth camera reset animation
        this.updateCameraAnimation(delta);

        // Free cam movement and look
        this.updateFreeCam(delta);

        // Only orbit mode runs OrbitControls
        const freeformAnimating = !!(this.cameraAnim && this.cameraAnim.freeform);
        if (this.controls && this.cameraMode === 'orbit' && !freeformAnimating) {
            this.controls.update();
        }

        // Safety clamp
        if (this.camera && this.camera.position.y < this.groundY) {
            this.camera.position.y = this.groundY;
        }

        // Update animations
        if (this.mixer) {
            this.mixer.update(delta);
        }

        // Render scene
        const switching = this.isSwitchingEnvironment || this.isSwitchingQuality;
        if (!switching && this.renderer && this.scene && this.camera) {
            const restore = this.dev && this.applyDevView();
            this.renderer.render(this.scene, this.camera);
            if (restore) restore();
        }

        if (this.dev) this.devFrame(delta);
    }

    // Dev mode
    toggleDevMode() {
        if (!MV_DEV_MODE || !this.model) return;
        const on = !this.dev;
        const desktop = window.matchMedia('(min-width: 769px) and (min-height: 501px)').matches;
        if (on && desktop && !this.openDevPopup()) {
            this.showDevBlocked();
            return;
        }
        if (on) this.enableDevMode();
        else this.disableDevMode();
        this.devBtn.classList.toggle('active', on);
        this.devBtn.setAttribute('aria-pressed', String(on));
        this.devBtn.dataset.mvTip = `Dev Mode is ${on ? 'ON' : 'OFF'}`;
    }

    enableDevMode() {
        const options = [
            ['modelBox', 'Model bounding box', false],
            ['meshBoxes', 'Mesh bounding boxes', false],
            ['axes', 'Axes (X red, Y green, Z blue)', false],
            ['grid', 'Unit grid', false],
            ['pivots', 'Turret / gun pivots', false],
            ['lights', 'Light and shadow helpers', false],
            ['wireframe', 'Wireframe', false],
            ['measure', 'Measure (click two points)', false],
            ['hdriBg', 'HDRI background', false],
            ['graph', 'Frame time graph', false],
            ['hideFloor', 'Hide floor', false]
        ];

        const panel = document.createElement('div');
        panel.className = 'mv-dev-panel';

        const d = this.dev = {
            panel,
            flags: {},
            helpers: [],
            meshHelpers: [],
            model: null,
            selected: null,
            selectedHelper: null,
            frames: 0,
            time: 0,
            fps: 0,
            view: 'off',
            hidden: new Set(),
            isolate: false,
            points: [],
            frameTimes: [],
            sliders: [],
            boxes: {},
            materials: this.createDevMaterials()
        };

        options.forEach(([key, label, initial]) => {
            d.flags[key] = initial;
            const row = document.createElement('label');
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.checked = initial;
            box.addEventListener('change', () => {
                d.flags[key] = box.checked;
                if (key === 'measure') d.points = [];
                if (key === 'hideFloor') this.applyCameraLimits(this.getActiveEnvironmentPreset().allowUnderside);
                if (key === 'hdriBg' && !box.checked) {
                    this.hdriConfig.showBackground = !!this.getActiveEnvironmentPreset().lighting.hdri.showBackground;
                    this.applyHDRIState(this.hdriActive);
                }
                if (key === 'graph') d.graph.hidden = !box.checked;
                this.buildDevHelpers();
                box.blur(); // a focused input would swallow free cam keys
            });
            row.append(box, ' ' + label);
            panel.appendChild(row);
            d.boxes[key] = box;
        });

        // Material view
        const viewRow = document.createElement('label');
        const select = document.createElement('select');
        [['off', 'Textured'], ['clay', 'Clay'], ['normals', 'Normals'], ['uv', 'UV checker']]
            .forEach(([value, text]) => select.add(new Option(text, value)));
        select.addEventListener('change', () => { d.view = select.value; select.blur(); });
        viewRow.append('View ', select);
        panel.appendChild(viewRow);

        // Live lighting sliders
        [['exposure', 'Exposure'], ['intensity', 'HDRI on tank']].forEach(([key, label]) => {
            const row = document.createElement('label');
            const input = document.createElement('input');
            const value = document.createElement('span');
            Object.assign(input, { type: 'range', min: 0, max: 3, step: 0.05 });
            input.addEventListener('input', () => {
                this.hdriConfig[key] = Number(input.value);
                if (key === 'exposure') d.edit.exposure = Number(input.value);
                else d.edit.hdri.intensity = Number(input.value);
                value.textContent = Number(input.value).toFixed(2);
                this.applyHDRIState(this.hdriActive);
            });
            input.addEventListener('change', () => input.blur());
            row.append(label, input, value);
            panel.appendChild(row);
            d.sliders.push({ key, input, value });
        });

        const actions = document.createElement('div');
        actions.className = 'mv-dev-actions';
        const addAction = (label, fn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.addEventListener('click', () => { fn(); b.blur(); });
            actions.appendChild(b);
        };
        addAction('Hide selected', () => {
            if (!d.selected) return;
            d.hidden.add(d.selected);
            d.selected = null;
            d.isolate = false;
            this.buildDevHelpers();
        });
        addAction('Isolate selected', () => { d.isolate = !!d.selected && !d.isolate; });
        addAction('Show all', () => { d.hidden.clear(); d.isolate = false; });
        addAction('Log model tree', () => this.logModelTree());
        addAction('Log textures', () => this.logTextures());
        addAction('Copy report', () => this.copyDevText(d.output.textContent));
        addAction('Reset dev', () => {
            this.devResetting = true;
            this.disableDevMode();
            this.enableDevMode();
            this.devResetting = false;
        });
        panel.appendChild(actions);

        d.graph = document.createElement('canvas');
        Object.assign(d.graph, { width: 240, height: 40, hidden: true, className: 'mv-dev-graph' });
        panel.appendChild(d.graph);

        this.buildDevTools(panel);

        d.output = document.createElement('pre');
        panel.appendChild(d.output);
        this.container.appendChild(panel);

        // Click (not drag) a part of the model to inspect it
        const canvas = this.renderer.domElement;
        let down = null;
        d.onDown = (e) => { down = e.button === 0 ? [e.clientX, e.clientY] : null; };
        d.onUp = (e) => {
            if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
            this.pickDevMesh(e);
        };
        canvas.addEventListener('pointerdown', d.onDown);
        canvas.addEventListener('pointerup', d.onUp);

        this.buildDevHelpers();
        this.updateDevStats();
        if (this.devPopup) this.buildDevWindow();
    }

    showDevBlocked() {
        if (!this.devError) {
            this.devError = document.createElement('div');
            this.devError.className = 'mv-dev-error';
            this.devError.setAttribute('role', 'alert');
            this.container.appendChild(this.devError);
        }
        const el = this.devError;
        el.textContent = 'Pop-ups are blocked by your browser. Allow pop-ups for this site to use Dev Mode.';
        void el.offsetWidth;
        el.classList.add('is-open');
        clearTimeout(this.devErrorTimer);
        this.devErrorTimer = setTimeout(() => el.classList.remove('is-open'), 7000);
    }

    openDevPopup() {
        if (this.devPopup && !this.devPopup.closed) return this.devPopup;
        const popup = window.open('', 'mv-dev', 'popup,width=700,height=680');
        if (!popup) return null;

        const doc = popup.document;
        doc.head.replaceChildren();
        doc.body.replaceChildren();
        doc.title = 'Dev mode';
        document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
            const copy = doc.importNode(node, true);
            if (node.href) copy.href = node.href;
            doc.head.appendChild(copy);
        });
        const syncTheme = () => {
            [[document.documentElement, doc.documentElement], [document.body, doc.body]].forEach(([from, to]) => {
                [...from.attributes].forEach(a => to.setAttribute(a.name, a.value));
            });
            doc.body.classList.add('mv-dev-popup-body');
        };
        syncTheme();
        const themeWatch = new MutationObserver(syncTheme);
        themeWatch.observe(document.documentElement, { attributes: true });
        themeWatch.observe(document.body, { attributes: true });

        const closeWithPage = () => popup.close();
        window.addEventListener('pagehide', closeWithPage);
        // Closing the window turns dev mode off
        popup.addEventListener('pagehide', () => {
            themeWatch.disconnect();
            window.removeEventListener('pagehide', closeWithPage);
            if (this.devPopup !== popup) return;
            this.devPopup = null;
            if (this.dev) this.toggleDevMode();
        });

        this.devPopup = popup;
        this.devError?.classList.remove('is-open');
        return popup;
    }

    closeDevPopup() {
        const popup = this.devPopup;
        this.devPopup = null;
        if (popup) popup.close();
    }

    buildDevWindow() {
        const d = this.dev;
        const panel = d.panel;
        const make = (tag, parent, className, props = {}) =>
            parent.appendChild(Object.assign(document.createElement(tag), { className, ...props }));

        const actions = panel.querySelector(':scope > .mv-dev-actions');
        const buttons = [...actions.children];
        const action = (text) => buttons.find(b => b.textContent === text);
        const viewRow = panel.querySelector(':scope > label > select').parentElement;
        const sections = [...panel.querySelectorAll(':scope > details')];
        const [lighting, rig, checker, compare, log, report] = sections;

        panel.classList.add('mv-dev-window');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Dev mode');

        // Title bar
        const head = make('div', panel, 'mv-devw-head');
        make('i', head, 'fas fa-code');
        make('span', head, 'mv-devw-title', { textContent: 'Dev mode' });
        const headButton = (icon, label, fn) => {
            const b = make('button', head, 'mv-devw-icon', { type: 'button', title: label });
            b.setAttribute('aria-label', label);
            make('i', b, `fas ${icon}`);
            b.addEventListener('click', () => { fn(b); b.blur(); });
            return b;
        };
        head.appendChild(action('Reset dev'));
        actions.remove();
        headButton('fa-times', 'Close dev mode', () => this.toggleDevMode());

        const body = make('div', panel, 'mv-devw-body');
        const main = make('div', body, 'mv-devw-main');
        const tabs = make('div', main, 'mv-devw-tabs');
        const pages = make('div', main, 'mv-devw-pages');
        const side = make('div', body, 'mv-devw-side');
        const list = [];
        const show = (name) => {
            this.devTab = name;
            list.forEach(t => {
                t.page.hidden = t.name !== name;
                t.tab.classList.toggle('active', t.name === name);
                t.tab.setAttribute('aria-pressed', String(t.name === name));
            });
        };
        const addPage = (name) => {
            const tab = make('button', tabs, 'mv-devw-tab', { type: 'button', textContent: name });
            const page = make('div', pages, 'mv-devw-page');
            tab.addEventListener('click', () => { show(name); tab.blur(); });
            list.push({ name, tab, page });
            return page;
        };
        const group = (parent, ...items) => make('div', parent, 'mv-dev-actions').append(...items);

        const view = addPage('View');
        make('div', view, 'mv-devw-toggles').append(...Object.values(d.boxes).map(box => box.parentElement));
        view.append(viewRow, ...d.sliders.map(s => s.input.parentElement));
        group(view, action('Hide selected'), action('Isolate selected'), action('Show all'));

        addPage('Lighting').append(lighting);
        addPage('Rig').append(rig);

        const model = addPage('Model');
        model.append(d.localBox, checker, compare);
        group(model, action('Log model tree'), action('Log textures'));
        model.append(log, report);

        sections.forEach((s) => {
            s.open = true;
            s.querySelector('summary').tabIndex = -1;
        });
        side.append(d.graph, d.output, action('Copy report'));
        d.showTab = show;
        show(this.devTab || 'View');

        this.devPopup.document.body.appendChild(panel);
    }

    disableDevMode() {
        const d = this.dev;
        if (!d) return;
        this.clearDevHelpers();
        this.setFloorGlow(this.getActiveEnvironmentPreset().lighting.floorGlow);
        this.applyLighting(this.getActiveEnvironmentPreset().lighting);
        this.applyHDRIState(this.hdriActive);
        const { checker, ...materials } = d.materials;
        Object.values(materials).forEach(m => m.dispose());
        checker.dispose();
        const canvas = this.renderer.domElement;
        canvas.removeEventListener('pointerdown', d.onDown);
        canvas.removeEventListener('pointerup', d.onUp);
        d.panel.remove();
        this.dev = null;
        if (!this.devResetting) this.closeDevPopup();
        this.applyCameraLimits(this.getActiveEnvironmentPreset().allowUnderside);
    }

    getMaterials(mesh) {
        return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    }

    setDevWireframe(model, on) {
        if (!model) return;
        model.traverse((o) => {
            if (o.isMesh) this.getMaterials(o).forEach(m => { m.wireframe = on; });
        });
    }

    addDevHelper(helper) {
        this.scene.add(helper);
        this.dev.helpers.push(helper);
        return helper;
    }

    clearDevHelpers() {
        const d = this.dev;
        this.setDevWireframe(d.model, false);
        d.helpers.forEach((h) => {
            this.scene.remove(h);
            h.traverse((o) => {
                if (o.geometry) o.geometry.dispose();
                if (o.material) this.getMaterials(o).forEach(m => m.dispose());
            });
        });
        d.helpers = [];
        d.meshHelpers = [];
        d.pivots = [];
        d.modelBoxHelper = null;
        d.selectedHelper = null;
    }

    // Rebuilt on every checkbox change and whenever the SD / HD model is swapped
    buildDevHelpers() {
        const d = this.dev;
        this.clearDevHelpers();
        const modelChanged = d.model !== this.model;
        if (modelChanged) {
            d.selected = null;
            d.hidden.clear();
            d.isolate = false;
            d.points = [];
        }
        d.model = this.model;
        if (modelChanged) {
            d.checkList?.replaceChildren();
            this.renderModelReport();
        }
        const f = d.flags;

        this.model.updateMatrixWorld(true);
        if (f.modelBox) {
            d.modelBox = new THREE.Box3().setFromObject(this.model);
            d.modelBoxHelper = this.addDevHelper(new THREE.Box3Helper(d.modelBox, 0x00e5ff));
        }
        if (f.meshBoxes) {
            this.model.traverse((o) => {
                if (o.isMesh) d.meshHelpers.push(this.addDevHelper(new THREE.BoxHelper(o, 0xff00ff)));
            });
        }
        if (f.axes) this.addDevHelper(new THREE.AxesHelper(5));
        if (f.grid) this.addDevHelper(new THREE.GridHelper(20, 20)).position.y = 0.01;
        if (f.pivots && this.rig) {
            [[this.rig.turret, 0xffff00], [this.rig.gun, 0xff3333]].forEach(([part, color]) => {
                if (!part) return;
                const dot = new THREE.Mesh(
                    new THREE.SphereGeometry(0.08, 12, 8),
                    new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true })
                );
                dot.renderOrder = 1000;
                dot.position.copy(part.node.parent.localToWorld(part.pivot.clone()));
                dot.userData.part = part;
                this.addDevHelper(dot);
            });
        }
        if (f.lights) {
            this.addDevHelper(new THREE.DirectionalLightHelper(this.lights.directional, 1));
            this.addDevHelper(new THREE.DirectionalLightHelper(this.lights.fill, 1));
            this.addDevHelper(new THREE.CameraHelper(this.lights.directional.shadow.camera));
        }
        if (d.selected) {
            d.selectedHelper = this.addDevHelper(new THREE.BoxHelper(d.selected, 0x00ff00));
        }
        this.setDevWireframe(this.model, f.wireframe);

        d.points.forEach((p) => {
            const dot = new THREE.Mesh(
                new THREE.SphereGeometry(0.04, 10, 8),
                new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })
            );
            dot.position.copy(p);
            dot.renderOrder = 1001;
            this.addDevHelper(dot);
        });
        if (d.points.length === 2) {
            const line = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints(d.points),
                new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })
            );
            line.renderOrder = 1001;
            this.addDevHelper(line);
        }

        // Environment switches reset the lighting, so follow it
        if (f.hdriBg && !this.hdriConfig.showBackground) {
            this.hdriConfig.showBackground = true;
            this.applyHDRIState(this.hdriActive);
        }
        this.syncDevTools();
        d.sliders.forEach(({ key, input, value }) => {
            input.value = this.hdriConfig[key];
            value.textContent = Number(this.hdriConfig[key]).toFixed(2);
        });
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

    // Only the studio floor has a glow
    setFloorGlow(glow) {
        const pool = this.floor?.getObjectByName('floor-pool');
        if (!pool || !glow) return;
        pool.material.map.dispose();
        pool.material.map = this.createGlowTexture(glow);
        pool.scale.setScalar(glow.size / pool.geometry.parameters.width);
    }

    buildDevTools(panel) {
        const d = this.dev;
        const make = (tag, parent, props = {}) => parent.appendChild(Object.assign(document.createElement(tag), props));
        const section = (title) => {
            const el = make('details', panel);
            make('summary', el, { textContent: title });
            return el;
        };
        const button = (parent, text, fn) => {
            const b = make('button', parent, { type: 'button', textContent: text });
            b.addEventListener('click', () => { fn(); b.blur(); });
        };
        const slider = (parent, text, min, max, step, onInput) => {
            const row = make('label', parent);
            row.append(text);
            const input = make('input', row, { type: 'range', min, max, step });
            const value = make('span', row);
            input.addEventListener('input', () => {
                value.textContent = input.value;
                onInput(Number(input.value));
            });
            input.addEventListener('change', () => input.blur());
            return (v) => { input.value = v; value.textContent = +Number(v).toFixed(4); };
        };

        // Local model preview
        d.localBox = make('div', panel, { className: 'mv-dev-actions' });
        const fileButton = (label, onFile) => {
            const input = make('input', d.localBox, { type: 'file', accept: '.glb', hidden: true });
            input.addEventListener('change', () => {
                const file = input.files[0];
                input.value = '';
                if (file) onFile(file);
            });
            button(d.localBox, label, () => input.click());
        };
        fileButton('Load local model', file => this.loadLocalModel(file));

        const partSelect = (part) => {
            const select = make('select', d.localBox);
            select.setAttribute('aria-label', `Swap ${part}`);
            select.addEventListener('change', () => { this.swapChoice[part] = select.value; });
            return select;
        };
        const turretSelect = partSelect('turret');
        const gunSelect = partSelect('gun');
        const bothLabel = make('label', d.localBox);
        const both = make('input', bothLabel, { type: 'checkbox', checked: this.swapBoth });
        bothLabel.append(' Both');
        both.addEventListener('change', () => {
            this.swapBoth = both.checked;
            gunSelect.disabled = this.swapBoth;
        });
        button(d.localBox, 'Apply swap', () => this.applySwap({ ...this.swapChoice }));

        d.fillDonors = () => {
            const donors = this.getSwapDonors();
            const fill = (select, part, label) => {
                select.textContent = '';
                make('option', select, { value: '', textContent: `${label}: stock (${this.baseQuality.toUpperCase()})` });
                donors.forEach(t => make('option', select, { value: t.id, textContent: `${label}: ${t.name}` }));
                select.value = this.swapChoice[part];
            };
            fill(turretSelect, 'turret', 'Turret');
            fill(gunSelect, 'gun', 'Gun');
            gunSelect.disabled = this.swapBoth;
        };
        d.fillDonors();

        // Lighting editor
        const lighting = section('Lighting editor');
        d.editors = [];
        const apply = () => {
            this.applyLighting(d.edit);
            this.applyHDRIState(this.hdriActive);
            this.buildDevHelpers();
        };
        const field = (text, min, max, step, get, set) => {
            const show = slider(lighting, text, min, max, step, (v) => { set(v); apply(); });
            d.editors.push(() => show(get()));
        };
        ['key', 'fill'].forEach((name) => {
            const light = () => d.edit[name];
            make('strong', lighting, { textContent: name.toUpperCase() });
            field('Intensity', 0, 15, 0.05, () => light().intensity, v => { light().intensity = v; });
            field('HDRI scale', 0, 2, 0.05, () => d.edit.lightScale[name], v => { d.edit.lightScale[name] = v; });
            ['X', 'Y', 'Z'].forEach((axis, i) =>
                field(axis, -20, 20, 0.5, () => light().position[i], v => { light().position[i] = v; }));
            field('Shadow bias', -0.005, 0.005, 0.0001, () => light().shadow.bias, v => { light().shadow.bias = v; });
            const row = make('label', lighting);
            row.append('Color');
            const color = make('input', row, { type: 'color' });
            color.addEventListener('input', () => { light().color = parseInt(color.value.slice(1), 16); apply(); });
            color.addEventListener('change', () => color.blur());
            d.editors.push(() => { color.value = '#' + light().color.toString(16).padStart(6, '0'); });
        });
        make('strong', lighting, { textContent: 'FLOOR GLOW' });
        [['size', 1, 60, 1], ['center', 0, 1, 0.01], ['middle', 0, 1, 0.01]].forEach(([key, min, max, step]) => {
            const show = slider(lighting, key, min, max, step, (v) => {
                if (!d.edit.floorGlow) return;
                d.edit.floorGlow[key] = v;
                this.setFloorGlow(d.edit.floorGlow);
            });
            d.editors.push(() => show(d.edit.floorGlow?.[key] ?? 0));
        });
        make('strong', lighting, { textContent: 'AMBIENT AND HDRI' });
        field('Ambient', 0, 10, 0.05, () => d.edit.ambient.intensity, v => { d.edit.ambient.intensity = v; });
        field('Ambient HDRI scale', 0, 2, 0.05, () => d.edit.lightScale.ambient, v => { d.edit.lightScale.ambient = v; });
        field('HDRI on floor', 0, 3, 0.05, () => d.edit.hdri.floorIntensity, v => { d.edit.hdri.floorIntensity = v; });
        field('HDRI rotation', -180, 180, 1, () => d.edit.hdri.rotation || 0, v => { d.edit.hdri.rotation = v; });
        field('Background blur', 0, 1, 0.01, () => d.edit.hdri.backgroundBlurriness || 0, v => { d.edit.hdri.backgroundBlurriness = v; });
        field('Shadow opacity', 0, 1, 0.01, () => d.edit.shadowOpacity ?? 0, v => { d.edit.shadowOpacity = v; });

        const copyRow = make('div', lighting, { className: 'mv-dev-actions' });
        button(copyRow, 'Reset lights', () => {
            // Fresh copy of the preset, which also refills the sliders
            d.editEnv = null;
            this.syncDevTools();
            this.setFloorGlow(d.edit.floorGlow);
            apply();
        });
        button(copyRow, 'Copy lights', () => {
            const { lightScale, ambient, key, fill, shadowOpacity, floorGlow } = d.edit;
            this.copyDevText(this.formatPreset({ lightScale, ambient, key, fill, shadowOpacity, floorGlow }));
        });
        button(copyRow, 'Copy HDRI', () => {
            const { toneMapping, exposure, hdri } = d.edit;
            this.copyDevText(this.formatPreset({
                toneMapping, exposure,
                // The background checkbox counts too
                hdri: { ...hdri, showBackground: !!this.hdriConfig.showBackground }
            }));
        });
        button(copyRow, 'Copy preset', () => this.copyDevText(this.formatPreset({
            lighting: { ...d.edit, hdri: { ...d.edit.hdri, showBackground: !!this.hdriConfig.showBackground } }
        })));

        // Rig inspector
        const rig = section('Rig inspector');
        const toggle = make('label', rig);
        const box = make('input', toggle, { type: 'checkbox' });
        toggle.append(' Manual override (no limits)');
        d.manual = { turret: this.turretAngle, gun: this.gunAngle };
        const showTurret = slider(rig, 'Turret', -180, 180, 1, v => { d.manual.turret = v; });
        const showGun = slider(rig, 'Gun', -90, 90, 0.5, v => { d.manual.gun = v; });
        box.addEventListener('change', () => {
            d.manual = { turret: this.turretAngle, gun: this.gunAngle };
            showTurret(d.manual.turret);
            showGun(d.manual.gun);
            d.flags.rigManual = box.checked;
            box.blur();
        });
        showTurret(d.manual.turret);
        showGun(d.manual.gun);
        const nodes = make('pre', rig);
        button(rig, 'List matched nodes', () => {
            const names = [];
            this.model.traverse((o) => { if (/turret|gun|cannon|barrel/i.test(o.name)) names.push(o.name); });
            nodes.textContent = `Turret: ${this.rig?.turret?.node.name || 'NOT FOUND'}\n` +
                `Gun: ${this.rig?.gun?.node.name || 'NOT FOUND'}\nCandidates:\n${names.join('\n') || 'none'}`;
        });

        // Model checker
        const checker = section('Model checker');
        d.checkList = make('div', checker);
        button(checker, 'Check model', () => this.renderModelCheck());

        // SD vs HD
        const compare = section('SD vs HD');
        const table = make('pre', compare);
        button(compare, 'Compare', () => { table.textContent = this.compareQualities(); });

        // Output of the log buttons
        const log = section('Log');
        d.logSection = log;
        d.logBox = make('pre', log, { className: 'mv-dev-log' });
        const logRow = make('div', log, { className: 'mv-dev-actions' });
        button(logRow, 'Copy log', () => this.copyDevText(d.logBox.textContent));
        button(logRow, 'Clear log', () => { d.logBox.textContent = ''; });

        // Every mesh of the model and the textures on it
        const reportSection = section('Model report');
        const reportRow = make('div', reportSection, { className: 'mv-dev-actions' });
        button(reportRow, 'Refresh report', () => this.renderModelReport());
        button(reportRow, 'Copy model report', () => this.copyDevText(this.formatModelReport()));
        const filter = make('input', reportSection, {
            type: 'search', className: 'mv-report-filter', placeholder: 'Filter by part, material or texture'
        });
        filter.setAttribute('aria-label', 'Filter model report');
        filter.addEventListener('input', () => this.filterModelReport());
        d.reportFilter = filter;
        d.reportSummary = make('div', reportSection, { className: 'mv-report-summary' });
        d.reportList = make('div', reportSection);
    }

    // Object entries as they are written inside environmentPresets, colors in hex
    formatPreset(block) {
        return JSON.stringify(block, (k, v) => k === 'url' ? undefined :
            k === 'color' && typeof v === 'number' ? '0x' + v.toString(16).padStart(6, '0') : v, 4)
            .replace(/"(0x[0-9a-f]{6})"/g, '$1')
            .slice(2, -2)
            .replace(/^ {4}/gm, '') + ',';
    }

    // Refills the editor after an environment switch
    syncDevTools() {
        const d = this.dev;
        if (!d.editors || d.editEnv === this.currentEnvironment) return;
        d.editEnv = this.currentEnvironment;
        d.edit = JSON.parse(JSON.stringify(this.getActiveEnvironmentPreset().lighting));
        d.editors.forEach(fill => fill());
    }

    checkModel() {
        const problems = [];
        const textures = new Map();
        this.model.traverse((o) => {
            if (!o.isMesh) return;
            const name = o.name || '(unnamed)';
            const add = (text) => problems.push({ text: `${text}: ${name}`, meshes: [o] });
            if (!o.geometry.attributes.uv) add('No UVs');
            if (!o.geometry.attributes.normal) add('No normals');
            if (this.getMaterials(o).some(m => !m.name)) add('Unnamed or default material');
            this.getMaterials(o).forEach((m) => {
                Object.values(m).forEach((t) => {
                    if (!t || !t.isTexture || t === this.envMap) return;
                    const entry = textures.get(t.source.uuid) || { texture: t, meshes: new Set() };
                    entry.meshes.add(o);
                    textures.set(t.source.uuid, entry);
                });
            });
        });
        textures.forEach(({ texture, meshes }) => {
            const { width, height } = texture.image || {};
            if (!width) return;
            const label = `${texture.name || '(unnamed)'} ${width}x${height}`;
            const add = (text) => problems.push({ text: `${text}: ${label}`, meshes: [...meshes] });
            if (!THREE.MathUtils.isPowerOfTwo(width) || !THREE.MathUtils.isPowerOfTwo(height)) add('Not power of two');
            if (Math.max(width, height) > 2048) add('Large texture');
        });
        return problems;
    }

    renderModelCheck() {
        const d = this.dev;
        const problems = this.checkModel();
        if (!problems.length) {
            d.checkList.textContent = 'No problems found';
            return;
        }
        d.checkList.replaceChildren(...problems.map(({ text, meshes }) => {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'mv-check-item';
            row.textContent = meshes.length > 1 ? `${text} (${meshes.length} parts, click to cycle)` : text;
            row.meshes = meshes;
            row.addEventListener('click', () => {
                // A texture can sit on several parts, so each click moves to the next one
                this.selectDevMesh(meshes[(meshes.indexOf(d.selected) + 1) % meshes.length]);
                row.blur();
            });
            return row;
        }));
        this.syncCheckRows();
    }

    syncCheckRows() {
        const d = this.dev;
        d.checkList?.querySelectorAll('.mv-check-item').forEach((row) => {
            const on = row.meshes.includes(d.selected);
            row.classList.toggle('is-selected', on);
            row.setAttribute('aria-pressed', String(on));
        });
    }

    // Same result as clicking the part in the viewer
    selectDevMesh(mesh) {
        const d = this.dev;
        d.selected = mesh;
        if (mesh) d.hidden.delete(mesh);
        else d.isolate = false;
        this.buildDevHelpers();
        this.updateDevStats();
    }

    compareQualities() {
        const column = (quality) => {
            const model = this.modelCache[quality] || (quality === this.currentQuality ? this.model : null);
            if (!model) return null;
            const url = quality === 'hd' ? this.modelPathHD : this.modelPathSD || this.modelPath;
            const s = this.getModelStats(model);
            const entry = url && performance.getEntriesByName(new URL(url, location.href).href).pop();
            const bytes = entry ? entry.encodedBodySize || entry.transferSize : 0;
            return [Math.round(s.triangles), s.textures, bytes ? (bytes / 1048576).toFixed(2) + ' MB' : 'n/a',
                this.loadTimes[url] ? (this.loadTimes[url] / 1000).toFixed(2) + ' s' : 'n/a'];
        };
        const sd = column('sd');
        const hd = column('hd');
        return ['Triangles', 'Textures', 'File size', 'Load time']
            .map((label, i) => `${label}: SD ${sd ? sd[i] : '-'} | HD ${hd ? hd[i] : '-'}`)
            .join('\n') + (hd ? '' : '\nSwitch to HD once to load it');
    }

    createDevMaterials() {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d');
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                ctx.fillStyle = (x + y) % 2 ? '#222' : `hsl(${x * 45}, 70%, ${40 + y * 5}%)`;
                ctx.fillRect(x * 32, y * 32, 32, 32);
            }
        }
        const checker = new THREE.CanvasTexture(c);
        checker.wrapS = checker.wrapT = THREE.RepeatWrapping;
        checker.colorSpace = THREE.SRGBColorSpace;
        const side = THREE.DoubleSide;
        return {
            checker,
            clay: new THREE.MeshStandardMaterial({ color: 0xb0b0b0, roughness: 0.8, metalness: 0, side }),
            normals: new THREE.MeshNormalMaterial({ side }),
            uv: new THREE.MeshBasicMaterial({ map: checker, side })
        };
    }

    isDevMeshHidden(mesh) {
        const d = this.dev;
        return d.hidden.has(mesh) || (d.isolate && !!d.selected && mesh !== d.selected);
    }

    // Applies view modes and hiding for one draw
    applyDevView() {
        const d = this.dev;
        if (!this.model || (d.view === 'off' && !d.flags.hideFloor && !d.hidden.size && !d.isolate)) return null;
        const changed = [];
        const floor = d.flags.hideFloor ? [this.floor, this.shadowGround].filter(Boolean) : [];
        const floorWas = floor.map(o => o.visible);
        floor.forEach(o => { o.visible = false; });
        this.model.traverse((o) => {
            if (!o.isMesh) return;
            changed.push([o, o.material, o.visible]);
            if (this.isDevMeshHidden(o)) o.visible = false;
            else if (d.view !== 'off') {
                if (this.getMaterials(o).every(m => m.opacity === 0)) o.visible = false;
                else o.material = d.materials[d.view];
            }
        });
        return () => {
            floor.forEach((o, i) => { o.visible = floorWas[i]; });
            changed.forEach(([o, material, visible]) => {
                o.material = material;
                o.visible = visible;
            });
        };
    }

    copyDevText(text) {
        const fallback = () => this.devLog('Copy failed, select the text here', text);
        const { clipboard } = this.dev?.panel.ownerDocument.defaultView?.navigator || navigator;
        if (clipboard) clipboard.writeText(text).catch(fallback);
        else fallback();
    }

    // Counted by source image
    getModelTextures(root = this.model) {
        const textures = new Map();
        root.traverse((o) => {
            if (!o.isMesh) return;
            this.getMaterials(o).forEach((m) => {
                Object.values(m).forEach(v => { if (v && v.isTexture && v !== this.envMap) textures.set(v.source.uuid, v); });
            });
        });
        return [...textures.values()];
    }

    getTextureMemory(root) {
        return (this.getModelTextures(root).reduce((sum, t) =>
            sum + (t.image?.width || 0) * (t.image?.height || 0) * 4 * 4 / 3, 0) / 1048576).toFixed(0);
    }

    // Adds an entry to the Log box in the dev menu
    devLog(title, text) {
        const d = this.dev;
        if (!d?.logBox) return;
        const start = d.logBox.textContent.length;
        const time = new Date().toLocaleTimeString('en-GB');
        d.logBox.textContent += `${start ? '\n\n' : ''}[${time}] ${title}\n${text}`;
        d.logSection.open = true;
        d.showTab?.('Model');
        // Show the top of the new entry
        const ratio = start / d.logBox.textContent.length;
        d.logBox.scrollTop = ratio * d.logBox.scrollHeight;
        d.logBox.scrollIntoView({ block: 'nearest' });
    }

    logTextures() {
        const { textures } = this.getModelReport();
        const lines = textures.map(t =>
            `#${t.id} ${t.name}  ${t.size}  anisotropy ${t.anisotropy}\n    used on: ${[...t.usedOn].join(', ')}`);
        this.devLog(`Textures (${textures.length})`, lines.join('\n') || 'No textures');
    }

    // Collects every mesh, its materials and the textures in each material slot
    getModelReport(root = this.model) {
        const textures = new Map();
        const parts = [];
        root.traverse((o) => {
            if (!o.isMesh) return;
            const name = o.name || '(unnamed)';
            const path = [];
            for (let p = o.parent; p && p !== root; p = p.parent) path.unshift(p.name || '(unnamed)');
            const pos = o.geometry.attributes.position;

            const materials = this.getMaterials(o).map((m) => {
                const slots = [];
                Object.entries(m).forEach(([slot, v]) => {
                    if (!v || !v.isTexture || v === this.envMap) return;
                    // Textures sharing one image get the same number
                    let info = textures.get(v.source.uuid);
                    if (!info) {
                        const file = v.image?.src?.startsWith('http') ? v.image.src.split('/').pop() : '';
                        const { width, height } = v.image || {};
                        info = {
                            id: textures.size + 1,
                            name: v.name || file || '(unnamed)',
                            size: width ? `${width}x${height}` : 'size n/a',
                            anisotropy: v.anisotropy,
                            usedOn: new Set()
                        };
                        textures.set(v.source.uuid, info);
                    }
                    info.usedOn.add(name);
                    slots.push({ slot, texture: info });
                });
                return { name: m.name || '(unnamed)', type: m.type, slots };
            });

            parts.push({
                name,
                path: path.join(' / ') || '(model root)',
                triangles: Math.round((o.geometry.index ? o.geometry.index.count : pos.count) / 3),
                vertices: pos.count,
                materials
            });
        });
        return { parts, textures: [...textures.values()] };
    }

    // One part as text lines, used on screen and in the copied report
    describeReportPart(part) {
        const lines = [
            `Parent: ${part.path}`,
            `Triangles: ${part.triangles.toLocaleString('en-US')}, vertices: ${part.vertices.toLocaleString('en-US')}`
        ];
        part.materials.forEach((m) => {
            lines.push(`Material: ${m.name} (${m.type})`);
            m.slots.forEach(({ slot, texture }) =>
                lines.push(`    ${slot}: #${texture.id} ${texture.name}, ${texture.size}`));
            if (!m.slots.length) lines.push('    no textures');
        });
        return lines.join('\n');
    }

    renderModelReport() {
        const d = this.dev;
        if (!d?.reportList || !this.model) return;
        const { parts, textures } = this.getModelReport();
        d.reportSummary.textContent = `Tank ID ${this.tankId}, ${this.currentQuality.toUpperCase()}: ` +
            `${parts.length} parts, ${textures.length} textures`;

        // textContent only, so names from the GLB are never parsed as HTML
        d.reportList.replaceChildren(...parts.map((part) => {
            const item = document.createElement('details');
            item.className = 'mv-report-item';
            const summary = document.createElement('summary');
            const count = new Set(part.materials.flatMap(m => m.slots.map(s => s.texture.id))).size;
            summary.textContent = `${part.name} (${count} tex)`;
            const body = document.createElement('pre');
            body.textContent = this.describeReportPart(part);
            item.append(summary, body);
            return item;
        }));
        this.filterModelReport();
    }

    filterModelReport() {
        const d = this.dev;
        const query = d.reportFilter.value.trim().toLowerCase();
        [...d.reportList.children].forEach((item) => {
            item.hidden = !item.textContent.toLowerCase().includes(query);
        });
    }

    formatModelReport() {
        const { parts, textures } = this.getModelReport();
        return [
            `Model report: tank ${this.tankId}, ${this.currentQuality.toUpperCase()}`,
            `${parts.length} parts, ${textures.length} textures`,
            ...parts.map(p => `\n${p.name}\n${this.describeReportPart(p)}`)
        ].join('\n');
    }

    drawDevGraph(delta) {
        const d = this.dev;
        d.frameTimes.push(delta * 1000);
        if (d.frameTimes.length > 120) d.frameTimes.shift();
        const ctx = d.graph.getContext('2d');
        const { width, height } = d.graph;
        ctx.clearRect(0, 0, width, height);
        d.frameTimes.forEach((ms, i) => {
            const h = Math.min(1, ms / 50) * height;
            ctx.fillStyle = ms <= 17.5 ? '#4caf50' : ms <= 34 ? '#ffb300' : '#f44336';
            ctx.fillRect(i * 2, height - h, 2, h);
        });
    }

    pickDevMesh(e) {
        const d = this.dev;
        const r = this.renderer.domElement.getBoundingClientRect();
        const pointer = new THREE.Vector2(
            ((e.clientX - r.left) / r.width) * 2 - 1,
            -((e.clientY - r.top) / r.height) * 2 + 1
        );
        const ray = new THREE.Raycaster();
        ray.setFromCamera(pointer, this.camera);
        // Skip fully transparent meshes
        const hit = ray.intersectObject(this.model, true)
            .find(h => h.object.isMesh && !this.isDevMeshHidden(h.object) &&
                this.getMaterials(h.object).some(m => m.opacity > 0));
        if (d.flags.measure) {
            if (!hit) return;
            if (d.points.length === 2) d.points = [];
            d.points.push(hit.point.clone());
        } else {
            this.selectDevMesh(hit ? hit.object : null);
            return;
        }
        this.buildDevHelpers();
        this.updateDevStats();
    }

    logModelTree() {
        const lines = [];
        const walk = (o, depth) => {
            lines.push(`${'  '.repeat(depth)}${o.name || '(unnamed)'} [${o.type}]`);
            o.children.forEach(c => walk(c, depth + 1));
        };
        walk(this.model, 0);
        this.devLog('Model tree', lines.join('\n'));
    }

    devFrame(delta) {
        const d = this.dev;
        if (d.model !== this.model) this.buildDevHelpers();
        if (d.flags.graph) this.drawDevGraph(delta);

        // Keep boxes in step with turret, gun and reset movement
        d.meshHelpers.forEach(h => h.update());
        d.helpers.forEach((h) => {
            const part = h.userData.part;
            if (part) h.position.copy(part.node.parent.localToWorld(part.pivot.clone()));
        });
        if (d.selectedHelper) d.selectedHelper.update();

        d.frames++;
        d.time += delta;
        if (d.time < 0.5) return;
        d.fps = d.frames / d.time;
        d.frames = 0;
        d.time = 0;
        if (d.modelBoxHelper) d.modelBox.setFromObject(this.model);
        this.updateDevStats();
    }

    getModelStats(model) {
        const materials = new Set();
        let meshes = 0, vertices = 0, triangles = 0;
        model.traverse((o) => {
            if (!o.isMesh) return;
            meshes++;
            const pos = o.geometry.attributes.position;
            vertices += pos.count;
            triangles += (o.geometry.index ? o.geometry.index.count : pos.count) / 3;
            this.getMaterials(o).forEach(m => materials.add(m));
        });
        return { meshes, vertices, triangles, materials: materials.size, textures: this.getModelTextures(model).length };
    }

    updateDevStats() {
        const d = this.dev;
        if (!d) return;
        const info = this.renderer.info;
        const s = this.getModelStats(this.model);
        const size = new THREE.Box3().setFromObject(this.model).getSize(new THREE.Vector3());
        const vec = (v) => v.toArray().map(n => n.toFixed(2)).join(', ');
        const num = (n) => Math.round(n).toLocaleString('en-US');
        const local = { local: this.localModel, swap: this.swapModel }[this.currentQuality];
        const url = this.currentQuality === 'hd' ? this.modelPathHD : this.modelPathSD || this.modelPath;
        const entry = !local && url && performance.getEntriesByName(new URL(url, location.href).href).pop();
        const bytes = local ? local.bytes : entry ? entry.encodedBodySize || entry.transferSize : 0;
        const loadTime = this.loadTimes[local ? 'local' : url];
        const canvas = this.renderer.domElement;
        const gl = this.renderer.getContext();
        const gpu = gl.getExtension('WEBGL_debug_renderer_info');
        const nodeName = (part) => part ? part.node.name : 'none';

        const lines = [
            'PERFORMANCE',
            `FPS ${d.fps.toFixed(0)} (${d.fps ? (1000 / d.fps).toFixed(1) : '-'} ms)`,
            `Draw calls ${info.render.calls} (whole scene)`,
            `Shader programs ${info.programs ? info.programs.length : '-'}`,
            performance.memory ? `JS heap ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : 'JS heap n/a',
            '',
            'MODEL',
            `Tank ID ${this.tankId}, ${this.currentQuality.toUpperCase()}`,
            ...(local ? [`${this.currentQuality === 'swap' ? 'Swapped' : 'File'} ${local.name}`] : []),
            `Meshes ${s.meshes}, materials ${s.materials}, textures ${s.textures}`,
            `Vertices ${num(s.vertices)}, triangles ${num(s.triangles)}`,
            `Texture memory about ${this.getTextureMemory(this.model)} MB`,
            `Size ${vec(size)}`,
            `Scale ${this.model.scale.x.toFixed(4)}`,
            `Load ${loadTime ? (loadTime / 1000).toFixed(2) + ' s' : 'n/a'}, ${bytes ? (bytes / 1048576).toFixed(2) + ' MB' : 'size n/a'}`,
            '',
            'CAMERA',
            `Mode ${this.cameraMode}, FOV ${this.camera.fov}`,
            `Position ${vec(this.camera.position)}`,
            `Target ${vec(this.controls.target)}`,
            `Distance ${this.camera.position.distanceTo(this.controls.target).toFixed(2)}`,
            '',
            'RIG',
            `Turret ${nodeName(this.rig && this.rig.turret)} ${this.turretAngle.toFixed(1)}°`,
            `Gun ${nodeName(this.rig && this.rig.gun)} ${this.gunAngle.toFixed(1)}°`,
            '',
            'SCENE',
            `Environment ${this.currentEnvironment}, HDRI ${this.hdriActive ? 'on' : 'off'}`,
            `X-Ray ${this.xray ? 'on' : 'off'}`,
            `Canvas ${canvas.width} x ${canvas.height} @ ${this.renderer.getPixelRatio()}x`,
            `GPU ${gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : 'n/a'}`,
            '',
            `Hidden meshes ${d.hidden.size}${d.isolate ? ', isolating selection' : ''}`,
            ''
        ];
        const scenery = this.activeEnvironmentScene;
        if (scenery) {
            const e = this.getModelStats(scenery);
            const path = this.getActiveEnvironmentPreset().scene?.url;
            const file = path && performance.getEntriesByName(new URL(path, location.href).href).pop();
            const fileBytes = file ? file.encodedBodySize || file.transferSize : 0;
            // Goes straight after the tank's own block
            lines.splice(lines.indexOf('CAMERA'), 0,
                'EXHIBITION MODEL',
                `Meshes ${e.meshes}, materials ${e.materials}, textures ${e.textures}`,
                `Vertices ${num(e.vertices)}, triangles ${num(e.triangles)}`,
                `Texture memory about ${this.getTextureMemory(scenery)} MB`,
                `File ${fileBytes ? (fileBytes / 1048576).toFixed(2) + ' MB' : 'size n/a'}`,
                '');
        }
        if (d.flags.measure) {
            let result = 'click two points';
            if (d.points.length === 2) {
                const length = d.points[0].distanceTo(d.points[1]);
                result = `${length.toFixed(3)} viewer units, ${(length / this.model.scale.x).toFixed(3)} model units`;
            }
            lines.push('MEASURE', result, '');
        }
        lines.push('SELECTED (click a part)');

        const m = d.selected;
        if (m) {
            const pos = m.geometry.attributes.position;
            lines.push(
                `Name ${m.name || '(unnamed)'}`,
                `Parent ${m.parent.name || '(unnamed)'}`,
                `Material ${this.getMaterials(m).map(x => x.name || x.type).join(', ')}`,
                `Triangles ${num((m.geometry.index ? m.geometry.index.count : pos.count) / 3)}`,
                `World position ${vec(m.getWorldPosition(new THREE.Vector3()))}`
            );
        } else {
            lines.push('nothing');
        }
        // textContent, so names from the GLB are never parsed as HTML
        d.output.textContent = lines.join('\n');
        this.syncCheckRows();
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