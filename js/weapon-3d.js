// Armas 3D (Three.js via CDN, importmap no index.html).
// Um único renderer/canvas reaproveitado: montar em outro lugar
// desmonta o anterior — nunca um WebGL context por arma da lista.
// Cores chapadas da paleta original por coluna UV, sem textura.
// Modelos GLB que o Ygor subiu em sprites/gun/ (2026-12-25).
// Arma nova que reutiliza sprite de blaster usa o modelo do sprite.
export const WEAPON_3D_IDS = new Set([
  "blaster-a", "blaster-b", "blaster-c", "blaster-d", "blaster-e",
  "blaster-f", "blaster-g", "blaster-h", "blaster-i", "blaster-j",
  "blaster-k", "blaster-l", "blaster-m", "blaster-n", "blaster-o",
  "blaster-p", "blaster-q", "blaster-r"
]);
export function weapon3DModelId(def) {
  if (!def) return null;
  if (WEAPON_3D_IDS.has(def.id)) return def.id;
  const fromSprite = /sprites\/gun\/([a-z0-9-]+)\.png$/i.exec(def.sprite || "")?.[1];
  return WEAPON_3D_IDS.has(fromSprite) ? fromSprite : null;
}
export const hasWeapon3D = def => !!weapon3DModelId(def);
const PALETTE = ["#865CD2", "#3E3E46", "#696F86", "#9DA4C4", "#C1C1D8"];

let THREE = null, GLTFLoader = null, renderer = null, scene = null, camera = null;
let current = null; // {container, model, mode, raf, token}
const modelCache = new Map();

async function ensureThree() {
  if (THREE) return;
  THREE = await import("three");
  ({ GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js"));
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 5, 2);
  scene.add(sun);
}

async function loadModel(id) {
  if (!modelCache.has(id)) {
    modelCache.set(id, new Promise((resolve, reject) => {
      new GLTFLoader().load(`sprites/gun/${id}.glb`, gltf => {
        const model = gltf.scene;
        model.traverse(obj => {
          if (!obj.isMesh) return;
          const uv = obj.geometry.attributes.uv;
          const pos = obj.geometry.attributes.position;
          const colors = new Float32Array(pos.count * 3);
          for (let i = 0; i < pos.count; i++) {
            const col = uv ? Math.min(4, Math.floor(uv.getX(i) * 5)) : 3;
            const c = new THREE.Color(PALETTE[col]);
            colors.set([c.r, c.g, c.b], i * 3);
          }
          obj.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          obj.userData.colorMaterial = new THREE.MeshLambertMaterial({
            vertexColors: true, flatShading: true });
          // Blueprint: arestas reais do modelo, linhas brancas.
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(obj.geometry, 24),
            new THREE.LineBasicMaterial({ color: 0xf0f8ff }));
          edges.userData.isBlueprintEdges = true;
          obj.add(edges);
        });
        const box = new THREE.Box3().setFromObject(model);
        model.position.sub(box.getCenter(new THREE.Vector3()));
        const size = box.getSize(new THREE.Vector3());
        model.userData.radius = Math.max(size.x, size.y, size.z) / 2 || 1;
        resolve(model);
      }, undefined, reject);
    }));
  }
  return modelCache.get(id);
}

export function unmountWeapon3D() {
  if (!current) return;
  cancelAnimationFrame(current.raf);
  if (current.model) scene?.remove(current.model);
  renderer?.domElement.remove();
  current = null;
}

// mode: "blueprint" (de lado, linhas brancas, parado) ou
//       "spin" (colorida girando). onFail: fallback pro sprite.
export async function mountWeapon3D(container, def, mode, onFail) {
  if (!hasWeapon3D(def) || !container) { onFail?.(); return; }
  const token = {};
  unmountWeapon3D();
  current = { container, model: null, mode, raf: 0, token };
  try {
    await ensureThree();
    const model = await loadModel(weapon3DModelId(def));
    if (current?.token !== token || !container.isConnected) return;
    current.model = model;
    const blueprint = mode === "blueprint";
    model.traverse(obj => {
      if (obj.isMesh) {
        obj.material = blueprint
          ? new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true })
          : obj.userData.colorMaterial;
      }
      if (obj.userData.isBlueprintEdges) obj.visible = blueprint;
    });
    model.rotation.set(0, 0, 0);
    scene.add(model);
    const canvas = renderer.domElement;
    canvas.className = "weapon-3d-canvas";
    container.replaceChildren(canvas);
    const resize = () => {
      const w = container.clientWidth || 300, h = container.clientHeight || 200;
      renderer.setSize(w, h, false);
      const aspect = w / h, r = model.userData.radius * 1.15;
      camera.left = -r * aspect; camera.right = r * aspect;
      camera.top = r; camera.bottom = -r;
      camera.updateProjectionMatrix();
    };
    resize();
    let az = Math.PI / 4;
    const frame = () => {
      if (current?.token !== token) return;
      if (blueprint) {
        // De lado, como deitada na mesa: elevação 0, vista lateral.
        camera.position.set(10, 0, 0);
      } else {
        az += 0.015;
        const el = 35.26 * Math.PI / 180;
        camera.position.set(
          10 * Math.cos(el) * Math.sin(az),
          10 * Math.sin(el),
          10 * Math.cos(el) * Math.cos(az));
      }
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      if (!blueprint) current.raf = requestAnimationFrame(frame);
    };
    frame();
    if (blueprint) requestAnimationFrame(() => { resize(); frame(); });
  } catch (error) {
    console.warn("weapon-3d: fallback pro sprite", def.id, error);
    if (current?.token === token) { unmountWeapon3D(); onFail?.(); }
  }
}
