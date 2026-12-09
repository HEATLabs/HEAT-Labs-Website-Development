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

        // Animation state (or just the helicopter mode)
        this.isRotating = false;
        this.rotationSpeed = 8; // degrees per second

        this.mixer = null;
        this.clock = new THREE.Clock();

        // Axis Arrows
        this.axisArrows = false;
        this.axisLength = 10;
        this.xAxis = new THREE.ArrowHelper(
            new THREE.Vector3(1, 0, 0),
            new THREE.Vector3(0, .005, 0),
            this.axisLength,
            0xff0000
        );
        this.yAxis = new THREE.ArrowHelper(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, .005, 0),
            this.axisLength,
            0x00ff00
        );
        this.zAxis = new THREE.ArrowHelper(
            new THREE.Vector3(0, 0, 1),
            new THREE.Vector3(0, .005, 0),
            this.axisLength,
            0x0000ff
        );

        // Toggle XRay
        this.xray = false;
        this.boundingBoxes = [];

        this.staticArmor = false;
        this.armorViewer = false;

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
                map: "https://cdn4.heatlabs.net/environments/test-textures/asphalt_13_am.png",
                normalMap: "",
                roughnessMap: "https://cdn4.heatlabs.net/environments/test-textures/asphalt_13_glossy_nm.png",
                metalnessMap: "",
                aoMap: "",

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

        this.init();
    }

    async init() {
        this.setupScene();
        this.setupCamera();
        this.setupRenderer();
        this.setupControls();
        this.setupLighting();
        await this.setupGrid();
        this.createControlsUI();
        await this.fetchModel(this.tankId);
        this.loadModel();
        this.animate();
    }

    setupScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a1a);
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
        this.renderer.outputEncoding = THREE.sRGBEncoding;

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
        this.controls.target.set(0, 2, 0);
    }

    setupLighting() {
        // Store lighting references
        this.lights = {
            ambient: null,
            directional: null,
            fill: null
        };

        // Ambient light
        this.lights.ambient = new THREE.AmbientLight(0x404040, 0.6);

        this.scene.add(this.lights.ambient);

        // Directional light (main light)
        this.lights.directional = new THREE.DirectionalLight(0xffffff, 1);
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
        this.lights.fill = new THREE.DirectionalLight(0xffffff, 0.3);
        this.lights.fill.position.set(-5, 5, -5);
        this.lights.fill.castShadow = false;
        this.scene.add(this.lights.fill);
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
                    tex.encoding = isColor ? THREE.sRGBEncoding : THREE.LinearEncoding;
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
        controlsContainer.className = 'model-viewer-controls';

        // Rotate toggle button
        const rotateBtn = document.createElement('button');
        rotateBtn.className = 'model-control-btn';
        rotateBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        rotateBtn.title = 'Toggle Auto Rotation';
        rotateBtn.addEventListener('click', () => this.toggleRotation());

        // Reset view button
        const resetBtn = document.createElement('button');
        resetBtn.className = 'model-control-btn';
        resetBtn.innerHTML = '<i class="fas fa-home"></i>';
        resetBtn.title = 'Reset View';
        resetBtn.addEventListener('click', () => this.resetView());

        // Shadow toggle button
        const shadowBtn = document.createElement('button');
        shadowBtn.className = 'model-control-btn';
        shadowBtn.innerHTML = '<i class="far fa-lightbulb"></i>';
        shadowBtn.title = 'Toggle Axes (Off)';
        shadowBtn.addEventListener('click', () => this.toggleAxisArrows());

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

        const staticArmorBtn = document.createElement('button');
        staticArmorBtn.className = 'model-control-btn';
        staticArmorBtn.innerHTML = '<i class="fa-brands fa-stack-overflow"></i>';
        staticArmorBtn.title = 'Static Armor';
        staticArmorBtn.addEventListener('click', () => this.toggleStaticArmor());

        controlsContainer.appendChild(rotateBtn);
        controlsContainer.appendChild(resetBtn);
        controlsContainer.appendChild(shadowBtn);
        controlsContainer.appendChild(xrayBtn);
        controlsContainer.appendChild(fullscreenBtn);
        controlsContainer.appendChild(staticArmorBtn);


        this.container.appendChild(controlsContainer);
    }

    async fetchModel(id) {
        try {
            const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
            const tanksData = await tanksResponse.json();

            try {
                const tank = tanksData.find(t => t.id.toString() === id.toString());
                if (tank) {
                    // Only SD for now
                    if (tank.modelSD) {
                        this.modelPath = tank.modelSD;
                    } else {
                        console.warn('No modelSD for tank ID:', id, '- using default model path');
                    }
                }
            } catch (error){
                console.error('Error in find ID: ',error);
            }

        } catch (error) {
            console.error('Could not fetch tank model with ID:', id);
            console.error('Fetch Error: ',error);

        }
    }

    async loadModel(){
        this.showLoadingState();
        try {
            const loader = new THREE.GLTFLoader();
            const dracoLoader = new THREE.DRACOLoader();
            dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
            loader.setDRACOLoader(dracoLoader);
            const glb = await new Promise((resolve, reject) => {
                loader.load(this.modelPath, resolve, undefined, reject);
            });
            console.log(glb.scene);
            this.model = this.centerModel(glb.scene);

            this.scene.add(this.model);
            this.updateShadowCasting();
            this.hideLoadingState();
        } catch (error) {
            console.error('Error loading model:', error);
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
            this.controls.target.set(0, model.position.y + 0.7, 0);
            this.controls.update();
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

    toggleAxisArrows(){
        this.axisArrows = !this.axisArrows;

        if (this.axisArrows) {
            this.scene.add(this.xAxis);
            this.scene.add(this.yAxis);
            this.scene.add(this.zAxis);
        } else {
            this.scene.remove(this.xAxis);
            this.scene.remove(this.yAxis);
            this.scene.remove(this.zAxis);
        }

        const shadowBtn = this.container.querySelector('.model-control-btn:nth-child(3)');
        if (shadowBtn) {
            if (this.axisArrows) {
                shadowBtn.classList.add('active');
                shadowBtn.innerHTML = '<i class="fas fa-lightbulb"></i>';
                shadowBtn.title = 'Toggle Axes (On)';
            } else {
                shadowBtn.classList.remove('active');
                shadowBtn.innerHTML = '<i class="far fa-lightbulb"></i>';
                shadowBtn.title = 'Toggle Axes (Off)';
            }
        }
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
        let moduleOpacity = this.armorViewer ? 0.6875 : 0.5625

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

        const shadowBtn = this.container.querySelector('.model-control-btn:nth-child(4)');
        if (shadowBtn) {
            if (this.xray) {
                shadowBtn.classList.add('active');
                shadowBtn.innerHTML = '<i class="fa-solid fa-eye"></i>';
                shadowBtn.title = 'Toggle X-Ray (On)';
            } else {
                shadowBtn.classList.remove('active');
                shadowBtn.innerHTML = '<i class="fa-regular fa-eye-slash"></i>';
                shadowBtn.title = 'Toggle X-Ray (Off)';
            }
        }
    }

    // DEV NOTE: function is not functional and incomplete
    toggleStaticArmor(){
        this.staticArmor = !this.staticArmor;

        const nonPen = new THREE.MeshBasicMaterial( { color: 0xff0000 });
        nonPen.map = this.model.children[50].material.map
        const partialPen = new THREE.MeshBasicMaterial( { color: 0xFFE200 } );
        partialPen.map = this.model.children[50].material.map
        const canPen = new THREE.MeshBasicMaterial( { color: 0x78E7BF } );
        canPen.map = this.model.children[50].material.map



        if (this.staticArmor) {
            this.xray = true;
            this.toggleXRay();
            this.originalMaterials = [];

            this.model.traverse((child) => {
                if (child.isMesh && child.material) {
                    const materials = Array.isArray(child.material) ? child.material : [child.material];
                    const originalMats = [...materials];
                    const hasTexture = child.material.map ? true : false;


                    if (!child.name.toLowerCase().includes('chassis')) {
                        if (child.name.toLowerCase().includes('gun')) {

                            child.material = nonPen;
                        }
                        if (child.name.toLowerCase().includes('partial')) {
                            child.material = partialPen;
                        }
                        if (child.name.toLowerCase().includes('pen')) {
                            child.material = canPen;
                        }
                    }

                    this.originalMaterials.push({ mesh: child, materials: originalMats });
                }
            })
        }
        else {
            if (this.originalMaterials) {
                this.originalMaterials.forEach(item => {
                    item.mesh.material = item.materials[0];
                });
                this.originalMaterials = [];
            }
        }



    }


    toggleRotation() {
        this.isRotating = !this.isRotating;

        // Update button state
        const rotateBtn = this.container.querySelector('.model-control-btn:nth-child(1)');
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
            this.controls.reset();
        }

        // Stop auto rotation when resetting
        this.isRotating = false;
        const rotateBtn = this.container.querySelector('.model-control-btn:nth-child(1)');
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
        if (this.loadingElement) {
            this.loadingElement.remove();
            this.loadingElement = null;
        }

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