// 3D Model Loader for HEAT Labs Tank Viewer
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

        // Prod Model
        this.modelPath = "https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Models/refs/heads/main/glb-models/placeholder.glb";
        // Local model
        // this.modelPath = "../../../abrams.glb";

        this.tankId = document.querySelector('meta[name="tank-id"]').content;

        // SD / HD model switching
        this.qualityIconBase = 'https://cdn5.heatlabs.net/icons/';
        this.modelPathSD = null;
        this.modelPathHD = null;
        this.currentQuality = 'sd';
        this.isSwitchingQuality = false;
        this.modelCache = { sd: null, hd: null };
        this.qualityBtn = null;
        this.qualityIcon = null;
        this.qualityLoadingElement = null;
        this.gltfLoader = null;

        // Animation state (or just the helicopter mode)
        this.isRotating = false;
        this.rotationSpeed = 8; // degrees per second

        this.mixer = null;
        this.clock = new THREE.Clock();

        // Toggle XRay
        this.xray = false;
        this.boundingBoxes = [];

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

        // Shared fade uniforms
        this.floorFadeUniforms = {
            uFadeStart: { value: 3.0 },
            uFadeEnd: { value: 22.0 }
        };

        // HDRI / Image Based Lighting Configuration
        this.hdriConfig = {
            enabled: true,
            // Equirectangular .hdr or .exr (leave empty to disable)
            url: "https://cdn4.heatlabs.net/environments/HDRI/rogland_moonlit_night_1k.exr",

            intensity: 0.6,          // how strongly the HDRI lights the tank
            floorIntensity: 0.6,     // how strongly the HDRI lights the floor
            showBackground: false,   // true = HDRI is also visible as the backdrop
            backgroundBlurriness: 0.4, // 0-1, only used when showBackground is true
            rotation: 20,             // degrees, spins the environment around Y

            // Tone mapping while the HDRI is active: aces, linear, reinhard, cineon, none
            toneMapping: 'aces',
            exposure: 1,

            // The HDRI already provides ambient/fill light, so scale the manual lights down when it's active
            lightScale: {
                ambient: 0.25,
                directional: 0.8,
                fill: 0.0
            }
        };

        this.hdriActive = false;
        this.hdriPromise = null;
        this.envMap = null;
        this.envMapTarget = null;
        this.defaultBackground = null;
        this.baseLightIntensity = null;

        // Store initial camera & target state for reset
        this.initialCameraPosition = null;
        this.initialTarget = null;

        // Controls UI container
        this.controlsContainer = null;

        this.init();
    }

    async init() {
        this.setupScene();
        this.setupCamera();
        this.setupRenderer();
        this.setupControls();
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
        this.scene.fog = new THREE.Fog(0x1a1a1a, 20, 100);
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

        // Ambient light
        this.lights.ambient = new THREE.AmbientLight(0x404040, 0.6 * Math.PI);

        this.scene.add(this.lights.ambient);

        // Directional light (main light)
        this.lights.directional = new THREE.DirectionalLight(0xffffff, 1 * Math.PI);
        this.lights.directional.position.set(10, 10, 5);
        this.lights.directional.castShadow = true;

        const sh = this.lights.directional.shadow;
        sh.mapSize.set(2048, 2048);
        sh.camera.near = 1;
        sh.camera.far = 30;
        sh.camera.left = -6;
        sh.camera.right = 6;
        sh.camera.top = 6;
        sh.camera.bottom = -6;
        sh.bias = -0.0004;
        sh.normalBias = 0.02;
        sh.radius = 4;
        sh.camera.updateProjectionMatrix();
        this.scene.add(this.lights.directional);

        // Fill light
        this.lights.fill = new THREE.DirectionalLight(0xffffff, 0.3 * Math.PI);
        this.lights.fill.position.set(-5, 5, -5);
        this.lights.fill.castShadow = false;
        this.scene.add(this.lights.fill);

        // Remember the original intensities so HDRI mode can scale them and restore them later
        this.baseLightIntensity = {
            ambient: this.lights.ambient.intensity,
            directional: this.lights.directional.intensity,
            fill: this.lights.fill.intensity
        };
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

            // Free the previous environment if one was loaded
            if (this.envMapTarget) {
                this.envMapTarget.dispose();
            }
            this.envMapTarget = target;
            this.envMap = target.texture;

            this.applyHDRIState(true);
        } catch (error) {
            console.warn('HDRI setup failed, using default lighting:', error);
            this.applyHDRIState(false);
        }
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
                mats.forEach(mat => setIntensity(mat, cfg.intensity));
            });
        }

        if (this.floorTextureMaterial) {
            setIntensity(this.floorTextureMaterial, cfg.floorIntensity);
        }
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
        this.floor = new THREE.Group();
        this.floor.name = 'studio-floor';

        const FLOOR_ORDER = -10;
        const poolRes = 512;
        const poolCanvas = document.createElement('canvas');
        poolCanvas.width = poolCanvas.height = poolRes;
        const poolCtx = poolCanvas.getContext('2d');
        const poolGradient = poolCtx.createRadialGradient(
            poolRes / 2, poolRes / 2, 0,
            poolRes / 2, poolRes / 2, poolRes / 2
        );
        poolGradient.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        poolGradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.06)');
        poolGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        poolCtx.fillStyle = poolGradient;
        poolCtx.fillRect(0, 0, poolRes, poolRes);

        const pool = new THREE.Mesh(
            new THREE.PlaneGeometry(28, 28),
            new THREE.MeshBasicMaterial({
                map: new THREE.CanvasTexture(poolCanvas),
                transparent: true,
                depthWrite: false,
                fog: false
            })
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.y = 0.001;
        pool.renderOrder = FLOOR_ORDER;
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

        // Floor material now exists, so give it its HDRI intensity
        this.applyEnvIntensity();

        // Add a ground plane for shadows
        const groundMaterial = new THREE.ShadowMaterial({
            opacity: 0.45,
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
    }

    createControlsUI() {
        // Create controls container
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'model-viewer-controls model-viewer-controls--hidden';
        controlsContainer.style.opacity = '0';
        controlsContainer.style.pointerEvents = 'none';

        // Reset view button
        const resetBtn = document.createElement('button');
        resetBtn.className = 'model-control-btn';
        resetBtn.innerHTML = '<i class="fas fa-home"></i>';
        resetBtn.title = 'Reset View';
        resetBtn.addEventListener('click', () => this.resetView());
        // Rotate toggle button
        const rotateBtn = document.createElement('button');
        rotateBtn.className = 'model-control-btn';
        rotateBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        rotateBtn.title = 'Toggle Auto Rotation';
        rotateBtn.addEventListener('click', () => this.toggleRotation());
        // X-ray toggle button
        const xrayBtn = document.createElement('button');
        xrayBtn.className = 'model-control-btn';
        xrayBtn.innerHTML = '<i class="fa-regular fa-eye-slash"></i>';
        xrayBtn.title = 'Toggle X-Ray (On)';
        xrayBtn.addEventListener('click', () => this.toggleXRay());
        // Fullscreen button
        const fullscreenBtn = document.createElement('button');
        fullscreenBtn.className = 'model-control-btn';
        fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
        fullscreenBtn.title = 'Enter Fullscreen';
        fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

        controlsContainer.appendChild(resetBtn);
        controlsContainer.appendChild(rotateBtn);
        controlsContainer.appendChild(xrayBtn);
        controlsContainer.appendChild(fullscreenBtn);

        // SD / HD quality button
        this.ensureQualityStyles();
        const qualityBtn = document.createElement('button');
        qualityBtn.className = 'model-control-btn model-quality-btn';
        qualityBtn.disabled = true;
        const qualityIcon = document.createElement('img');
        qualityIcon.className = 'model-quality-icon';
        qualityIcon.alt = 'Model quality';
        qualityIcon.draggable = false;
        qualityBtn.appendChild(qualityIcon);
        qualityBtn.addEventListener('click', () => this.toggleQuality());
        controlsContainer.appendChild(qualityBtn);
        this.qualityBtn = qualityBtn;
        this.qualityIcon = qualityIcon;

        this.container.appendChild(controlsContainer);
        this.controlsContainer = controlsContainer;

        // Keep the icon in sync with the theme
        this.updateQualityButton();
        new MutationObserver(() => this.updateQualityButton())
            .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    ensureQualityStyles() {
        if (document.getElementById('model-quality-styles')) return;
        const style = document.createElement('style');
        style.id = 'model-quality-styles';
        style.textContent = `
            .model-quality-icon {
                width: 20px;
                height: 20px;
                object-fit: contain;
                display: block;
                pointer-events: none;
                user-select: none;
            }
            .model-quality-btn.model-control-btn--unavailable {
                opacity: 0.4;
                cursor: not-allowed;
            }
            .model-quality-btn.model-control-btn--busy {
                cursor: progress;
            }
        `;
        document.head.appendChild(style);
    }

    // Fade the controls in
    showControls() {
        if (!this.controlsContainer) return;
        void this.controlsContainer.offsetWidth;
        this.controlsContainer.classList.remove('model-viewer-controls--hidden');
        this.controlsContainer.style.opacity = '';
        this.controlsContainer.style.pointerEvents = '';
    }

    async fetchModel(id) {
        try {
            const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
            const tanksData = await tanksResponse.json();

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
            this.gltfLoader.load(url, resolve, onProgress, reject);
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

    getThemeSuffix() {
        // Dark is the site default
        return document.documentElement.classList.contains('light-theme') ? 'light' : 'dark';
    }

    updateQualityButton() {
        const btn = this.qualityBtn;
        if (!btn) return;

        const hasHD = this.hasHDModel();
        const ready = !!this.model;
        const busy = this.isSwitchingQuality;

        btn.disabled = !hasHD || !ready || busy;
        btn.classList.toggle('model-control-btn--unavailable', ready && !hasHD);
        btn.classList.toggle('model-control-btn--busy', busy);
        btn.classList.toggle('active', this.currentQuality === 'hd');

        // Icon shows the quality that is currently displayed
        const icon = this.qualityIcon;
        if (icon) {
            const src = `${this.qualityIconBase}${this.currentQuality.toUpperCase()}_${this.getThemeSuffix()}.png`;
            if (icon.getAttribute('src') !== src) icon.setAttribute('src', src);
        }

        if (busy) {
            btn.title = 'Loading model...';
        } else if (!hasHD) {
            btn.title = 'HD model not available for this tank';
        } else {
            btn.title = this.currentQuality === 'sd' ? 'Switch to HD model' : 'Switch to SD model';
        }
    }

    toggleQuality() {
        return this.setQuality(this.currentQuality === 'sd' ? 'hd' : 'sd');
    }

    async setQuality(quality) {
        if (this.isSwitchingQuality || quality === this.currentQuality || !this.model) return;
        if (quality === 'hd' && !this.hasHDModel()) return;

        const label = quality.toUpperCase();
        const url = quality === 'hd' ? this.modelPathHD : this.modelPathSD;
        const needsLoad = !this.modelCache[quality];

        this.isSwitchingQuality = true;
        this.updateQualityButton();

        try {
            // Only download the model the first time it is requested
            if (needsLoad) {
                this.showQualityLoadingState(label);
                const glb = await this.loadGLB(url, (xhr) => this.updateQualityProgress(xhr));
                this.modelCache[quality] = this.centerModel(glb.scene);
            }

            const next = this.modelCache[quality];
            const previous = this.model;

            // X-ray is applied per model
            const wasXray = this.xray;
            if (wasXray) this.toggleXRay();

            // Keep the current spin so the swap isn't visible as a jump
            next.rotation.copy(previous.rotation);

            this.scene.remove(previous);
            this.scene.add(next);
            this.model = next;
            this.currentQuality = quality;

            this.updateShadowCasting();
            this.applyEnvIntensity();
            if (wasXray) this.toggleXRay();

            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera);
            }
            await this.waitForNextFrame();
            this.hideQualityLoadingState();
        } catch (error) {
            console.error(`Error loading ${label} model:`, error);
            this.showQualityLoadingError(`Failed to load ${label} model`);
        } finally {
            this.isSwitchingQuality = false;
            this.updateQualityButton();
        }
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
            <p class="model-quality-loading-text">Loading ${label} Model...</p>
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
            if (text) text.textContent = `Loading ${label} Model... ${pct}%`;
        } else if (xhr.loaded) {
            // Server didn't send a size
            if (bar) bar.style.width = '100%';
            if (text) text.textContent = `Loading ${label} Model... ${(xhr.loaded / 1048576).toFixed(1)} MB`;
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
            console.log(glb.scene);
            this.model = this.centerModel(glb.scene);
            this.modelCache.sd = this.model;
            this.currentQuality = 'sd';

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
            this.showControls();
            this.updateQualityButton();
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

        if (this.controls) {
            this.controls.target.set(0, model.position.y + 0.3, 0);
            this.controls.update();
            this.initialTarget = this.controls.target.clone();
        }
        return model;
    }

    updateShadowCasting() {
        if (!this.model) return;
        const moduleNames = ["engine", "fuel", "crew", "ammo"];

        this.model.traverse((child) => {
            if (!child.isMesh) return;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const isModule = mats.some(m => moduleNames.includes(m.name));
            child.castShadow = !isModule && !this.xray;
            child.receiveShadow = true;
        });
    }

    drawBoundingBox(child, mat){
        mat.transparent = true;
        mat.opacity = 0.3;
        mat.depthWrite = true;
        mat.depthTest = true;
        mat.renderOrder = 999;
        mat.needsUpdate = true;

        const hex = (() => {
            switch (mat.name?.toLowerCase()) {
                case "engine":
                    return "#FF4E17";
                case "fuel":
                    return "#F2C44B";
                case "crew":
                    return "#FFEFD0";
                case "ammo":
                    return "#6EFFCD";
                default:
                    return "#FFFFFF";
            }
        })();

       // Get size from geometry
        child.geometry.computeBoundingBox();
        const size = new THREE.Vector3();
        child.geometry.boundingBox.getSize(size);

        // Apply mesh's local scale
        const localScale = new THREE.Vector3();
        child.getWorldScale(localScale);
        size.multiply(localScale);

        const geom = new THREE.BoxGeometry(size.x, size.y, size.z);
        const edges = new THREE.EdgesGeometry(geom);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
            color: hex
        }));

        child.getWorldPosition(line.position);
        const quat = new THREE.Quaternion();
        child.getWorldQuaternion(quat);
        line.setRotationFromQuaternion(quat);

        line.userData.child = child;
        this.scene.add(line);
        this.boundingBoxes.push(line);
    }

    removeBoundingBox(){
        this.boundingBoxes.forEach(box => {
            this.scene.remove(box);
            if (box.geometry) box.geometry.dispose();
            if (box.material) box.material.dispose();
        })
        this.boundingBoxes = [];
    }

    toggleXRay() {
        this.xray = !this.xray;

        const moduleNames = ["engine", "fuel", "crew", "ammo"];
        let moduleOpacity = 0.5625;

        if (this.xray) {
            this.model.traverse((child) => {
                    if (child.isMesh && child.material) {
                        const materials = Array.isArray(child.material) ? child.material : [child.material];
                        materials.forEach(mat => {

                            if (moduleNames.includes(mat.name)) {
                                this.drawBoundingBox(child, mat);
                                mat.transparent = true;
                                mat.opacity = moduleOpacity;
                                mat.depthWrite = true;
                                mat.depthTest = true;
                                mat.renderOrder = 999;
                                mat.needsUpdate = true;
                                console.log(child)
                            }
                            if (!moduleNames.includes(mat.name)) {
                                mat.transparent = true;
                                mat.opacity = 0.25;
                                mat.depthWrite = false;
                                mat.depthTest = true;
                                mat.renderOrder = -1;
                                mat.needsUpdate = true;
                            }
                        })
                    }
            })

            this.renderer.sortObjects = true;
        } else {
            this.removeBoundingBox();
            this.model.traverse((child) => {
                if (child.isMesh && child.material) {
                    const materials = Array.isArray(child.material) ? child.material : [child.material];
                    materials.forEach(mat => {

                        // DEV NOTE: Temporary fix. Storing/Returning original materials would be better
                        if (moduleNames.includes(mat.name)) {
                            mat.transparent = true;
                            mat.opacity = 0;
                        }
                        if (!moduleNames.includes(mat.name)) {
                            mat.opacity = 1;
                            mat.transparent = false;
                        }
                        mat.depthWrite = true;
                        mat.needsUpdate = true;

                    })
                }
            })
        }
        this.updateShadowCasting();

        const xrayBtn = this.container.querySelector('.model-control-btn:nth-child(3)');
        if (xrayBtn) {
            if (this.xray) {
                xrayBtn.classList.add('active');
                xrayBtn.innerHTML = '<i class="fa-solid fa-eye"></i>';
                xrayBtn.title = 'Toggle X-Ray (On)';
            } else {
                xrayBtn.classList.remove('active');
                xrayBtn.innerHTML = '<i class="fa-regular fa-eye-slash"></i>';
                xrayBtn.title = 'Toggle X-Ray (Off)';
            }
        }
    }

    toggleRotation() {
        this.isRotating = !this.isRotating;

        // Update button state
        const rotateBtn = this.container.querySelector('.model-control-btn:nth-child(2)');
        if (rotateBtn) {
            if (this.isRotating) {
                rotateBtn.classList.add('active');
            } else {
                rotateBtn.classList.remove('active');
            }
        }
    }

    resetView() {
        if (this.controls) {
            // Restore the initial camera position and target
            if (this.initialCameraPosition) {
                this.camera.position.copy(this.initialCameraPosition);
            }
            if (this.initialTarget) {
                this.controls.target.copy(this.initialTarget);
            }
            this.controls.update();
        }

        // Reset model rotation
        if (this.model) {
            this.model.rotation.set(0, 0, 0);

            // Update bounding box positions to match reset rotation
            this.boundingBoxes.forEach(line => {
                const child = line.userData.child;
                child.getWorldPosition(line.position);
                child.getWorldQuaternion(line.quaternion);
            });
        }

        // Stop auto rotation when resetting
        this.isRotating = false;
        const rotateBtn = this.container.querySelector('.model-control-btn:nth-child(2)');
        if (rotateBtn) {
            rotateBtn.classList.remove('active');
        }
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

        // Handle auto rotation
        if (this.isRotating && this.model) {
            // Uncomment line below for fan meme
            // this.model.children[9].rotation.y -= THREE.MathUtils.degToRad(this.rotationSpeed) * delta;
            this.model.rotation.y += THREE.MathUtils.degToRad(this.rotationSpeed) * delta;
            this.boundingBoxes.forEach(line => {
                const child = line.userData.child;
                child.getWorldPosition(line.position);
                child.getWorldQuaternion(line.quaternion);
            })
        }

        if (this.controls) {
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
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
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
    }
});