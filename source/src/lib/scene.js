import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import crest from './crest.json';
import { PEOPLE, POSES, ROOM } from './photos.js';

// One long daylit stone room. Each section of the page is a bay, and scrolling moves the camera between bays.
const BAY = 15;
const AT = { hero: 0, inside: 1, poses: 2, people: 3, coach: 4, register: 5, visit: 6 };
const FOV = 30;
const TAN = Math.tan((FOV / 2) * (Math.PI / 180));
const FONT = '"Anek Bangla Variable", "Anek Bangla", system-ui, sans-serif';
const STONE = '#dcd8ca';

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/* ---------- textures drawn in code ---------- */

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function seeded(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 4294967296; }

// Soft shadows of branches, as if sunlight came through a tree. Drawn small, so stretching it blurs it.
function leafTexture() {
  const [c, g] = canvas(320, 320);
  const rnd = seeded(11);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320);
  const leaf = (x, y, a, l) => {
    for (const ox of [-320, 0, 320]) for (const oy of [-320, 0, 320]) {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.3, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.3, 0, 0); g.fill();
      g.restore();
    }
  };
  for (let b = 0; b < 6; b++) {
    let x = rnd() * 320, y = rnd() * 320, a = 0.5 + rnd() * 0.9;
    g.fillStyle = `rgba(78,92,62,${0.1 + rnd() * 0.17})`;
    for (let i = 0; i < 15; i++) {
      x += Math.cos(a) * 11; y += Math.sin(a) * 11; a += (rnd() - 0.5) * 0.3;
      if (rnd() > 0.2) leaf(x, y, a + 0.6 + rnd() * 0.6, 14 + rnd() * 24); if (rnd() > 0.2) leaf(x, y, a - 0.6 - rnd() * 0.6, 14 + rnd() * 24);
    }
  }
  const [s, h] = canvas(112, 112);
  h.imageSmoothingQuality = 'high';
  h.drawImage(c, 0, 0, 112, 112);
  const t = new THREE.CanvasTexture(s);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function grainTexture() {
  const [c, g] = canvas(256, 256);
  const d = g.createImageData(256, 256);
  const rnd = seeded(5);
  for (let i = 0; i < d.data.length; i += 4) { const v = 205 + rnd() * 50; d.data.set([v, v, v, 255], i); }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function fitText(g, text, max, size, weight) {
  do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(text).width > max && size > 24);
}

/* ---------- objects ---------- */

const pictureShader = {
  vertexShader: `varying vec2 vUv; varying vec3 vV; varying vec3 vN;
    void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vV=cameraPosition-w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  // a picture behind glass: rounded corners, and a band of light that slides as the view changes
  fragmentShader: `uniform sampler2D map; uniform vec2 uSize; uniform float uR, uAlpha, uFade, uGlare; varying vec2 vUv; varying vec3 vV; varying vec3 vN;
    void main(){
      vec2 q=abs((vUv-.5)*uSize)-(uSize*.5-uR); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uR;
      float a=1.-smoothstep(-fwidth(d),fwidth(d),d);
      vec3 c=texture2D(map,vUv).rgb; vec3 v=normalize(vV); vec3 n=normalize(vN);
      float s=vUv.x*.8+vUv.y*.55-.62+dot(v,normalize(cross(vec3(0.,1.,0.),n)))*2.6;
      float band=smoothstep(.17,.0,abs(s))*.13+smoothstep(.035,.0,abs(s-.27))*.10;
      c+=uGlare*(band+pow(1.-max(dot(v,n),0.),4.)*.35);
      gl_FragColor=vec4(c, a*uAlpha*mix(1.,smoothstep(.62,.0,vUv.y)*.8+.0,uFade));
      #include <colorspace_fragment>
    }`,
};

function picture(map, w, h, { r = 0.07, alpha = 1, fade = 0, glare = 1 } = {}) {
  // CustomBlending keeps these in the opaque pass, so the glass crest can refract them too
  return new THREE.ShaderMaterial({
    ...pictureShader, side: THREE.DoubleSide, blending: THREE.CustomBlending, toneMapped: false,
    uniforms: { map: { value: map }, uSize: { value: new THREE.Vector2(w, h) }, uR: { value: r }, uAlpha: { value: alpha }, uFade: { value: fade }, uGlare: { value: glare } },
  });
}

export function createScene(host, { sections, onPick }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.6 : 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.transmissionResolutionScale = phone ? 0.5 : 0.75;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STONE);
  scene.fog = new THREE.Fog(STONE, 16, 46);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.02);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.5;
  scene.add(new THREE.HemisphereLight('#fffefa', '#aba78c', 0.8));
  const sun = new THREE.DirectionalLight('#fffdf8', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 1, far: 30 });
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* room */
  const grain = grainTexture();
  const tex = (rx, ry) => { const t = grain.clone(); t.repeat.set(rx, ry); return t; };
  const long = BAY * 9;
  const mid = BAY * 3;
  const wallMat = new THREE.MeshStandardMaterial({ color: '#cdc8ba', roughness: 0.95, bumpMap: tex(90, 9), bumpScale: 0.5 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#aca28e', roughness: 0.36, metalness: 0.02, roughnessMap: tex(60, 9) });
  const pierMat = new THREE.MeshStandardMaterial({ color: '#abb09b', roughness: 0.92, bumpMap: tex(2, 8), bumpScale: 0.5 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(long, 16), wallMat);
  wall.position.set(mid, 8, -4.6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(long, 24), floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(mid, 0, 7.4);
  wall.receiveShadow = ground.receiveShadow = true;
  wall.renderOrder = ground.renderOrder = -4;
  scene.add(wall, ground);
  for (let i = -1; i < 7; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 16, 3), pierMat);
    p.position.set((i + 0.5) * BAY, 8, -3.4);
    p.castShadow = p.receiveShadow = true;
    p.renderOrder = -3;
    scene.add(p);
  }
  // leaf shadows lie over the wall and floor and drift a little
  const leafA = leafTexture();
  const leafB = leafA.clone();
  leafA.repeat.set(long / 17, 16 / 17); leafB.repeat.set(long / 17, 24 / 15);
  const shade = (map) => new THREE.MeshBasicMaterial({ map, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, depthWrite: false, toneMapped: false, fog: false });
  const s1 = new THREE.Mesh(wall.geometry, shade(leafA)); s1.position.copy(wall.position); s1.position.z += 0.02;
  const s2 = new THREE.Mesh(ground.geometry, shade(leafB)); s2.rotation.copy(ground.rotation); s2.position.copy(ground.position); s2.position.y = 0.012;
  s1.renderOrder = s2.renderOrder = -3;
  scene.add(s1, s2);

  /* river stones */
  const stoneMat = [new THREE.MeshStandardMaterial({ color: '#968c7a', roughness: 0.66 }), new THREE.MeshStandardMaterial({ color: '#697058', roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: '#77604d', roughness: 0.62 })];
  const stone = (x, z, sx, sy, sz, seed, m = 0) => {
    let g = new THREE.IcosahedronGeometry(1, 20);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g = mergeVertices(g); // shared corners give a smooth surface
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + 0.07 * Math.sin(v.x * 2.3 + seed) * Math.cos(v.z * 2.1 - seed) + 0.05 * Math.sin(v.y * 3 + v.x * 1.7 + seed * 2);
      v.multiplyScalar(n);
      if (v.y > 0.62) v.y = 0.62 + (v.y - 0.62) * 0.35;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const s = new THREE.Mesh(g, stoneMat[m]);
    s.scale.set(sx, sy, sz); s.position.set(x, sy * 0.72, z); s.rotation.y = seed;
    s.castShadow = s.receiveShadow = true;
    scene.add(s);
    return s;
  };

  /* crest */
  const gold = new THREE.MeshStandardMaterial({ color: '#d9bd8b', metalness: 0.8, roughness: 0.36, envMapIntensity: 1.9, emissive: '#4a3718', emissiveIntensity: 0.4 }); // logo only
  const steel = new THREE.MeshStandardMaterial({ color: '#96988a', metalness: 0.9, roughness: 0.28, envMapIntensity: 1.6 });
  const pearl = new THREE.MeshStandardMaterial({ color: '#fbfaf6', metalness: 0.1, roughness: 0.3, emissive: '#fff', emissiveIntensity: 0.25 });
  const lion = [];
  const word = [];
  for (const { o, h } of crest) {
    const s = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y)));
    s.holes = h.map((q) => new THREE.Path(q.map(([x, y]) => new THREE.Vector2(x, y))));
    (Math.max(...o.map((q) => q[1])) < -0.58 ? word : lion).push(s);
  }
  const lionGeo = new THREE.ExtrudeGeometry(lion, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.005, bevelSegments: 3, curveSegments: 1 });
  const wordGeo = new THREE.ExtrudeGeometry(word, { depth: 0.035, bevelEnabled: false, curveSegments: 1 });
  const crestGroup = (words = true) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(lionGeo, gold);
    a.castShadow = true;
    g.add(a);
    if (words) g.add(new THREE.Mesh(wordGeo, pearl));
    return g;
  };
  const medal = new THREE.Group();
  {
    const face = crestGroup();
    face.position.z = 0.1;
    // a thick lens of smoked glass with softly rounded edges
    const pts = [];
    const R = 1.0, T = 0.13, B = 0.09;
    pts.push(new THREE.Vector2(0, -T));
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * (Math.PI / 2); pts.push(new THREE.Vector2(R - B + Math.cos(a) * B, -T + B + Math.sin(a) * B)); }
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * (Math.PI / 2); pts.push(new THREE.Vector2(R - B + Math.cos(a) * B, T - B + Math.sin(a) * B)); }
    pts.push(new THREE.Vector2(0, T));
    const lens = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), new THREE.MeshPhysicalMaterial({ color: '#33322f', transmission: 1, thickness: 0.5, ior: 1.42, roughness: 0.07, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.03 }));
    lens.rotation.x = Math.PI / 2;
    lens.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.018, 16, 160), steel);
    ring.position.z = 0.0;
    medal.add(lens, ring, face);
    medal.scale.setScalar(1.36);
    medal.position.set(0, 1.9, 0);
  }
  scene.add(medal);

  /* pictures as solid slabs */
  const loader = new THREE.TextureLoader();
  const load = (src) => { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const slabMat = new THREE.MeshPhysicalMaterial({ color: '#f7f4ee', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 });
  const darkMat = new THREE.MeshPhysicalMaterial({ color: '#1b1916', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5 });
  const slab = (map, w, h, { mat = slabMat, lift = 0.02, glare = 1, pad = 0.055, depth = 0.22, r = 0.13 } = {}) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new RoundedBoxGeometry(w + pad * 2, h + pad * 2, depth, 6, 0.045), mat);
    box.castShadow = box.receiveShadow = true;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(map, w, h, { r: r * 0.5, glare }));
    front.position.z = depth / 2 + 0.004;
    front.renderOrder = 2;
    // faint reflection in the polished floor
    const mirror = new THREE.Mesh(front.geometry, picture(map, w, h, { alpha: 0.24, fade: 1, glare: 0 }));
    const H = h + pad * 2 + lift * 2;
    mirror.scale.y = -1; mirror.position.set(0, -H, depth / 2);
    mirror.material.depthTest = false; mirror.material.depthWrite = false; mirror.renderOrder = -2;
    g.add(box, front, mirror);
    g.userData = { front, mirror, w, h, y: H / 2 };
    g.position.y = H / 2;
    scene.add(g);
    return g;
  };

  /* first screen: the gym's own cover photo fills the view behind the crest */
  const COVER_ALPHA = 0.84; // 1 is the full photo; lower lets more of the cream wall through
  const COVER_BACK = 3.4; // how far behind the crest it stands
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    blending: THREE.CustomBlending, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: load(ROOM.src) }, uCrop: { value: new THREE.Vector4(1, 1, 0, 0) }, uAlpha: { value: COVER_ALPHA } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec4 uCrop; uniform float uAlpha; varying vec2 vUv;
      void main(){ float e=smoothstep(0.,.05,vUv.x)*smoothstep(1.,.95,vUv.x)*smoothstep(0.,.04,vUv.y)*smoothstep(1.,.96,vUv.y);
        gl_FragColor=vec4(texture2D(map,vUv*uCrop.xy+uCrop.zw).rgb,uAlpha*e);
        #include <colorspace_fragment>
      }`,
  }));
  cover.renderOrder = -1; // over the room, under the crest, and inside the glass refraction
  cover.frustumCulled = false;
  scene.add(cover);
  // soft shadow behind the crest so it stands clear of the photo
  const [dotC, dotG] = canvas(128, 128);
  const dg = dotG.createRadialGradient(64, 64, 6, 64, 64, 64);
  dg.addColorStop(0, 'rgba(24,20,14,.8)'); dg.addColorStop(0.55, 'rgba(24,20,14,.42)'); dg.addColorStop(1, 'rgba(24,20,14,0)');
  dotG.fillStyle = dg; dotG.fillRect(0, 0, 128, 128);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dotC), blending: THREE.CustomBlending, depthTest: false, depthWrite: false, fog: false }));
  contact.position.set(0.16, 1.68, -0.5); contact.renderOrder = -0.5;
  scene.add(contact);

  const room = slab(load(ROOM.src), 4.8, 3.6, { depth: 0.3 });
  room.position.x = AT.inside * BAY;
  stone(AT.inside * BAY + 2.75, 0.9, 0.55, 0.32, 0.42, 1, 1);

  const sets = {};
  const makeSet = (key, items, H) => {
    sets[key] = { at: 1, slabs: items.map((it, i) => {
      const s = slab(load(it.src), (H * it.w) / it.h, H);
      s.userData.pick = [key, i];
      return s;
    }) };
  };
  makeSet('poses', POSES, 3.5);
  makeSet('people', PEOPLE, 3.3);
  const place = (key, k) => {
    const { slabs, at } = sets[key];
    slabs.forEach((s, i) => {
      const d = ((i - at + 4) % 3) - 1;
      const wide = slabs[at].userData.w / 2 + s.userData.w / 2;
      s.position.x = lerp(s.position.x, AT[key] * BAY + d * wide * 0.86, k);
      s.position.z = lerp(s.position.z, d ? -1.5 : 0.7, k);
      s.rotation.y = lerp(s.rotation.y, d * -0.52, k);
    });
  };
  place('poses', 1); place('people', 1);
  stone(AT.poses * BAY + 1.7, 1.6, 0.42, 0.24, 0.34, 3, 2);
  stone(AT.people * BAY - 2.1, 1.7, 0.4, 0.22, 0.34, 5, 1);

  /* coach: an empty slab until the gym confirms someone */
  const [blankC, blankG] = canvas(960, 1200);
  const blankTex = new THREE.CanvasTexture(blankC);
  blankTex.colorSpace = THREE.SRGBColorSpace;
  const coach = slab(blankTex, 2.8, 3.5, { glare: 0.6 });
  coach.position.x = AT.coach * BAY;
  coach.rotation.y = 0.22;
  stone(AT.coach * BAY - 1.9, 0.9, 0.6, 0.34, 0.46, 2.6, 2);
  let coachMap = blankTex;
  const drawBlank = () => {
    const g = blankG;
    const bg = g.createLinearGradient(0, 0, 960, 1200);
    bg.addColorStop(0, '#f3efe3'); bg.addColorStop(1, '#dcd9c6');
    g.fillStyle = bg; g.fillRect(0, 0, 960, 1200);
    g.strokeStyle = '#7f8568'; g.lineWidth = 4; g.setLineDash([22, 18]);
    g.beginPath(); g.roundRect(70, 70, 820, 1060, 40); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#22241b'; g.textAlign = 'center';
    g.font = `600 84px ${FONT}`; g.fillText('Placeholder', 480, 580);
    g.font = `450 46px ${FONT}`; g.fillText('Coach’s photo goes here', 480, 668); g.fillText('once the gym confirms it', 480, 728);
    blankTex.needsUpdate = true;
  };

  /* registration pass */
  const [passC, passG] = canvas(1280, 800);
  const passTex = new THREE.CanvasTexture(passC);
  passTex.colorSpace = THREE.SRGBColorSpace; passTex.anisotropy = 8;
  const pass = slab(passTex, 3.6, 2.25, { mat: darkMat, depth: 0.14, pad: 0.02, r: 0.2 });
  pass.userData.mirror.visible = false;
  pass.position.set(AT.register * BAY, 2.0, 0);
  {
    const c = crestGroup();
    c.scale.setScalar(0.62); c.position.set(-1.12, 0.42, 0.08);
    pass.add(c);
  }
  stone(AT.register * BAY + 0.3, -0.2, 1.3, 0.42, 0.85, 1.4);
  stone(AT.register * BAY - 1.5, 0.5, 0.42, 0.24, 0.34, 3.3, 1);
  let card = { name: '', goal: '', time: '', status: '', step: 0 };
  const drawPass = () => {
    const g = passG;
    const bg = g.createLinearGradient(0, 0, 1280, 800);
    bg.addColorStop(0, '#46523a'); bg.addColorStop(0.55, '#242c1f'); bg.addColorStop(1, '#364030');
    g.fillStyle = bg; g.fillRect(0, 0, 1280, 800);
    g.textAlign = 'left'; g.fillStyle = '#fbfbf9';
    fitText(g, card.name || 'Your name', 1110, 96, 600); g.fillText(card.name || 'Your name', 84, 590);
    g.fillStyle = '#cdd3bf'; fitText(g, `${card.goal || 'Membership'}   ${card.time || 'ID number'}`, 1110, 48, 450);
    g.fillText(card.goal || 'Membership', 84, 672);
    const w = g.measureText(card.goal || 'Membership').width;
    g.fillText(card.time || 'ID number', 84 + w + 48, 672);
    g.textAlign = 'right'; g.fillStyle = '#e2e7d4'; g.font = `600 46px ${FONT}`; g.fillText(card.status, 1196, 130);
    passTex.needsUpdate = true;
  };
  const redraw = () => { drawBlank(); drawPass(); };
  redraw();
  document.fonts?.load(`600 40px ${FONT}`, 'Aক').then(redraw, () => {});

  /* the crest on the end wall */
  const sign = crestGroup(false); // carved from the same stone as the wall
  sign.children[0].material = new THREE.MeshStandardMaterial({ color: '#a39a82', roughness: 0.8 });
  sign.scale.setScalar(2.5); sign.position.set(AT.visit * BAY, 3.0, -4.5);
  scene.add(sign);
  stone(AT.visit * BAY - 1.6, -2.4, 1.1, 0.55, 0.8, 0.9);
  stone(AT.visit * BAY + 0.1, -2.2, 0.6, 0.34, 0.5, 2.4, 2);

  /* ---------- camera ---------- */
  // what each bay frames: centre, width, height, viewing angle, and the side of the screen it sits on
  const bay = (key, y, w, h, yaw, side, z = 0) => ({ key, x: AT[key] * BAY, y, z, w, h, yaw, side });
  const VIEWS = [
    bay('hero', 1.9, 3.5, 3.9, -0.16, 1),
    bay('inside', 1.88, 5.1, 3.9, 0.3, -1),
    bay('poses', 1.85, 5.9, 3.9, -0.12, 1),
    bay('people', 1.75, 6.0, 3.7, 0.12, -1),
    bay('coach', 1.85, 3.4, 3.9, -0.24, 1),
    bay('register', 1.85, 4.3, 3.6, -0.2, 1),
    bay('visit', 2.9, 4.4, 5.4, 0.3, -1, -4.4),
  ];
  let W = 1, H = 1, tall = false, marks = [];
  const measure = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    if (w !== W || h !== H) { W = w; H = h; renderer.setSize(W, H); } // resizing clears the picture, so only when needed
    tall = W / H < 1.05;
    camera.aspect = W / H;
    marks = VIEWS.map((v) => {
      const b = sections[v.key].getBoundingClientRect();
      const top = b.top + scrollY;
      return [top, Math.max(top, top + b.height - innerHeight)];
    });
    fitCover();
  };
  // size and place the cover photo so it fills the first screen at any shape
  const fitCover = () => {
    const [x, y, z, dist, yaw, pitch, sx, sy] = frame(VIEWS[0]);
    const vh = 2 * TAN * (dist + COVER_BACK), vw = vh * camera.aspect;
    const back = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new THREE.Vector3().crossVectors(back, right).multiplyScalar(-1);
    cover.position.set(x, y, z).addScaledVector(back, COVER_BACK).addScaledVector(right, -sx * vw).addScaledVector(up, -sy * vh);
    cover.rotation.set(-pitch, yaw, 0, 'YXZ');
    const w = vw * 1.2, h = vh * 1.16;
    cover.scale.set(w, h, 1);
    const shape = (w / h) / (ROOM.w / ROOM.h);
    const cx = Math.min(1, shape), cy = Math.min(1, 1 / shape);
    cover.material.uniforms.uCrop.value.set(cx, cy, (1 - cx) * (tall ? 0.72 : 0.5), (1 - cy) * 0.3);
  };
  let kit = null;
  const frame = (v) => {
    const form = v.key === 'register';
    const bar = 78 / H; // keep clear of the menu bar
    const flat = !tall && H < 500; // phone held sideways
    const rw = tall ? 0.94 : form ? 0.43 : flat ? 0.47 : 0.52, rh = tall ? 0.49 - bar : flat ? 0.92 - bar : 0.76;
    let { x, y, z, w, h, yaw } = v;
    let dist = Math.max(h / (rh * 2 * TAN), w / (rw * 2 * TAN * camera.aspect));
    if (v.key === 'inside' && kit) { x += (kit.x - 0.5) * 4.8; y += (0.5 - kit.y) * 3.6; z += 0.15; dist *= 0.46; yaw *= 0.35; }
    return [x, y, z, dist, yaw, 0.05, tall ? 0 : v.side * (form ? 0.265 : 0.225), tall ? 0.5 - (bar + 0.49) / 2 : flat ? -bar / 2 : -0.01];
  };
  const want = () => {
    const s = scrollY;
    let i = marks.findIndex(([, end]) => s <= end);
    if (i < 0) i = VIEWS.length - 1;
    const b = frame(VIEWS[i]);
    if (s >= marks[i][0] || i === 0) return [b, i];
    const a = frame(VIEWS[i - 1]);
    const t = ease((s - marks[i - 1][1]) / Math.max(1, marks[i][0] - marks[i - 1][1]));
    const m = a.map((n, k) => lerp(n, b[k], t));
    m[3] += Math.sin(t * Math.PI) * 2.2; // step back a little while passing between bays
    return [m, t > 0.5 ? i : i - 1];
  };

  /* ---------- pointer ---------- */
  const ptr = { x: 0, y: 0 };
  let active = 0, spin = 0, spinTo = 0, drag = null;
  const ray = new THREE.Raycaster();
  const cast = (e) => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2), camera);
    const set = sets[VIEWS[active].key];
    if (!set) return null;
    const hit = ray.intersectObjects(set.slabs.map((s) => s.userData.front))[0];
    return hit?.object.parent.userData.pick ?? null;
  };
  const move = (e) => {
    if (e.pointerType === 'mouse') { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = (e.clientY / innerHeight) * 2 - 1; }
    if (drag) spinTo = Math.max(-1.3, Math.min(1.3, (e.clientX - drag.x) * 0.007));
    else if (e.target === renderer.domElement) host.style.cursor = cast(e) ? 'pointer' : 'grab';
  };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY }; host.style.cursor = 'grabbing'; };
  const up = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const key = VIEWS[active].key;
    if (e.type === 'pointerup' && sets[key]) {
      if (Math.abs(dx) > 50) onPick(key, (sets[key].at + (dx < 0 ? 1 : 2)) % 3);
      else if (Math.hypot(dx, e.clientY - drag.y) < 8) { const p = cast(e); if (p) onPick(...p); }
    }
    drag = null; spinTo = 0; host.style.cursor = '';
  };
  addEventListener('pointermove', move, { passive: true });
  host.addEventListener('pointerdown', down);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  /* ---------- loop ---------- */
  let slow = 0, frames = 0, ratio = renderer.getPixelRatio();
  let cur = null, born = null, last = 0, raf = 0;
  const px = { x: 0, y: 0 };
  const step = (now) => {
    const gap = now - last;
    const dt = Math.min(0.05, gap / 1000 || 0.016); last = now;
    // slower phones: lower the drawing resolution a step at a time until it runs smoothly
    if (gap < 500) { frames++; if (gap > 30) slow++; }
    if (frames >= 50) {
      if (slow > 25 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); renderer.setPixelRatio(ratio); }
      frames = slow = 0;
    }
    const k = still ? 1 : 1 - Math.exp(-dt * 6.5);
    const [to, i] = want();
    active = i;
    if (!cur) { cur = to; if (!still && scrollY < innerHeight * 0.5) { born = now; } }
    cur = cur.map((n, j) => lerp(n, to[j], k));
    px.x = lerp(px.x, still ? 0 : ptr.x, k * 0.6); px.y = lerp(px.y, still ? 0 : ptr.y, k * 0.6);
    // arriving: the camera walks in while the crest turns to face you
    const a = born === null ? 1 : Math.min(1, (now - born) / 2600);
    const intro = Math.pow(1 - a, 3);
    let [x, y, z, dist, yaw, pitch, sx, sy] = cur;
    dist *= 1 + intro * 0.3; yaw += px.x * 0.11 + intro * 0.2; pitch = Math.max(0.0, pitch + px.y * 0.045);
    camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, Math.max(0.35, y + Math.sin(pitch) * dist), z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(x, y, z);
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    sun.target.position.set(x, 1, 0); sun.position.set(x - 5.5, 10, 8.5);

    spin = lerp(spin, spinTo, still ? 1 : k * 1.2);
    const key = VIEWS[i].key;
    const on = (n) => (key === n ? spin : 0);
    const t = still ? 0 : now / 1000;
    medal.rotation.y = 0.24 + Math.sin(t * 0.45) * 0.07 + px.x * 0.22 + on('hero') - intro * 3.4;
    medal.rotation.x = -px.y * 0.06;
    medal.position.y = 1.9 + Math.sin(t * 0.7) * 0.03;
    room.rotation.y = on('inside') * 0.5;
    coach.rotation.y = 0.22 + on('coach') + px.x * 0.08;
    pass.rotation.y = lerp(pass.rotation.y, [0.34, 0, -0.34][card.step] + px.x * 0.12 + on('register'), k);
    pass.rotation.x = -0.05 - px.y * 0.05;
    pass.position.y = 2.05 + Math.sin(t * 0.8) * 0.035;
    place('poses', k); place('people', k);
    leafA.offset.set(Math.sin(t * 0.32) * 0.007, Math.sin(t * 0.23) * 0.006);
    leafB.offset.set(Math.sin(t * 0.32 + 0.4) * 0.007, 0.3);
    renderer.render(scene, camera);
  };
  const loop = (now) => { raf = requestAnimationFrame(loop); step(now); };
  const ro = new ResizeObserver(measure);
  ro.observe(host); ro.observe(document.body);
  measure();
  raf = requestAnimationFrame(loop);

  return {
    select(key, i) { sets[key].at = i; },
    setKit(v) { kit = v; },
    setCard(v) { card = v; drawPass(); },
    setCoach(p) {
      if (coachMap !== blankTex) coachMap.dispose();
      coachMap = p ? load(p.src) : blankTex;
      for (const m of [coach.userData.front, coach.userData.mirror]) m.material.uniforms.map.value = coachMap;
      if (p) { // crop to the slab's shape
        const cover = (p.w / p.h) / (2.8 / 3.5);
        coachMap.matrixAutoUpdate = true;
        const uv = coach.userData.front.geometry.attributes.uv;
        const [ux, uy] = cover > 1 ? [1 / cover, 1] : [1, cover];
        [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([a, b], i) => uv.setXY(i, 0.5 + (a - 0.5) * ux, 0.5 + (b - 0.5) * uy));
        uv.needsUpdate = true;
      } else {
        const uv = coach.userData.front.geometry.attributes.uv;
        [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([a, b], i) => uv.setXY(i, a, b));
        uv.needsUpdate = true;
      }
    },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      env.dispose(); pm.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
