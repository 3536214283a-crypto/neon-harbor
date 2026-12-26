/* =========================================================
   NEON HARBOR · 霓虹港 — 开放世界动作游戏 主程序
   Three.js r149 (UMD) · 手机触控 / 平板横屏 / 电脑键鼠
   ========================================================= */
(function () {
'use strict';
var T = window.THREE;
if (!T) { var lt = document.getElementById('loading-text'); if (lt) lt.textContent = '加载 three.js 失败'; return; }

/* ---------------- 工具 ---------------- */
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
var TAU = Math.PI * 2;
function angDiff(a, b) { return ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; }
function angLerp(a, b, t) { return a + angDiff(a, b) * t; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var srand = mulberry32(20491226);
function sr(a, b) { return a + srand() * (b - a); }

var IS_TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
document.body.classList.toggle('touch', !!IS_TOUCH);

/* ---------------- 世界常量 ---------------- */
var PITCH = 52, ROAD = 16, WORLD_LIM = 196, GROUND_Y = 0.1;
var ROADS = [-182, -130, -78, -26, 26, 78, 130, 182];
var BLOCKS = [-156, -104, -52, 0, 52, 104, 156];
var PLAYER_START = { x: 0, z: 8 };
var NEON = [0x00f0ff, 0xff2d95, 0xffe14a, 0x39ff88, 0x8b5cff, 0xff7a2f];

/* ---------------- 渲染器 / 场景 ---------------- */
var canvas = $('game');
var renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' });
} catch (err) {
  var lt2 = $('loading-text'); if (lt2) lt2.textContent = '此设备不支持 WebGL，无法运行游戏';
  return;
}
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.enabled = true;

var scene = new T.Scene();
scene.background = makeSkyTexture();
scene.fog = new T.FogExp2(0x14103a, 0.0020);

// 环境反射贴图（给金属车漆 / 玻璃 / 潮湿路面用）
var envTex = null;
if (!(/[?&]noenv=1/.test(location.search))) try {
  var pmrem = new T.PMREMGenerator(renderer);
  var envScene = new T.Scene();
  envScene.background = makeSkyTexture();
  var envGlow1 = new T.Mesh(new T.SphereGeometry(30, 16, 12), new T.MeshBasicMaterial({ color: 0xff5aa0 }));
  envGlow1.position.set(-50, 20, -40); envScene.add(envGlow1);
  var envGlow2 = new T.Mesh(new T.SphereGeometry(24, 16, 12), new T.MeshBasicMaterial({ color: 0x35e0ff }));
  envGlow2.position.set(45, 26, 30); envScene.add(envGlow2);
  var envGlow3 = new T.Mesh(new T.SphereGeometry(18, 16, 12), new T.MeshBasicMaterial({ color: 0xffc27a }));
  envGlow3.position.set(10, 55, 10); envScene.add(envGlow3);
  envTex = pmrem.fromScene(envScene, 0.03).texture;
  scene.environment = envTex;
  pmrem.dispose();
} catch (e) { envTex = null; }

var camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 9, 30);

function makeSkyTexture() {
  var c = document.createElement('canvas'); c.width = 64; c.height = 512;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0.0, '#02030b');
  gr.addColorStop(0.28, '#070b26');
  gr.addColorStop(0.5, '#171043');
  gr.addColorStop(0.68, '#3a1959');
  gr.addColorStop(0.8, '#7b2963');
  gr.addColorStop(0.87, '#c94a72');
  gr.addColorStop(0.92, '#41204f');
  gr.addColorStop(1.0, '#090b1c');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  return tex;
}
function makeRadialTex() {
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var g = c.getContext('2d');
  var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0.0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.2)');
  gr.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
var glowTex = makeRadialTex();

/* ---------------- 灯光 ---------------- */
var hemi = new T.HemisphereLight(0x86a8ff, 0x2a1435, 0.55);
scene.add(hemi);
var sun = new T.DirectionalLight(0xffc6de, 1.55);
sun.position.set(42, 70, 30);
sun.castShadow = true;
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 2.4;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
scene.add(sun.target);
var rim = new T.DirectionalLight(0x00dcff, 0.9);
rim.position.set(-80, 40, -60);
scene.add(rim);
var plazaLight = new T.PointLight(0x00e5ff, 1.5, 60, 1.8);
plazaLight.position.set(0, 8, 0);
scene.add(plazaLight);
var headLight = new T.SpotLight(0xfff0d6, 2.4, 60, 0.55, 0.6, 1.3);
headLight.visible = false;
scene.add(headLight);
scene.add(headLight.target);

/* ---------------- 天空 / 星点 / 水面 / 雨 ---------------- */
(function () {
  var N = 500, pos = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) {
    var a = sr(0, TAU), el = sr(0.12, 1.35), r = 620;
    pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
    pos[i * 3 + 1] = Math.sin(el) * r + 20;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  var mat = new T.PointsMaterial({ color: 0xcfe4ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
  var stars = new T.Points(geo, mat);
  stars.frustumCulled = false;
  scene.add(stars);
  var moon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffd8ec, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  moon.scale.set(130, 130, 1);
  moon.position.set(-260, 230, -520);
  scene.add(moon);
  var moonCore = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  moonCore.scale.set(34, 34, 1);
  moonCore.position.copy(moon.position);
  scene.add(moonCore);
})();

var waterMat = new T.ShaderMaterial({
  fog: true,
  uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uTime: { value: 0 } }]),
  vertexShader: [
    'varying vec2 vUv;',
    '#include <fog_pars_vertex>',
    'void main(){',
    '  vUv = uv;',
    '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
    '  gl_Position = projectionMatrix * mvPosition;',
    '  #include <fog_vertex>',
    '}'
  ].join('\n'),
  fragmentShader: [
    'uniform float uTime; varying vec2 vUv;',
    '#include <fog_pars_fragment>',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }',
    'void main(){',
    '  vec2 p = vUv * vec2(180.0, 90.0);',
    '  float w1 = noise(p * 0.25 + vec2(uTime * 0.35, uTime * 0.12));',
    '  float w2 = noise(p * 0.7 - vec2(uTime * 0.22, uTime * 0.3));',
    '  float glow = smoothstep(0.55, 0.95, w1 * 0.65 + w2 * 0.5);',
    '  vec3 deep = vec3(0.008, 0.03, 0.08);',
    '  vec3 cyan = vec3(0.0, 0.42, 0.55);',
    '  vec3 pink = vec3(0.85, 0.12, 0.5);',
    '  vec3 col = mix(deep, cyan, glow * 0.8);',
    '  col += pink * smoothstep(0.82, 1.0, w2) * 0.55;',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '  #include <fog_fragment>',
    '}'
  ].join('\n')
});
var water = new T.Mesh(new T.PlaneGeometry(3200, 3200, 1, 1), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.y = -2.4;
scene.add(water);

/* 雨 */
var rain = null;
(function () {
  var N = 520, pos = new Float32Array(N * 6);
  for (var i = 0; i < N; i++) {
    var x = rand(-28, 28), y = rand(0, 30), z = rand(-28, 28);
    pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
    pos[i * 6 + 3] = x + 0.06; pos[i * 6 + 4] = y - 1.1; pos[i * 6 + 5] = z;
  }
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  var mat = new T.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28, depthWrite: false });
  rain = new T.LineSegments(geo, mat);
  rain.frustumCulled = false;
  scene.add(rain);
})();
function updateRain(dt) {
  if (!rain) return;
  rain.visible = quality !== 'low';
  if (!rain.visible) return;
  var attr = rain.geometry.attributes.position;
  var arr = attr.array;
  rain.position.set(camera.position.x, 0, camera.position.z);
  for (var i = 0; i < arr.length; i += 6) {
    arr[i + 1] -= 24 * dt; arr[i + 4] -= 24 * dt;
    if (arr[i + 1] < 0) {
      var nx = rand(-28, 28), nz = rand(-28, 28);
      var ny = rand(22, 32);
      arr[i] = nx; arr[i + 1] = ny; arr[i + 2] = nz;
      arr[i + 3] = nx + 0.06; arr[i + 4] = ny - 1.1; arr[i + 5] = nz;
    }
  }
  attr.needsUpdate = true;
}

/* ---------------- 城市地面 / 道路 / 街区 ---------------- */
var buildingRects = [];
var buildingMeshes = [];
var shootables = [];

function makeAsphaltTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 512;
  var g = c.getContext('2d');
  g.fillStyle = '#141824'; g.fillRect(0, 0, 512, 512);
  for (var i = 0; i < 5000; i++) {
    var v = 18 + Math.floor(srand() * 30);
    g.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 16) + ',' + (0.3 + srand() * 0.4) + ')';
    g.fillRect(srand() * 512, srand() * 512, 1 + srand() * 2, 1 + srand() * 2);
  }
  for (var k = 0; k < 26; k++) {
    g.strokeStyle = 'rgba(8,10,18,0.55)'; g.lineWidth = 1 + srand() * 1.4;
    g.beginPath();
    var x0 = srand() * 512, y0 = srand() * 512;
    g.moveTo(x0, y0);
    g.lineTo(x0 + (srand() - 0.5) * 90, y0 + (srand() - 0.5) * 90);
    g.stroke();
  }
  for (var b2 = 0; b2 < 14; b2++) {
    g.fillStyle = 'rgba(30,36,58,' + (0.25 + srand() * 0.2) + ')';
    g.beginPath(); g.ellipse(srand() * 512, srand() * 512, 14 + srand() * 30, 8 + srand() * 14, srand() * 3, 0, Math.PI * 2); g.fill();
  }
  var tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(26, 26);
  tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}
function makePavingTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#252c42'; g.fillRect(0, 0, 256, 256);
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      var v = 34 + Math.floor(srand() * 14);
      g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 22) + ')';
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      g.fillStyle = 'rgba(255,255,255,0.04)';
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 3);
    }
  }
  g.strokeStyle = '#111524'; g.lineWidth = 4;
  for (var i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
  }
  var tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}
var roadTex = makeAsphaltTexture();
var roadPlane = new T.Mesh(new T.PlaneGeometry(430, 430), new T.MeshStandardMaterial({ map: roadTex, color: 0xd6ddff, roughness: 0.32, metalness: 0.32, envMapIntensity: 1.0 }));
roadPlane.rotation.x = -Math.PI / 2;
roadPlane.position.y = 0.02;
roadPlane.receiveShadow = true;
scene.add(roadPlane);
shootables.push(roadPlane);

var slabGeo = new T.BoxGeometry(38, 0.12, 38);
var pavingTex = makePavingTexture();
pavingTex.repeat.set(5, 5);
var slabMat = new T.MeshStandardMaterial({ map: pavingTex, roughness: 0.62, metalness: 0.18, envMapIntensity: 0.55 });
var curbMat = new T.MeshStandardMaterial({ color: 0x3a4870, roughness: 0.5, metalness: 0.4, emissive: 0x0e1830, emissiveIntensity: 0.6 });

function makeWindowTexture(seed) {
  var rand = mulberry32(seed);
  var c = document.createElement('canvas'); c.width = 128; c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#070a14'; g.fillRect(0, 0, 128, 256);
  var cols = 8, rows = 16, cw = 128 / cols, ch = 256 / rows;
  var litColors = ['255,214,140', '140,220,255', '255,150,210', '190,255,220', '255,190,120'];
  for (var r = 0; r < rows; r++) {
    for (var col = 0; col < cols; col++) {
      var lit = rand() > 0.5;
      var x = col * cw + 2, y = r * ch + 2, w = cw - 4, h = ch - 4;
      if (lit) {
        var cc = litColors[Math.floor(rand() * litColors.length)];
        g.fillStyle = 'rgba(' + cc + ',0.95)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillRect(x, y, w, 2);
        if (rand() > 0.6) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + w * 0.45, y, w * 0.1, h); }
      } else {
        g.fillStyle = 'rgba(22,32,60,0.95)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(70,110,170,0.25)';
        g.fillRect(x, y, w, h * 0.4);
      }
      g.strokeStyle = 'rgba(120,160,220,0.22)';
      g.lineWidth = 1;
      g.strokeRect(col * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
    }
  }
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
var baseWindowTex = [makeWindowTexture(11), makeWindowTexture(29), makeWindowTexture(53), makeWindowTexture(77)];
var roofMat = new T.MeshStandardMaterial({ color: 0x141b2b, roughness: 0.82, metalness: 0.3, envMapIntensity: 0.5 });
var winTexCache = {};
var unitBox = new T.BoxGeometry(1, 1, 1);

function addBuilding(cx, cz, w, h, d, colorIdx) {
  var base = baseWindowTex[colorIdx % baseWindowTex.length];
  // 每格窗约 1.5m 宽 × 3m 高；整张窗户贴图 8 列 × 16 行，按整数行列缩放，避免半截窗格
  // 侧向面（±x）横向对应进深 d，正面（±z）横向对应面宽 w；屋顶用纯色材质
  var ci = colorIdx % baseWindowTex.length;
  var rows = Math.max(2, Math.round(h / 3));
  var colsX = Math.max(2, Math.round(d / 1.5)), colsZ = Math.max(2, Math.round(w / 1.5));
  function texFor(cols, rr) {
    var key = ci + '|' + cols + '|' + rr;
    var tx = winTexCache[key];
    if (!tx) { tx = base.clone(); tx.needsUpdate = true; tx.repeat.set(cols / 8, rr / 16); winTexCache[key] = tx; }
    return tx;
  }
  function wallMat(tx) { return new T.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.72, roughness: 0.52, metalness: 0.38, envMapIntensity: 0.65 }); }
  var matX = wallMat(texFor(colsX, rows)), matZ = wallMat(texFor(colsZ, rows));
  var mesh = new T.Mesh(unitBox, [matX, matX, roofMat, roofMat, matZ, matZ]);
  mesh.scale.set(w, h, d);
  mesh.position.set(cx, GROUND_Y + h / 2, cz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  buildingMeshes.push(mesh);
  shootables.push(mesh);
  buildingRects.push({ x1: cx - w / 2 - 0.25, x2: cx + w / 2 + 0.25, z1: cz - d / 2 - 0.25, z2: cz + d / 2 + 0.25 });
  // 楼顶霓虹灯带
  if (srand() < 0.62) {
    var col = NEON[Math.floor(srand() * NEON.length)];
    var bar = new T.Mesh(unitBox, new T.MeshBasicMaterial({ color: col }));
    bar.scale.set(w + 0.2, 0.22, 0.22);
    bar.position.set(cx, GROUND_Y + h + 0.12, cz + d / 2);
    scene.add(bar);
  }
  if (h > 28 && srand() < 0.7) {
    var ant = new T.Mesh(new T.CylinderGeometry(0.07, 0.12, 6, 5), new T.MeshBasicMaterial({ color: 0xff2d95 }));
    ant.position.set(cx, GROUND_Y + h + 3, cz);
    scene.add(ant);
  }
  // 霓虹招牌
  if (srand() < 0.45) {
    var sc = NEON[Math.floor(srand() * NEON.length)];
    var sign = new T.Mesh(new T.PlaneGeometry(Math.min(w * 0.7, 8), 1.4), new T.MeshBasicMaterial({ color: sc, side: T.DoubleSide }));
    sign.position.set(cx, GROUND_Y + Math.min(h - 2.2, 4 + srand() * 8), cz + d / 2 + 0.15);
    scene.add(sign);
  }
}

var treeTrunkMat = new T.MeshStandardMaterial({ color: 0x3d2c22, roughness: 0.9 });
var leafMatA = new T.MeshStandardMaterial({ color: 0x1a6b4a, roughness: 0.85, flatShading: true });
var leafMatB = new T.MeshStandardMaterial({ color: 0x14523c, roughness: 0.85, flatShading: true });
var leafGeoBig = new T.IcosahedronGeometry(1.35, 1);
var leafGeoSmall = new T.IcosahedronGeometry(0.95, 1);
var trunkGeo = new T.CylinderGeometry(0.14, 0.24, 2.1, 8);
function makeTree(x, z) {
  var g = new T.Group();
  var trunk = new T.Mesh(trunkGeo, treeTrunkMat);
  trunk.position.y = 1.05 + GROUND_Y; trunk.castShadow = true; g.add(trunk);
  var l1 = new T.Mesh(leafGeoBig, leafMatA); l1.position.y = 3.0 + GROUND_Y; l1.castShadow = true; g.add(l1);
  var l2 = new T.Mesh(leafGeoSmall, leafMatB); l2.position.set(0.75, 2.45 + GROUND_Y, 0.3); l2.castShadow = true; g.add(l2);
  var l3 = new T.Mesh(leafGeoSmall, leafMatA); l3.position.set(-0.65, 2.5 + GROUND_Y, -0.4); l3.rotation.y = 1.3; l3.castShadow = true; g.add(l3);
  g.position.set(x, 0, z);
  g.rotation.y = sr(0, TAU);
  scene.add(g);
}
var lampPoleMat = new T.MeshStandardMaterial({ color: 0x2a3350, roughness: 0.4, metalness: 0.7 });
var lampBulbMat = new T.MeshStandardMaterial({ color: 0xdfffff, emissive: 0x9fe8ff, emissiveIntensity: 2.4, roughness: 0.3 });
var lampGlowMat = new T.SpriteMaterial({ map: glowTex, color: 0x8fe6ff, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false });
var lampPoleGeo = new T.CylinderGeometry(0.065, 0.11, 5.6, 8);
var lampBulbGeo = new T.SphereGeometry(0.24, 10, 8);
var lampArmGeo = new T.BoxGeometry(0.1, 0.1, 1.1);
function makeLamp(x, z) {
  var g = new T.Group();
  var pole = new T.Mesh(lampPoleGeo, lampPoleMat); pole.position.y = 2.8; pole.castShadow = true; g.add(pole);
  var arm = new T.Mesh(lampArmGeo, lampPoleMat); arm.position.set(0, 5.55, 0.5); g.add(arm);
  var bulb = new T.Mesh(lampBulbGeo, lampBulbMat); bulb.position.set(0, 5.45, 1.0); g.add(bulb);
  var sp = new T.Sprite(lampGlowMat); sp.scale.set(3.2, 3.2, 1); sp.position.set(0, 5.45, 1.0); g.add(sp);
  g.position.set(x, GROUND_Y, z);
  scene.add(g);
}

(function buildCity() {
  // 街区地台
  for (var i = 0; i < BLOCKS.length; i++) {
    for (var j = 0; j < BLOCKS.length; j++) {
      var bx = BLOCKS[i], bz = BLOCKS[j];
      var slab = new T.Mesh(slabGeo, slabMat);
      slab.position.set(bx, GROUND_Y - 0.06, bz);
      slab.receiveShadow = true;
      scene.add(slab);
      if (bx === 0 && bz === 0) continue; // 中央广场
      // 公园街区
      var isPark = (i === 1 && j === 1) || (i === 5 && j === 4) || (i === 2 && j === 5);
      if (isPark) {
        for (var t = 0; t < 6; t++) makeTree(bx + sr(-13, 13), bz + sr(-13, 13));
        continue;
      }
      var cells = [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]];
      var order = [0, 1, 2, 3].sort(function () { return srand() - 0.5; });
      var n = 2 + Math.floor(srand() * 3); // 2~4 栋
      for (var k = 0; k < n; k++) {
        var cell = cells[order[k]];
        var w = sr(10, 14.5), d = sr(10, 14.5);
        var h = sr(8, 20) + (srand() < 0.25 ? sr(12, 26) : 0);
        addBuilding(bx + cell[0] + sr(-0.5, 0.5), bz + cell[1] + sr(-0.5, 0.5), w, h, d, Math.floor(srand() * 4));
      }
    }
  }
  // 中央广场：喷泉、树、灯
  var fBase = new T.Mesh(new T.CylinderGeometry(3.1, 3.4, 0.9, 18), new T.MeshLambertMaterial({ color: 0x1d2942 }));
  fBase.position.set(0, GROUND_Y + 0.45, 0);
  fBase.castShadow = true;
  scene.add(fBase);
  shootables.push(fBase);
  var fWater = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 0.5, 18), new T.MeshBasicMaterial({ color: 0x00b8e6 }));
  fWater.position.set(0, GROUND_Y + 0.82, 0);
  scene.add(fWater);
  var fJet = new T.Mesh(new T.ConeGeometry(0.5, 2.6, 10), new T.MeshBasicMaterial({ color: 0x7fefff, transparent: true, opacity: 0.7 }));
  fJet.position.set(0, GROUND_Y + 2.2, 0);
  scene.add(fJet);
  var fRing = new T.Mesh(new T.TorusGeometry(3.7, 0.1, 6, 28), new T.MeshBasicMaterial({ color: 0x00f0ff }));
  fRing.rotation.x = -Math.PI / 2;
  fRing.position.set(0, GROUND_Y + 0.12, 0);
  scene.add(fRing);
  buildingRects.push({ x1: -3.1, x2: 3.1, z1: -3.1, z2: 3.1 });
  makeTree(-14, -14); makeTree(14, -14); makeTree(-14, 14); makeTree(14, 14);
  makeLamp(-16, 0); makeLamp(16, 0); makeLamp(0, -16); makeLamp(0, 16);
  // 道路边路灯
  for (var r = 0; r < ROADS.length; r++) {
    for (var m = 0; m < 3; m++) {
      var zz = BLOCKS[1 + m * 2];
      makeLamp(ROADS[r] + 8.6, zz);
      makeLamp(BLOCKS[1 + m * 2], ROADS[r] + 8.6);
    }
  }
  // 道路虚线
  (function () {
    var dashGeo = new T.PlaneGeometry(0.22, 2.4);
    var dashMat = new T.MeshBasicMaterial({ color: 0x8fa4c4, transparent: true, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    var count = 0, perRoad = 62;
    var inst = new T.InstancedMesh(dashGeo, dashMat, ROADS.length * perRoad * 2);
    var dummy = new T.Object3D();
    for (var r = 0; r < ROADS.length; r++) {
      for (var n = 0; n < perRoad; n++) {
        var p = -192 + n * (384 / perRoad) + 3;
        dummy.position.set(ROADS[r], 0.05, p);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(count++, dummy.matrix);
        dummy.position.set(p, 0.05, ROADS[r]);
        dummy.updateMatrix();
        inst.setMatrixAt(count++, dummy.matrix);
      }
    }
    inst.count = count;
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scene.add(inst);
  })();
})();

/* ---------------- 碰撞 ---------------- */
function resolveCircle(x, z, r) {
  for (var i = 0; i < buildingRects.length; i++) {
    var R = buildingRects[i];
    if (x > R.x1 - r && x < R.x2 + r && z > R.z1 - r && z < R.z2 + r) {
      var dl = x - (R.x1 - r), dr = (R.x2 + r) - x, dtp = z - (R.z1 - r), db = (R.z2 + r) - z;
      var m = Math.min(dl, dr, dtp, db);
      if (m === dl) x = R.x1 - r; else if (m === dr) x = R.x2 + r; else if (m === dtp) z = R.z1 - r; else z = R.z2 + r;
    }
  }
  x = clamp(x, -WORLD_LIM + 0.8, WORLD_LIM - 0.8);
  z = clamp(z, -WORLD_LIM + 0.8, WORLD_LIM - 0.8);
  return { x: x, z: z };
}
function circleBlocked(x, z, r) {
  for (var i = 0; i < buildingRects.length; i++) {
    var R = buildingRects[i];
    var cx = clamp(x, R.x1, R.x2), cz = clamp(z, R.z1, R.z2);
    var dx = x - cx, dz = z - cz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/* ---------------- 人物模型 ---------------- */
var pedTops = [0x2e6fff, 0xff7a2f, 0x39c58a, 0xdcdcdc, 0xb44dff, 0xffd23f, 0xe0507a, 0x4dc7e8, 0x8a6bff];
var thighGeo = new T.CapsuleGeometry(0.098, 0.3, 4, 8); thighGeo.translate(0, -0.2, 0);
var shinGeo = new T.CapsuleGeometry(0.082, 0.3, 4, 8); shinGeo.translate(0, -0.2, 0);
var upperArmGeo = new T.CapsuleGeometry(0.062, 0.2, 4, 8); upperArmGeo.translate(0, -0.14, 0);
var forearmGeo = new T.CapsuleGeometry(0.052, 0.19, 4, 8); forearmGeo.translate(0, -0.13, 0);
var shoeGeo = new T.BoxGeometry(0.13, 0.085, 0.27); shoeGeo.translate(0, 0.0, 0.055);
var handGeo = new T.SphereGeometry(0.055, 8, 6);
var hipGeo = new T.SphereGeometry(0.17, 10, 8);
var torsoGeo = new T.CylinderGeometry(0.205, 0.155, 0.46, 12);
var chestGeo = new T.SphereGeometry(0.2, 12, 8);
var neckGeo = new T.CylinderGeometry(0.055, 0.065, 0.1, 8);
var headGeo = new T.SphereGeometry(0.155, 14, 10);
var hairGeo = new T.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
hairGeo.rotateX(-0.22);
var hairBackGeo = new T.BoxGeometry(0.26, 0.4, 0.1); hairBackGeo.translate(0, -0.18, 0);
var visorGeo = new T.BoxGeometry(0.27, 0.075, 0.05);
var noseGeo = new T.BoxGeometry(0.04, 0.055, 0.05);
var beltGeo = new T.CylinderGeometry(0.178, 0.178, 0.06, 12);

function makeHuman(opt) {
  opt = opt || {};
  var topC = opt.top !== undefined ? opt.top : 0x3a5fd9;
  var pantsC = opt.pants !== undefined ? opt.pants : 0x1a2030;
  var skinC = opt.skin !== undefined ? opt.skin : 0xd8a37c;
  var hairC = opt.hair !== undefined ? opt.hair : 0x1a1a24;
  var bottomC = opt.bottom !== undefined ? opt.bottom : 0x11141f;
  var topMat = new T.MeshStandardMaterial({ color: topC, roughness: 0.72, metalness: 0.08 });
  var pantsMat = new T.MeshStandardMaterial({ color: pantsC, roughness: 0.8, metalness: 0.05 });
  var skinMat = new T.MeshStandardMaterial({ color: skinC, roughness: 0.62, metalness: 0.02 });
  var hairMat = new T.MeshStandardMaterial({ color: hairC, roughness: 0.85, metalness: 0.05 });
  var bottomMat = new T.MeshStandardMaterial({ color: bottomC, roughness: 0.6, metalness: 0.15 });
  var visorMat = new T.MeshStandardMaterial({ color: 0x0a1020, emissive: opt.visor !== undefined ? opt.visor : 0x00e5ff, emissiveIntensity: 1.9, roughness: 0.15, metalness: 0.6 });

  var group = new T.Group();
  var rig = new T.Group();
  group.add(rig);

  // 骨盆
  var pelvis = new T.Mesh(hipGeo, pantsMat);
  pelvis.scale.set(1.05, 0.78, 0.85);
  pelvis.position.y = 0.93;
  pelvis.castShadow = true;
  rig.add(pelvis);

  // 腿
  var legL = new T.Group(); legL.position.set(-0.105, 0.93, 0); rig.add(legL);
  var thighL = new T.Mesh(thighGeo, pantsMat); thighL.castShadow = true; legL.add(thighL);
  var kneeL = new T.Group(); kneeL.position.set(0, -0.4, 0); legL.add(kneeL);
  var shinL = new T.Mesh(shinGeo, pantsMat); shinL.castShadow = true; kneeL.add(shinL);
  var shoeL = new T.Mesh(shoeGeo, bottomMat); shoeL.position.set(0, -0.43, 0.03); shoeL.castShadow = true; kneeL.add(shoeL);

  var legR = new T.Group(); legR.position.set(0.105, 0.93, 0); rig.add(legR);
  var thighR = new T.Mesh(thighGeo, pantsMat); thighR.castShadow = true; legR.add(thighR);
  var kneeR = new T.Group(); kneeR.position.set(0, -0.4, 0); legR.add(kneeR);
  var shinR = new T.Mesh(shinGeo, pantsMat); shinR.castShadow = true; kneeR.add(shinR);
  var shoeR = new T.Mesh(shoeGeo, bottomMat); shoeR.position.set(0, -0.43, 0.03); shoeR.castShadow = true; kneeR.add(shoeR);

  // 躯干
  var torso = new T.Group();
  torso.position.set(0, 0.95, 0);
  rig.add(torso);
  var belt = new T.Mesh(beltGeo, bottomMat); belt.position.y = 0.02; torso.add(belt);
  var waist = new T.Mesh(torsoGeo, topMat); waist.position.y = 0.25; waist.castShadow = true; waist.scale.set(1.15, 1, 0.8); torso.add(waist);
  var chest = new T.Mesh(chestGeo, topMat); chest.position.y = 0.45; chest.scale.set(1.25, 1.0, 0.78); chest.castShadow = true; torso.add(chest);
  // 肩部装饰（护甲风）
  var padGeo = new T.SphereGeometry(0.088, 10, 8);
  var shoulderPadL = new T.Mesh(padGeo, bottomMat); shoulderPadL.position.set(-0.255, 0.52, 0); shoulderPadL.scale.set(1, 0.7, 1); torso.add(shoulderPadL);
  var shoulderPadR = new T.Mesh(padGeo, bottomMat); shoulderPadR.position.set(0.255, 0.52, 0); shoulderPadR.scale.set(1, 0.7, 1); torso.add(shoulderPadR);

  // 头
  var neck = new T.Mesh(neckGeo, skinMat); neck.position.y = 0.62; torso.add(neck);
  var head = new T.Group();
  head.position.set(0, 0.76, 0);
  torso.add(head);
  var skull = new T.Mesh(headGeo, skinMat); skull.scale.set(0.96, 1.05, 1.0); skull.castShadow = true; head.add(skull);
  var hair = new T.Mesh(hairGeo, hairMat); hair.position.y = 0.012; head.add(hair);
  if (opt.longHair) {
    var hb = new T.Mesh(hairBackGeo, hairMat); hb.position.set(0, 0.13, -0.12); hb.rotation.x = -0.12; head.add(hb);
  }
  var visor = new T.Mesh(visorGeo, visorMat); visor.position.set(0, 0.015, 0.135); head.add(visor);
  var nose = new T.Mesh(noseGeo, skinMat); nose.position.set(0, -0.045, 0.155); head.add(nose);

  // 手臂
  var armL = new T.Group(); armL.position.set(-0.27, 0.5, 0); torso.add(armL);
  var upperL = new T.Mesh(upperArmGeo, topMat); upperL.castShadow = true; armL.add(upperL);
  var elbowL = new T.Group(); elbowL.position.set(0, -0.3, 0); armL.add(elbowL);
  var foreL = new T.Mesh(forearmGeo, skinMat); foreL.castShadow = true; elbowL.add(foreL);
  var handL = new T.Mesh(handGeo, skinMat); handL.position.set(0, -0.27, 0); elbowL.add(handL);

  var armR = new T.Group(); armR.position.set(0.27, 0.5, 0); torso.add(armR);
  var upperR = new T.Mesh(upperArmGeo, topMat); upperR.castShadow = true; armR.add(upperR);
  var elbowR = new T.Group(); elbowR.position.set(0, -0.3, 0); armR.add(elbowR);
  var foreR = new T.Mesh(forearmGeo, skinMat); foreR.castShadow = true; elbowR.add(foreR);
  var handR = new T.Mesh(handGeo, skinMat); handR.position.set(0, -0.27, 0); elbowR.add(handR);

  // 枪（握在右手）
  var gun = new T.Group();
  gun.position.set(0, -0.27, 0.05);
  elbowR.add(gun);
  var gunMat = new T.MeshStandardMaterial({ color: 0x14161d, roughness: 0.35, metalness: 0.85 });
  var gunBody = new T.Mesh(new T.BoxGeometry(0.055, 0.09, 0.3), gunMat); gunBody.position.set(0, 0.02, 0.1); gun.add(gunBody);
  var gunBarrel = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.16, 8), gunMat); gunBarrel.rotation.x = Math.PI / 2; gunBarrel.position.set(0, 0.04, 0.3); gun.add(gunBarrel);
  var gunGrip = new T.Mesh(new T.BoxGeometry(0.045, 0.12, 0.06), gunMat); gunGrip.position.set(0, -0.05, 0.02); gunGrip.rotation.x = 0.25; gun.add(gunGrip);
  gun.visible = !!opt.gun;

  group.rotation.order = 'YXZ';
  return { group: group, rig: rig, legL: legL, legR: legR, kneeL: kneeL, kneeR: kneeR, armL: armL, armR: armR, elbowL: elbowL, elbowR: elbowR, torso: torso, head: head, neck: neck, gun: gun, phase: 0, aimLeg: -1 };
}
function animHuman(h, moving, dt, speed) {
  var aiming = h.armR.userData && h.armR.userData.aim;
  if (aiming) {
    if (moving) {
      h.phase += dt * (speed || 8) * 1.2;
      var s = Math.sin(h.phase), c = Math.cos(h.phase);
      h.legL.rotation.x = s * 0.82;
      h.legR.rotation.x = -s * 0.82;
      h.kneeL.rotation.x = Math.max(0, -c) * 1.05;
      h.kneeR.rotation.x = Math.max(0, c) * 1.05;
    } else {
      lagPose(h.legL, 0, dt, 7); lagPose(h.legR, 0, dt, 7);
      lagPose(h.kneeL, 0, dt, 7); lagPose(h.kneeR, 0, dt, 7);
    }
    lagPose(h.armL, -1.2, dt, 9);
    lagPose(h.elbowL, 0.9, dt, 9);
    h.armR.rotation.x = -1.35; h.elbowR.rotation.x = -0.05;
    h.rig.position.y = lerp(h.rig.position.y, 0.015, 1 - Math.exp(-8 * dt));
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0.03, 1 - Math.exp(-8 * dt));
    h.torso.rotation.y = lerp(h.torso.rotation.y, -0.12, 1 - Math.exp(-8 * dt));
  } else if (moving) {
    h.phase += dt * (speed || 7.5) * 1.2;
    var s2 = Math.sin(h.phase), c2 = Math.cos(h.phase);
    h.legL.rotation.x = s2 * 0.78; h.legR.rotation.x = -s2 * 0.78;
    h.kneeL.rotation.x = (0.1 + Math.max(0, -c2) * 1.05); h.kneeR.rotation.x = (0.1 + Math.max(0, c2) * 1.05);
    h.armL.rotation.x = -s2 * 0.72; h.armR.rotation.x = s2 * 0.72;
    h.elbowL.rotation.x = 0.25 + Math.max(0, -s2) * 0.55; h.elbowR.rotation.x = 0.25 + Math.max(0, s2) * 0.55;
    h.rig.position.y = Math.abs(Math.cos(h.phase)) * -0.04 + 0.02;
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0.09, 1 - Math.exp(-8 * dt));
    h.rig.rotation.z = Math.sin(h.phase) * 0.025;
    h.torso.rotation.y = s2 * 0.09;
  } else {
    lagPose(h.legL, 0, dt, 6); lagPose(h.legR, 0, dt, 6);
    lagPose(h.kneeL, 0, dt, 6); lagPose(h.kneeR, 0, dt, 6);
    lagPose(h.armL, 0.05, dt, 6); lagPose(h.armR, 0.05, dt, 6);
    lagPose(h.elbowL, 0.15, dt, 6); lagPose(h.elbowR, 0.15, dt, 6);
    h.rig.position.y = lerp(h.rig.position.y, 0, 1 - Math.exp(-6 * dt));
    h.rig.rotation.x = lerp(h.rig.rotation.x, 0, 1 - Math.exp(-6 * dt));
    h.rig.rotation.z = lerp(h.rig.rotation.z, 0, 1 - Math.exp(-6 * dt));
    h.torso.rotation.y = lerp(h.torso.rotation.y, 0, 1 - Math.exp(-6 * dt));
  }
}
function lagPose(obj, target, dt, k) {
  obj.rotation.x = lerp(obj.rotation.x, target, 1 - Math.exp(-(k || 8) * dt));
}

/* ---------------- 武器 ---------------- */
var WEAPONS = [
  { id: 'pistol', name: '手枪', icon: '🔫', dmg: 22, auto: false, rpm: 260, mag: 12, reserve: Infinity, reload: 1.0, spread: 0.010, pellets: 1, range: 120 },
  { id: 'smg', name: '冲锋枪', icon: '🔫', dmg: 11, auto: true, rpm: 720, mag: 32, reserve: 192, reload: 1.5, spread: 0.030, pellets: 1, range: 110 },
  { id: 'shotgun', name: '霰弹枪', icon: '💥', dmg: 9, auto: false, rpm: 70, mag: 6, reserve: 42, reload: 1.9, spread: 0.085, pellets: 8, range: 45 },
  { id: 'rifle', name: '突击步枪', icon: '🔥', dmg: 17, auto: true, rpm: 600, mag: 30, reserve: 210, reload: 1.8, spread: 0.018, pellets: 1, range: 170 },
  { id: 'sniper', name: '狙击枪', icon: '🎯', dmg: 100, auto: false, rpm: 42, mag: 5, reserve: 25, reload: 2.4, spread: 0.002, pellets: 1, range: 260 },
  { id: 'rpg', name: '火箭筒', icon: '🚀', dmg: 140, auto: false, rpm: 30, mag: 1, reserve: 6, reload: 2.5, spread: 0.008, pellets: 1, range: 220, rocket: true }
];
var AMMO_PACK = [0, 40, 8, 45, 6, 2];
var wstates = WEAPONS.map(function (w) { return { mag: w.mag, reserve: w.reserve }; });

/* ---------------- 玩家 ---------------- */
var player = {
  pos: new T.Vector3(PLAYER_START.x, GROUND_Y, PLAYER_START.z),
  vx: 0, vz: 0, vy: 0, onGround: true, yaw: Math.PI,
  health: 100, armor: 0, money: 500,
  inCar: null, weapon: 0, fireCd: 0, reloading: 0, animT: 0
};
var playerObj = makeHuman({ top: 0x00d9ff, pants: 0x10131f, visor: 0xff2d95, gun: true, hair: 0x1a2038, longHair: true });
playerObj.group.userData.entity = { kind: 'player', ref: player };
scene.add(playerObj.group);

var camYaw = 0, camPitch = 0.28;

/* ---------------- 粒子特效（烟 / 火花） ---------------- */
function sfxCrash() { sfxNoise(0.3, 0.32, 300); sfxTone(85, 0.22, 'sawtooth', 0.2, 38); }
var FX = (function () {
  var pool = [];
  var fgrp = new T.Group(); scene.add(fgrp);
  function get() {
    for (var i = 0; i < pool.length; i++) if (!pool[i].active) return pool[i];
    if (pool.length >= 60) return null;
    var mat = new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
    var sp = new T.Sprite(mat);
    sp.visible = false; fgrp.add(sp);
    var p = { sp: sp, active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, op: 0.5, grav: 0, drag: 1 };
    pool.push(p); return p;
  }
  function emit(x, y, z, vx, vy, vz, life, s0, s1, op, color, additive, grav, drag) {
    var p = get(); if (!p) return;
    p.active = true; p.life = life; p.maxLife = life;
    p.sp.position.set(x, y, z); p.vx = vx; p.vy = vy; p.vz = vz;
    p.s0 = s0; p.s1 = s1; p.op = op; p.grav = grav || 0; p.drag = drag === undefined ? 1 : drag;
    p.sp.material.color.setHex(color); p.sp.material.opacity = op;
    p.sp.material.blending = additive ? T.AdditiveBlending : T.NormalBlending;
    p.sp.visible = true; p.sp.scale.set(s0, s0, 1);
  }
  function update(dt) {
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i]; if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sp.visible = false; continue; }
      var k = 1 - p.life / p.maxLife;
      p.vy -= p.grav * dt;
      var d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d;
      p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
      var s = p.s0 + (p.s1 - p.s0) * k;
      p.sp.scale.set(s, s, 1);
      p.sp.material.opacity = p.op * (1 - k);
    }
  }
  return { emit: emit, update: update };
})();
function spawnSmoke(x, y, z, power) {
  FX.emit(x + rand(-0.25, 0.25), y, z + rand(-0.25, 0.25), rand(-0.7, 0.7), rand(0.5, 1.5), rand(-0.7, 0.7), rand(0.55, 0.95), 0.55, 2.7 + (power || 0), 0.32, 0x8f9bb0, false, -0.35, 1.6);
}
function spawnSparks(x, y, z, n) {
  for (var i = 0; i < n; i++) {
    var a = rand(0, TAU), s = rand(2, 7.5);
    FX.emit(x, y, z, Math.cos(a) * s, rand(1, 5.5), Math.sin(a) * s, rand(0.18, 0.42), 0.16, 0.04, 0.95, 0xffc23d, true, 16, 0.5);
  }
}

/* ---------------- 车辆 ---------------- */
var cars = [];
var carTargetCar = null, carTargetT = 0;
var carNames = ['霓虹 GT', '夜行者', '港口出租', '电光轿跑', '午夜魅影', '蓝焰 RS'];
var carColors = [0x00e5ff, 0xff2d95, 0xffd23f, 0x8b5cff, 0xff7a2f, 0xe8eef8, 0x2c3348, 0x36e08a];
var glassMat = new T.MeshStandardMaterial({ color: 0x0a1526, roughness: 0.06, metalness: 0.45, transparent: true, opacity: 0.84, envMapIntensity: 1.9 });

var tireGeo = new T.CylinderGeometry(0.37, 0.37, 0.27, 22, 1); tireGeo.rotateZ(Math.PI / 2);
var rimGeo = new T.CylinderGeometry(0.235, 0.235, 0.278, 18); rimGeo.rotateZ(Math.PI / 2);
var hubGeo = new T.CylinderGeometry(0.07, 0.07, 0.292, 12); hubGeo.rotateZ(Math.PI / 2);
var spokeGeo = new T.BoxGeometry(0.288, 0.058, 0.43);
var tireMat = new T.MeshStandardMaterial({ color: 0x0b0c11, roughness: 0.92, metalness: 0.0 });
var rimMat = new T.MeshStandardMaterial({ color: 0xcfd6e4, roughness: 0.16, metalness: 0.95, envMapIntensity: 1.3 });
var carTrimMat = new T.MeshStandardMaterial({ color: 0x0b0e15, roughness: 0.5, metalness: 0.45 });
var chromeMat = new T.MeshStandardMaterial({ color: 0xdde4f0, roughness: 0.12, metalness: 1.0, envMapIntensity: 1.4 });
var headLampMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 2.6, roughness: 0.2 });
var plateMat = new T.MeshStandardMaterial({ color: 0xd8deea, roughness: 0.5, metalness: 0.2 });

var CAR_SPECS = {
  coupe: {
    width: 1.82, axF: 1.38, axR: 1.38, frontZ: 2.24, rearZ: -2.2, beltY: 1.0, headY: 0.78, tailY: 0.86, spoiler: true, bPillarZ: 0.55,
    body: [[-2.2, 0.3], [-2.23, 0.62], [-2.17, 0.9], [-1.75, 0.97], [-1.25, 1.0], [1.02, 1.0], [1.68, 0.93], [2.12, 0.84], [2.25, 0.68], [2.22, 0.36], [2.0, 0.24], [-2.0, 0.24]],
    greenhouse: [[-1.3, 1.0], [-0.72, 1.31], [-0.08, 1.35], [0.6, 1.31], [1.2, 1.0]]
  },
  sedan: {
    width: 1.86, axF: 1.42, axR: 1.44, frontZ: 2.3, rearZ: -2.28, beltY: 1.02, headY: 0.82, tailY: 0.9, spoiler: false, bPillarZ: 0.0,
    body: [[-2.28, 0.3], [-2.3, 0.62], [-2.25, 0.95], [-1.9, 1.0], [-1.45, 1.02], [1.02, 1.02], [1.75, 0.96], [2.16, 0.88], [2.3, 0.72], [2.28, 0.36], [2.05, 0.24], [-2.05, 0.24]],
    greenhouse: [[-1.35, 1.02], [-0.88, 1.42], [-0.3, 1.46], [0.22, 1.46], [0.72, 1.42], [1.22, 1.02]]
  },
  van: {
    width: 1.92, axF: 1.46, axR: 1.5, frontZ: 2.32, rearZ: -2.32, beltY: 1.1, headY: 0.88, tailY: 1.05, spoiler: false, bPillarZ: 0.2,
    body: [[-2.32, 0.3], [-2.34, 1.02], [-2.3, 1.1], [1.3, 1.1], [1.95, 1.06], [2.34, 0.96], [2.34, 0.5], [2.24, 0.3], [2.0, 0.22], [-2.0, 0.22]],
    greenhouse: [[-2.3, 1.1], [-2.3, 1.76], [-2.12, 1.86], [0.45, 1.86], [1.3, 1.1]]
  }
};

function extrudeCarProfile(pts, width, bth, bsz) {
  var shape = new T.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  var depth = Math.max(0.02, width - bth * 2);
  var geo = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: bth > 0 && bsz > 0, bevelThickness: bth, bevelSize: bsz, bevelSegments: 2, curveSegments: 4, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function buildCarMesh(colorHex, styleName) {
  var spec = CAR_SPECS[styleName] || CAR_SPECS.sedan;
  var g = new T.Group();
  var chassis = new T.Group(); g.add(chassis);
  var paint = new T.MeshStandardMaterial({ color: colorHex, metalness: 0.72, roughness: 0.27, envMapIntensity: 1.25 });
  var plate = plateMat;

  var body = new T.Mesh(extrudeCarProfile(spec.body, spec.width, 0.085, 0.07), paint);
  body.castShadow = true; body.receiveShadow = true; chassis.add(body);

  var ghW = spec.width - 0.05;
  var gh = new T.Mesh(extrudeCarProfile(spec.greenhouse, ghW, 0.022, 0.022), glassMat);
  gh.castShadow = true; chassis.add(gh);

  var chain = spec.greenhouse.slice(1, spec.greenhouse.length - 1);
  var roofPts = [];
  roofPts.push([chain[0][0] - 0.12, chain[0][1]]);
  roofPts.push([chain[chain.length - 1][0] + 0.1, chain[chain.length - 1][1]]);
  for (var ci = chain.length - 1; ci >= 0; ci--) roofPts.push([chain[ci][0], chain[ci][1] + 0.055]);
  var roof = new T.Mesh(extrudeCarProfile(roofPts, spec.width - 0.1, 0.02, 0.018), paint);
  roof.castShadow = true; chassis.add(roof);

  var px = ghW / 2 - 0.005;
  function addPillar(za, ya, zb, yb, thick) {
    var dz = zb - za, dy = yb - ya, len = Math.hypot(dz, dy);
    for (var s = -1; s <= 1; s += 2) {
      var m = new T.Mesh(new T.BoxGeometry(thick || 0.08, len, thick || 0.08), paint);
      m.position.set(s * px, (ya + yb) / 2, (za + zb) / 2);
      m.rotation.x = Math.atan2(dz, dy);
      chassis.add(m);
    }
  }
  var gpts = spec.greenhouse, gn = gpts.length;
  addPillar(gpts[0][0], gpts[0][1], gpts[1][0], gpts[1][1]);
  addPillar(gpts[gn - 2][0], gpts[gn - 2][1], gpts[gn - 1][0], gpts[gn - 1][1]);
  if (spec.bPillarZ !== undefined) {
    var bz = spec.bPillarZ;
    var roofY = spec.beltY + 0.36;
    for (var bi = 1; bi < gn - 1; bi++) {
      if (gpts[bi][0] <= bz && gpts[bi + 1][0] >= bz) {
        roofY = gpts[bi][1] + (gpts[bi + 1][1] - gpts[bi][1]) * ((bz - gpts[bi][0]) / Math.max(0.001, gpts[bi + 1][0] - gpts[bi][0]));
        break;
      }
    }
    addPillar(bz, spec.beltY, bz, roofY, 0.064);
  }

  var wheels = [];
  function addWheel(side, z, front) {
    var pivot = new T.Group();
    pivot.position.set(side * (spec.width / 2 - 0.04), 0.37, z);
    g.add(pivot);
    var spin = new T.Group(); pivot.add(spin);
    var tire = new T.Mesh(tireGeo, tireMat); tire.castShadow = true; spin.add(tire);
    var rim = new T.Mesh(rimGeo, rimMat); spin.add(rim);
    var hub = new T.Mesh(hubGeo, chromeMat); spin.add(hub);
    for (var k = 0; k < 5; k++) { var sp = new T.Mesh(spokeGeo, rimMat); sp.rotation.x = k * Math.PI * 0.4; spin.add(sp); }
    wheels.push({ pivot: pivot, spin: spin, front: front });
  }
  addWheel(-1, spec.axF, true); addWheel(1, spec.axF, true);
  addWheel(-1, -spec.axR, false); addWheel(1, -spec.axR, false);

  var half = spec.width / 2;
  var under = new T.Mesh(new T.BoxGeometry(spec.width - 0.3, 0.14, spec.frontZ - spec.rearZ - 0.75), carTrimMat);
  under.position.set(0, 0.28, (spec.frontZ + spec.rearZ) / 2); chassis.add(under);
  for (var sd = -1; sd <= 1; sd += 2) {
    var skirt = new T.Mesh(new T.BoxGeometry(0.06, 0.1, spec.axF + spec.axR - 0.7), carTrimMat);
    skirt.position.set(sd * (half + 0.005), 0.3, (spec.axF - spec.axR) / 2 - 0.02); chassis.add(skirt);
  }
  var splitter = new T.Mesh(new T.BoxGeometry(spec.width - 0.22, 0.07, 0.22), carTrimMat);
  splitter.position.set(0, 0.26, spec.frontZ - 0.02); chassis.add(splitter);
  var diffuser = new T.Mesh(new T.BoxGeometry(spec.width - 0.3, 0.1, 0.16), carTrimMat);
  diffuser.position.set(0, 0.27, spec.rearZ + 0.02); chassis.add(diffuser);

  var grille = new T.Mesh(new T.BoxGeometry(spec.width * 0.5, 0.16, 0.06), carTrimMat);
  grille.position.set(0, spec.headY - 0.2, spec.frontZ - 0.01); chassis.add(grille);
  for (var gi = -1; gi <= 1; gi++) {
    var gs = new T.Mesh(new T.BoxGeometry(spec.width * 0.46, 0.018, 0.07), chromeMat);
    gs.position.set(0, spec.headY - 0.2 + gi * 0.045, spec.frontZ - 0.005); chassis.add(gs);
  }

  var headMat = headLampMat.clone();
  var headGlows = [];
  for (var l = -1; l <= 1; l += 2) {
    var hl = new T.Mesh(new T.BoxGeometry(0.34, 0.085, 0.06), headMat);
    hl.position.set(l * half * 0.56, spec.headY, spec.frontZ + 0.015);
    chassis.add(hl);
    var hg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xfff2d2, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }));
    hg.scale.set(1.15, 0.55, 1);
    hg.position.set(l * half * 0.56, spec.headY, spec.frontZ + 0.12);
    chassis.add(hg); headGlows.push(hg);
  }
  var tailMat = new T.MeshStandardMaterial({ color: 0x35000c, emissive: 0xff1f4d, emissiveIntensity: 1.5, roughness: 0.25 });
  var tailGlows = [];
  var tl1 = new T.Mesh(new T.BoxGeometry(spec.width * 0.44, 0.07, 0.055), tailMat);
  tl1.position.set(0, spec.tailY, spec.rearZ - 0.01); chassis.add(tl1);
  for (var t2 = -1; t2 <= 1; t2 += 2) {
    var tg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff2d55, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
    tg.scale.set(1.0, 0.5, 1);
    tg.position.set(t2 * half * 0.55, spec.tailY, spec.rearZ - 0.1);
    chassis.add(tg); tailGlows.push(tg);
  }

  for (var mi = -1; mi <= 1; mi += 2) {
    var mir = new T.Mesh(new T.BoxGeometry(0.15, 0.085, 0.075), paint);
    mir.position.set(mi * (half + 0.085), spec.beltY + 0.07, spec.axF - 0.42);
    chassis.add(mir);
    var stalk = new T.Mesh(new T.BoxGeometry(0.09, 0.035, 0.05), carTrimMat);
    stalk.position.set(mi * (half + 0.02), spec.beltY + 0.05, spec.axF - 0.42);
    chassis.add(stalk);
  }
  for (var di = -1; di <= 1; di += 2) {
    var dh = new T.Mesh(new T.BoxGeometry(0.025, 0.03, 0.18), chromeMat);
    dh.position.set(di * (half + 0.012), spec.beltY - 0.14, -0.25);
    chassis.add(dh);
  }
  for (var ei = -1; ei <= 1; ei += 2) {
    var ex = new T.Mesh(new T.CylinderGeometry(0.045, 0.05, 0.2, 10), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(ei * 0.36, 0.265, spec.rearZ - 0.02);
    chassis.add(ex);
  }
  var plR = new T.Mesh(new T.BoxGeometry(0.44, 0.11, 0.02), plate);
  plR.position.set(0, spec.beltY - 0.34, spec.rearZ - 0.05); chassis.add(plR);
  var plF = new T.Mesh(new T.BoxGeometry(0.44, 0.11, 0.02), plate);
  plF.position.set(0, 0.42, spec.frontZ + 0.03); chassis.add(plF);

  if (spec.spoiler) {
    var wing = new T.Mesh(new T.BoxGeometry(spec.width - 0.34, 0.045, 0.24), paint);
    wing.position.set(0, spec.beltY + 0.22, spec.rearZ + 0.1);
    wing.rotation.x = 0.12; chassis.add(wing);
    for (var wi = -1; wi <= 1; wi += 2) {
      var strut = new T.Mesh(new T.BoxGeometry(0.055, 0.22, 0.1), carTrimMat);
      strut.position.set(wi * 0.6, spec.beltY + 0.11, spec.rearZ + 0.12);
      chassis.add(strut);
    }
  }

  var glow = new T.Mesh(new T.PlaneGeometry(spec.frontZ - spec.rearZ + 0.7, spec.width + 0.55), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.045; // 车底光圈不再显示（此前像一圈碰撞盒）

  chassis.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return { group: g, chassis: chassis, body: body, cabin: gh, bodyMat: paint, glow: glow, wheels: wheels, headMat: headMat, tailMat: tailMat, headGlows: headGlows, tailGlows: tailGlows, spec: spec };
}

function createCar(x, z, yaw, colorHex, name, mode, style) {
  var styles = ['coupe', 'sedan', 'van', 'sedan', 'coupe', 'sedan'];
  var styleName = style || styles[Math.floor(Math.random() * styles.length)];
  var m = buildCarMesh(colorHex, styleName);
  var c = {
    group: m.group, chassis: m.chassis, body: m.body, bodyMat: m.bodyMat, glow: m.glow,
    wheels: m.wheels, headMat: m.headMat, tailMat: m.tailMat, headGlows: m.headGlows, tailGlows: m.tailGlows, spec: m.spec,
    name: name, color: colorHex, styleName: styleName, x: x, z: z, yaw: yaw, speed: 0, vx: 0, vz: 0,
    steer: 0, wheelRot: 0, roll: 0, pitch: 0, slip: 0, braking: false,
    health: 100, mode: mode || 'parked', ai: null, hitCd: 0, flashT: 0, smokeT: 0
  };
  var ent = { kind: 'car', ref: c };
  m.body.userData.entity = ent; m.cabin.userData.entity = ent; m.chassis.userData.entity = ent; m.group.userData.entity = ent;
  m.group.position.set(x, 0, z);
  m.group.rotation.y = yaw;
  scene.add(m.group);
  shootables.push(m.group);
  cars.push(c);
  return c;
}

/* 初始车辆：任务车 + 停放车 + 车流 */
var missionCar = createCar(22, 9, 0, 0xffe14a, '霓虹 GT', 'parked', 'coupe');
for (var pc = 0; pc < 14; pc++) {
  var prx, prz, pyaw;
  if (pc % 2 === 0) {
    prx = ROADS[1 + Math.floor(srand() * 6)] + (srand() < 0.5 ? 5.6 : -5.6);
    prz = sr(-170, 170); pyaw = prx > 0 ? 0 : Math.PI;
    if (Math.abs(prx - 22) < 5 && Math.abs(prz - 9) < 8) prz += 20;
  } else {
    prz = ROADS[1 + Math.floor(srand() * 6)] + (srand() < 0.5 ? 5.6 : -5.6);
    prx = sr(-170, 170); pyaw = Math.PI / 2;
    if (Math.abs(prz - 9) < 5 && Math.abs(prx - 22) < 8) prx += 20;
  }
  createCar(prx, prz, pyaw, carColors[Math.floor(srand() * carColors.length)], carNames[Math.floor(srand() * carNames.length)], 'parked');
}
for (var tc = 0; tc < 12; tc++) {
  var axis = srand() < 0.5 ? 'z' : 'x';
  var road = ROADS[1 + Math.floor(srand() * 6)];
  var dir = srand() < 0.5 ? 1 : -1;
  var cx, cz, cyaw, lane;
  if (axis === 'z') {
    lane = road + (dir > 0 ? -3.6 : 3.6);
    cx = lane; cz = sr(-190, 190); cyaw = dir > 0 ? 0 : Math.PI;
  } else {
    lane = road + (dir > 0 ? 3.6 : -3.6);
    cz = lane; cx = sr(-190, 190); cyaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  var tcar = createCar(cx, cz, cyaw, carColors[Math.floor(srand() * carColors.length)], carNames[Math.floor(srand() * carNames.length)], 'traffic');
  tcar.ai = { axis: axis, dir: dir, speed: sr(7, 11.5), lane: lane };
}

/* ---------------- 拾取物 ---------------- */
var pickups = [];
var pickupGeo = new T.BoxGeometry(0.55, 0.55, 0.55);
var pickupColors = { cash: 0x39ff88, health: 0xff4d6d, armor: 0x4da3ff, ammo: 0xffe14a };
function createPickup(kind, x, z, amount, respawn) {
  var mat = new T.MeshBasicMaterial({ color: pickupColors[kind] || 0xffffff });
  var mesh = new T.Mesh(pickupGeo, mat);
  var g = new T.Group();
  g.add(mesh);
  var ring = new T.Mesh(new T.TorusGeometry(0.7, 0.04, 5, 18), new T.MeshBasicMaterial({ color: pickupColors[kind] || 0xffffff, transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.5; g.add(ring);
  g.position.set(x, 0.9, z);
  scene.add(g);
  var p = { kind: kind, x: x, z: z, amount: amount || 0, group: g, mesh: mesh, active: true, respawnT: respawn === false ? -1 : 0, baseRespawn: respawn === false ? 0 : 32 };
  pickups.push(p);
  return p;
}
(function spawnBasePickups() {
  var kinds = ['cash', 'cash', 'health', 'armor', 'ammo', 'cash', 'ammo', 'health'];
  for (var i = 0; i < 34; i++) {
    var vertical = i % 2 === 0;
    var road = ROADS[1 + Math.floor(srand() * 6)];
    var off = sr(-5, 5), along = sr(-180, 180);
    var px = vertical ? road + off : along;
    var pz = vertical ? along : road + off;
    if (Math.hypot(px, pz) < 26) { px += 30; }
    createPickup(kinds[i % kinds.length], px, pz, 0, true);
  }
})();
function spawnDropPickup(kind, x, z) {
  if (pickups.length > 70) return;
  createPickup(kind, x, z, 0, false);
}
function updatePickups(dt, playing) {
  for (var i = pickups.length - 1; i >= 0; i--) {
    var p = pickups[i];
    if (!p.active) {
      if (p.baseRespawn > 0) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) { p.active = true; p.group.visible = true; }
      } else {
        scene.remove(p.group);
        pickups.splice(i, 1);
      }
      continue;
    }
    p.group.rotation.y += dt * 1.8;
    p.mesh.rotation.x += dt * 0.9;
    p.group.position.y = 0.9 + Math.sin(performance.now() * 0.003 + p.x) * 0.12;
    if (!playing) continue;
    var px = player.inCar ? player.inCar.x : player.pos.x;
    var pz = player.inCar ? player.inCar.z : player.pos.z;
    if (Math.hypot(px - p.x, pz - p.z) < 1.9) {
      collectPickup(p);
    }
  }
}
function collectPickup(p) {
  if (p.kind === 'cash') { var amt = p.amount || randInt(60, 140); player.money += amt; toast('现金 +$' + amt, 1200); sfxPickup(1); }
  else if (p.kind === 'health') { player.health = Math.min(100, player.health + 30); toast('生命 +30', 1200); sfxPickup(2); }
  else if (p.kind === 'armor') { player.armor = Math.min(100, player.armor + 30); toast('护甲 +30', 1200); sfxPickup(3); }
  else if (p.kind === 'ammo') {
    for (var w = 1; w < WEAPONS.length; w++) { if (wstates[w].reserve !== Infinity) wstates[w].reserve = Math.min(WEAPONS[w].reserve * 2 + 40, wstates[w].reserve + AMMO_PACK[w]); }
    toast('弹药补给 +', 1200); sfxPickup(4);
  }
  p.active = false;
  p.group.visible = false;
  if (p.baseRespawn > 0) p.respawnT = p.baseRespawn;
  updateHud();
}

/* ---------------- 行人 ---------------- */
var peds = [];
function spawnPed() {
  var bx = BLOCKS[Math.floor(Math.random() * BLOCKS.length)];
  var bz = BLOCKS[Math.floor(Math.random() * BLOCKS.length)];
  if (bx === 0 && bz === 0) { bx = BLOCKS[3]; bz = BLOCKS[4]; }
  var mode = randInt(0, 3);
  var x = bx + (mode === 0 ? -16.4 : mode === 1 ? 16.4 : rand(-15, 15));
  var z = bz + (mode === 2 ? -16.4 : mode === 3 ? 16.4 : rand(-15, 15));
  var res = resolveCircle(x, z, 0.5);
  var h = makeHuman({ top: pedTops[Math.floor(Math.random() * pedTops.length)], pants: 0x1a2030, skin: [0xd8a37c, 0xb9825a, 0xf0c39b][randInt(0, 2)], visor: NEON[randInt(0, 5)] });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var p = {
    kind: 'ped', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    home: { x: res.x, z: res.z }, yaw: rand(0, TAU), dir: rand(0, TAU), t: rand(1, 3), flee: 0, dead: false, deadT: 0, speed: rand(1.0, 1.7)
  };
  h.group.userData.entity = { kind: 'ped', ref: p };
  h.group.rotation.y = p.yaw;
  peds.push(p);
  shootables.push(h.group);
}
for (var pi = 0; pi < 16; pi++) spawnPed();
function updateRagdollBody(b, grp, dt) {
  if (b.landed) {
    var target = b.fallSide * Math.PI / 2;
    b.fallRot = lerp(b.fallRot, target, 1 - Math.exp(-10 * dt));
    grp.rotation.x = b.fallRot; grp.rotation.z = 0;
    grp.position.y = GROUND_Y + 0.16;
    return;
  }
  b.fallVy -= 19 * dt;
  var nx = grp.position.x + b.fallVx * dt, nz = grp.position.z + b.fallVz * dt;
  var res = resolveCircle(nx, nz, 0.5);
  if (b.pos) { b.pos.x = res.x; b.pos.z = res.z; }
  grp.position.x = res.x; grp.position.z = res.z;
  var ny = grp.position.y + b.fallVy * dt;
  b.fallRot += dt * 6.2 * b.fallSide;
  if (ny <= GROUND_Y + 0.16 && b.fallVy < 0) {
    grp.position.y = GROUND_Y + 0.16;
    b.fallVx *= 0.35; b.fallVz *= 0.35;
    if (Math.hypot(b.fallVx, b.fallVz) < 1.5) b.landed = true;
  } else grp.position.y = ny;
  grp.rotation.x = b.fallRot;
  grp.rotation.z = 0;
  var h = b.human;
  if (h) {
    var tt = performance.now() * 0.02;
    h.armL.rotation.x = -1.1 + Math.sin(tt) * 0.45;
    h.armR.rotation.x = -0.7 + Math.cos(tt) * 0.45;
    h.legL.rotation.x = 0.55 + Math.sin(tt * 0.7) * 0.2;
    h.legR.rotation.x = -0.45;
    h.kneeL.rotation.x = 0.65; h.kneeR.rotation.x = 0.4;
  }
}
function killPed(p, byCar, vx, vz) {
  if (p.dead) return;
  p.dead = true; p.deadT = 0;
  var px0 = player.inCar ? player.inCar.x : player.pos.x;
  var pz0 = player.inCar ? player.inCar.z : player.pos.z;
  var dx = p.pos.x - px0, dz = p.pos.z - pz0;
  var dl = Math.hypot(dx, dz) || 1;
  var hvx = vx !== undefined ? vx * 0.8 : dx / dl * 5.0;
  var hvz = vz !== undefined ? vz * 0.8 : dz / dl * 5.0;
  p.fallVx = hvx; p.fallVz = hvz; p.fallVy = 3.4;
  p.fallRot = 0; p.fallSide = (Math.random() < 0.5 ? -1 : 1); p.landed = false;
  if (p.human) {
    p.human.armR.userData.aim = false;
    p.human.armL.rotation.x = -0.6; p.human.armR.rotation.x = 0.4;
    p.human.elbowL.rotation.x = 0.8; p.human.elbowR.rotation.x = 0.6;
  }
  var idx = shootables.indexOf(p.group); if (idx >= 0) shootables.splice(idx, 1);
  addWanted(byCar ? 1 : 2, true);
  toast(byCar ? '撞倒行人！通缉上升' : '民众目击凶案！通缉上升', 1500);
}

function updatePeds(dt, playing) {
  for (var i = peds.length - 1; i >= 0; i--) {
    var p = peds[i];
    if (p.dead) {
      p.deadT += dt;
      if (p.fallVx !== undefined) updateRagdollBody(p, p.group, dt);
      if (p.deadT > 6) {
        scene.remove(p.group);
        var idx = shootables.indexOf(p.group); if (idx >= 0) shootables.splice(idx, 1);
        peds.splice(i, 1);
      }
      continue;
    }
    var moving = false, spd = p.speed;
    if (playing && p.flee > 0) {
      p.flee -= dt;
      var ax = (player.inCar ? player.inCar.x : player.pos.x) - p.pos.x;
      var az = (player.inCar ? player.inCar.z : player.pos.z) - p.pos.z;
      p.dir = Math.atan2(-ax, -az) + Math.sin(performance.now() * 0.006 + i) * 0.4;
      spd = 4.2;
      moving = true;
    } else if (playing && player.inCar && Math.abs(player.inCar.speed) > 5) {
      var ddx = p.pos.x - player.inCar.x, ddz = p.pos.z - player.inCar.z;
      if (ddx * ddx + ddz * ddz < 16) { p.flee = 3; }
    }
    if (!p.flee) {
      p.t -= dt;
      if (p.t <= 0) { p.t = rand(1.6, 4.5); p.dir = p.yaw + rand(-1.3, 1.3); }
    }
    var nx = p.pos.x + Math.sin(p.dir) * spd * dt;
    var nz = p.pos.z + Math.cos(p.dir) * spd * dt;
    var hx = nx - p.home.x, hz = nz - p.home.z;
    if (hx * hx + hz * hz > 17 * 17) { p.dir = Math.atan2(p.home.x - p.pos.x, p.home.z - p.pos.z); }
    var res = resolveCircle(nx, nz, 0.5);
    moving = moving || Math.abs(res.x - p.pos.x) + Math.abs(res.z - p.pos.z) > 0.001;
    p.pos.x = res.x; p.pos.z = res.z;
    p.yaw = angLerp(p.yaw, p.dir, 1 - Math.exp(-6 * dt));
    p.group.position.set(p.pos.x, GROUND_Y, p.pos.z);
    p.group.rotation.y = p.yaw;
    animHuman(p.human, moving, dt, 7);
    // 被车撞
    if (playing && player.inCar && Math.hypot(player.inCar.vx || 0, player.inCar.vz || 0) > 4.5) {
      if (carCoversPoint(player.inCar, p.pos.x, p.pos.z, 0.3)) killPed(p, true, (player.inCar.vx || 0) * 0.8, (player.inCar.vz || 0) * 0.8);
    }
  }
  if (playing && peds.length < 15) {
    pedSpawnT -= dt;
    if (pedSpawnT <= 0) { pedSpawnT = 3; spawnPed(); }
  }
}
var pedSpawnT = 0;

/* ---------------- 敌人（帮派 / 警察） ---------------- */
var enemies = [];
var copSpawnCd = 0;
function spawnThug(x, z, missionThug) {
  var res = resolveCircle(x, z, 0.6);
  var h = makeHuman({ top: 0xff3b5c, pants: 0x14101a, skin: 0xc99870, visor: 0xff2d95, gun: true, hair: 0x101018 });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var e = {
    kind: 'thug', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    yaw: rand(0, TAU), hp: 55, maxHp: 55, speed: 4.6, fireCd: rand(0.5, 1.5),
    aggro: false, dead: false, deadT: 0, missionThug: !!missionThug, wanderT: 0, wanderYaw: rand(0, TAU),
    home: { x: res.x, z: res.z }, hurt: false
  };
  h.group.userData.entity = { kind: 'enemy', ref: e };
  h.group.rotation.y = e.yaw;
  enemies.push(e);
  shootables.push(h.group);
  return e;
}
function spawnCop() {
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var a = rand(0, TAU), d = rand(32, 50);
  var x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
  var res = resolveCircle(x, z, 0.6);
  var h = makeHuman({ top: 0x2f6bff, pants: 0x0c1424, skin: 0xd8a37c, visor: 0xbfe8ff, gun: true, hair: 0x0c1226 });
  h.group.position.set(res.x, GROUND_Y, res.z);
  scene.add(h.group);
  var e = {
    kind: 'cop', group: h.group, human: h, pos: new T.Vector3(res.x, GROUND_Y, res.z),
    yaw: a, hp: 70, maxHp: 70, speed: 6.4, fireCd: rand(0.6, 1.4),
    aggro: true, dead: false, deadT: 0, missionThug: false, wanderT: 0, wanderYaw: 0,
    home: { x: res.x, z: res.z }, hurt: false
  };
  h.group.userData.entity = { kind: 'enemy', ref: e };
  enemies.push(e);
  shootables.push(h.group);
  return e;
}
for (var ti = 0; ti < 9; ti++) {
  var vertical2 = ti % 2 === 0;
  var rd = ROADS[1 + Math.floor(srand() * 6)];
  var al = sr(-170, 170);
  var tx = vertical2 ? rd + sr(-4, 4) : al;
  var tz = vertical2 ? al : rd + sr(-4, 4);
  if (Math.hypot(tx, tz) < 40) { tx += 50; }
  spawnThug(tx, tz, false);
}
function removeEnemyNow(e) {
  scene.remove(e.group);
  var i = shootables.indexOf(e.group); if (i >= 0) shootables.splice(i, 1);
  i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
}
function aliveCops() {
  var n = 0;
  for (var i = 0; i < enemies.length; i++) if (enemies[i].kind === 'cop' && !enemies[i].dead) n++;
  return n;
}
function damageEnemy(e, dmg) {
  if (e.dead) return;
  e.hp -= dmg; e.aggro = true; e.hurt = true;
  if (e.hp <= 0) killEnemy(e); else { showHitmarker(); }
}
function killEnemy(e) {
  if (e.dead) return;
  e.dead = true; e.deadT = 0;
  var ppx = player.inCar ? player.inCar.x : player.pos.x, ppz = player.inCar ? player.inCar.z : player.pos.z;
  var ddx = e.pos.x - ppx, ddz = e.pos.z - ppz, ddl = Math.hypot(ddx, ddz) || 1;
  e.fallVx = ddx / ddl * 4.2; e.fallVz = ddz / ddl * 4.2; e.fallVy = 3.2;
  e.fallRot = 0; e.fallSide = (Math.random() < 0.5 ? -1 : 1); e.landed = false;
  if (e.human) { e.human.armR.userData.aim = false; e.human.armL.rotation.x = -0.5; e.human.armR.rotation.x = 0.5; e.human.elbowL.rotation.x = 0.7; e.human.elbowR.rotation.x = 0.6; }
  var idx = shootables.indexOf(e.group); if (idx >= 0) shootables.splice(idx, 1);
  if (e.kind === 'cop') addWanted(1, true);
  if (Math.random() < 0.5) spawnDropPickup('cash', e.pos.x, e.pos.z);
  else if (Math.random() < 0.35) spawnDropPickup('ammo', e.pos.x, e.pos.z);
  showHitmarker();
  sfxHit();
  if (curMission && curMission.def.id === 2) updateMissionHud();
}
function enemyShoot(e, dist) {
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var py = player.inCar ? 0.9 : 1.15;
  var from = new T.Vector3(e.pos.x + Math.sin(e.yaw) * 0.7, GROUND_Y + 1.35, e.pos.z + Math.cos(e.yaw) * 0.7);
  var to = new T.Vector3(px + rand(-1.3, 1.3), py, pz + rand(-1.3, 1.3));
  spawnTracer(from, to, e.kind === 'cop' ? 0x7fd8ff : 0xff7a6a);
  sfxShot({});
  var chance = clamp(0.58 - dist * 0.013, 0.1, 0.55);
  if (Math.random() < chance) damagePlayer(e.kind === 'cop' ? 6 : 5, e.pos);
}
function updateEnemies(dt, playing) {
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (e.dead) {
      e.deadT += dt;
      if (e.fallVx !== undefined) updateRagdollBody(e, e.group, dt);
      if (e.deadT > 5) removeEnemyNow(e);
      continue;
    }
    var dx = px - e.pos.x, dz = pz - e.pos.z;
    var d = Math.hypot(dx, dz);
    var aggro = playing && (e.kind === 'cop' || e.hurt || d < 26 || (e.missionThug && d < 70));
    var moving = false, spd = 0;
    if (aggro) {
      e.aggro = true;
      var wantYaw = Math.atan2(dx, dz);
      var stopD = e.kind === 'cop' ? 7 : 9;
      if (d > stopD) {
        spd = e.speed;
        var nx = e.pos.x + Math.sin(wantYaw) * spd * dt;
        var nz = e.pos.z + Math.cos(wantYaw) * spd * dt;
        var res = resolveCircle(nx, nz, 0.5);
        if (Math.abs(res.x - nx) + Math.abs(res.z - nz) > 0.3) {
          // 被挡：侧移绕行
          nx = e.pos.x + Math.sin(wantYaw + 1.2) * spd * dt;
          nz = e.pos.z + Math.cos(wantYaw + 1.2) * spd * dt;
          res = resolveCircle(nx, nz, 0.5);
        }
        e.pos.x = res.x; e.pos.z = res.z;
        moving = true;
      }
      e.yaw = angLerp(e.yaw, wantYaw, 1 - Math.exp(-9 * dt));
      e.human.armR.userData.aim = true;
      e.human.armR.rotation.x = -1.35;
      e.fireCd -= dt;
      if (playing && d < (e.kind === 'cop' ? 30 : 24) && e.fireCd <= 0 && state === 'playing') {
        e.fireCd = rand(1.0, 1.7);
        enemyShoot(e, d);
      }
    } else {
      if (!e.hurt) {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rand(1.5, 4); e.wanderYaw = e.yaw + rand(-1.5, 1.5); }
        var wx = e.pos.x + Math.sin(e.wanderYaw) * 1.1 * dt;
        var wz = e.pos.z + Math.cos(e.wanderYaw) * 1.1 * dt;
        var hx = wx - e.home.x, hz = wz - e.home.z;
        if (hx * hx + hz * hz > 15 * 15) e.wanderYaw = Math.atan2(e.home.x - e.pos.x, e.home.z - e.pos.z);
        var rr = resolveCircle(wx, wz, 0.5);
        e.pos.x = rr.x; e.pos.z = rr.z;
        e.yaw = angLerp(e.yaw, e.wanderYaw, 1 - Math.exp(-5 * dt));
        moving = true; spd = 1.5;
      }
      e.human.armR.userData.aim = false;
    }
    if (!e.dead) { e.group.position.set(e.pos.x, GROUND_Y, e.pos.z); e.group.rotation.y = e.yaw; e.group.rotation.x = 0; e.group.rotation.z = 0; }
    if (e.human.armR.userData.aim) {
      if (moving) {
        e.human.phase += dt * 11;
        var s2 = Math.sin(e.human.phase) * 0.55;
        e.human.legL.rotation.x = s2; e.human.legR.rotation.x = -s2;
        e.human.kneeL.rotation.x = Math.max(0, -s2) * 1.0; e.human.kneeR.rotation.x = Math.max(0, s2) * 1.0;
      } else {
        e.human.legL.rotation.x *= 0.85; e.human.legR.rotation.x *= 0.85;
        e.human.kneeL.rotation.x *= 0.85; e.human.kneeR.rotation.x *= 0.85;
      }
    } else animHuman(e.human, moving, dt, 10);
    // 被玩家车撞
    if (playing && player.inCar && Math.hypot(player.inCar.vx || 0, player.inCar.vz || 0) > 4) {
      var ddx = e.pos.x - player.inCar.x, ddz = e.pos.z - player.inCar.z;
      if (ddx * ddx + ddz * ddz < 3.4) {
        damageEnemy(e, Math.abs(player.inCar.speed) * 3.2);
        if (!player.inCar) return;
        player.inCar.speed *= 0.9;
      }
    }
  }
}

/* ---------------- 极简音频 ---------------- */
var audio = { ctx: null, master: null, muted: false, radioOn: true, step: 0 };
var noiseBuf = null;
function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.5;
  audio.master.connect(audio.ctx.destination);
}
function getNoise(ctx) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function sfxTone(freq, dur, type, vol, slideTo, when) {
  if (!audio.ctx || audio.muted) return;
  var ctx = audio.ctx, t = when || ctx.currentTime;
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(audio.master);
  o.start(t); o.stop(t + dur + 0.03);
}
function sfxNoise(dur, vol, freq) {
  if (!audio.ctx || audio.muted) return;
  var ctx = audio.ctx, t = ctx.currentTime;
  var src = ctx.createBufferSource(); src.buffer = getNoise(ctx);
  var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1400;
  var g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start(t); src.stop(t + dur + 0.04);
}
function sfxShot(w) {
  if (w && w.rocket) { sfxNoise(0.32, 0.28, 800); sfxTone(95, 0.3, 'sawtooth', 0.12, 40); }
  else if (w && w.id === 'shotgun') { sfxNoise(0.16, 0.3, 1800); sfxTone(140, 0.12, 'square', 0.14, 50); }
  else if (w && w.id === 'sniper') { sfxNoise(0.2, 0.34, 2200); sfxTone(180, 0.16, 'sawtooth', 0.16, 45); }
  else { sfxNoise(0.07, 0.2, 1500); sfxTone(190, 0.06, 'square', 0.11, 70); }
}
function sfxHit() { sfxTone(900, 0.05, 'square', 0.07, 500); }
function sfxPickup(n) { sfxTone(520 + n * 90, 0.08, 'sine', 0.1); sfxTone(780 + n * 110, 0.1, 'sine', 0.08, null, audio.ctx ? audio.ctx.currentTime + 0.07 : 0); }
function sfxHurt() { sfxTone(150, 0.18, 'sawtooth', 0.18, 60); }
function sfxClick() { sfxTone(420, 0.04, 'square', 0.05, 300); }
function sfxReload() { sfxTone(300, 0.06, 'square', 0.06); sfxTone(240, 0.06, 'square', 0.06, null, audio.ctx ? audio.ctx.currentTime + 0.12 : 0); }
function sfxExplosion() { sfxNoise(0.75, 0.5, 420); sfxTone(70, 0.6, 'sawtooth', 0.3, 28); }
function sfxEnter() { sfxTone(340, 0.06, 'sine', 0.08); sfxTone(460, 0.08, 'sine', 0.08, null, audio.ctx ? audio.ctx.currentTime + 0.06 : 0); }

setInterval(function () {
  if (!audio.ctx || !audio.radioOn || audio.muted || state !== 'playing') return;
  var t = audio.ctx.currentTime;
  audio.step = (audio.step + 1) % 16;
  var bass = [0, 0, 3, 5, 7, 5, 3, 5, 0, 0, 3, 5, 10, 7, 5, 3];
  if (audio.step % 2 === 0) sfxTone(55 * Math.pow(2, bass[(audio.step / 2) | 0] / 12), 0.16, 'triangle', 0.11, null, t);
  if (audio.step % 4 === 2) sfxTone(220 * Math.pow(2, bass[audio.step] / 12), 0.09, 'square', 0.025, null, t);
  if (audio.step % 8 === 4) sfxTone(880, 0.05, 'sine', 0.02, null, t);
}, 140);

/* ---------------- 输入 ---------------- */
var input = {
  keys: {}, joy: { x: 0, y: 0 }, joyId: null,
  firing: false, fireEdge: false, aimMouse: false, aimTouch: false, sprintTouch: false,
  jumpEdge: false, handbrake: false, aiming: false, moveX: 0, moveY: 0,
  lookId: null, lookX: 0, lookY: 0,
  drive: { fwd: false, back: false, left: false, right: false }
};
var state = 'menu';
var clock = new T.Clock();
var gameMinutes = 22 * 60;
var wanted = 0, wantedTimer = 0, crimeCd = 0, hurtT = 0, shakeT = 0;
var allDone = false, missionIndex = 0, missionGap = 0.8, curMission = null;
var markerOn = false, markerPos = { x: 0, z: 0 }, markerGroup = null, markerMats = [];
var rockets = [], explosions = [];
var tracers = [], hitmarkerT = 0;
var quality = 'high', autoQuality = true, lowFpsCount = 0, qualityApplied = false, resScale = 1;

/* HUD 缓存 */
var ui = {};
['money', 'stars', 'health-fill', 'health-num', 'armor-fill', 'armor-num', 'minimap', 'area', 'clock', 'fps',
 'mission-title', 'mission-obj', 'mission-prog', 'mission-reward', 'weapon-icon', 'weapon-name', 'ammo',
 'ammo-reserve', 'speed-num', 'car-name', 'car-health-fill', 'car-target', 'car-target-name', 'car-target-num', 'car-target-fill', 'crosshair', 'hitmarker', 'prompt', 'toast',
 'weapon-bar', 'btn-mute', 'btn-radio', 'btn-pause', 'btn-fullscreen', 'btn-enter', 'btn-jump', 'btn-view', 'btn-fire', 'btn-aim', 'btn-sprint',
 'btn-reload', 'btn-switch', 'joystick', 'joystick-knob', 'menu', 'pause', 'death', 'rotate-tip', 'loading',
 'loading-text', 'hurt-vignette', 'quality-menu', 'quality-pause'].forEach(function (id) { ui[id] = $(id); });

function isTouch() { return document.body.classList.contains('touch'); }
function flashToast(msg, dur) { toast(msg, dur); }
function toast(msg, ms) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { ui.toast.classList.remove('show'); }, ms || 2200);
}
var hitmarkerTimer = 0;
function showHitmarker() {
  hitmarkerT = 0.14;
  ui.hitmarker.classList.add('show');
  clearTimeout(hitmarkerTimer);
  hitmarkerTimer = setTimeout(function () { ui.hitmarker.classList.remove('show'); }, 150);
}
function fmtTime(min) {
  var m = ((min % 1440) + 1440) % 1440;
  var h = Math.floor(m / 60), mm = Math.floor(m % 60);
  return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
}
function areaName(x, z) {
  if (Math.abs(x) < 26 && Math.abs(z) < 26) return '霓虹广场';
  if (x < -90) return '旧港区';
  if (x > 90) return '霓虹东区';
  if (z < -90) return '北岸';
  if (z > 90) return '南码头';
  return '市中心';
}

/* ---------------- 标记光柱 ---------------- */
(function () {
  markerGroup = new T.Group();
  var cMat = new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
  var beam = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 26, 14, 1, true), cMat);
  beam.position.y = 13;
  var rMat = new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.85 });
  var ring = new T.Mesh(new T.TorusGeometry(2.4, 0.14, 6, 28), rMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
  markerGroup.add(beam, ring);
  markerGroup.userData.ring = ring;
  markerGroup.visible = false;
  scene.add(markerGroup);
  markerMats = [cMat, rMat];
})();
function setMarker(x, z, color) {
  markerPos.x = x; markerPos.z = z; markerOn = true;
  markerGroup.position.set(x, 0, z);
  markerGroup.visible = true;
  markerGroup.userData.ring.position.y = 0.25;
  for (var i = 0; i < markerMats.length; i++) markerMats[i].color.setHex(color || 0xffe14a);
}
function hideMarker() { markerOn = false; markerGroup.visible = false; }

/* ---------------- 任务 ---------------- */
var MISSION_DEFS = [
  {
    id: 1, title: '序章 · 抵达霓虹港', reward: 200,
    setup: function (m) { m.step = 0; m.car = missionCar; setMarker(0, 4.5, 0x00f0ff); },
    obj: function (m) { return m.step === 0 ? '前往霓虹广场喷泉旁的光柱' : m.step === 1 ? '到街边找到那辆黄色跑车并上车' : '驾车前往霓虹东区的黄色光柱'; },
    prog: function (m) {
      if (m.step === 0) { var d = Math.hypot(player.pos.x - 0, player.pos.z - 4.5); return '距离 ' + Math.round(d) + ' m'; }
      if (m.step === 1) return '目标车辆就在广场东侧路边';
      return player.inCar ? '已上车 · 开车前往' : '需要驾驶车辆';
    },
    update: function (m, dt) {
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      if (m.step === 0) {
        if (Math.hypot(px - 0, pz - 4.5) < 4) {
          m.step = 1; setMarker(m.car.x, m.car.z, 0xffe14a); toast('任务更新：去开上那辆黄色跑车');
        }
      } else if (m.step === 1) {
        if (player.inCar) {
          m.step = 2; setMarker(130, 130, 0xffe14a); toast('任务更新：开车去霓虹东区');
        }
      } else if (m.step === 2) {
        if (player.inCar && Math.hypot(player.inCar.x - 130, player.inCar.z - 130) < 10) missionComplete(m);
      }
    }
  },
  {
    id: 2, title: '清理街区', reward: 350,
    setup: function (m) {
      m.thugs = []; m.spawned = false; m.count = 0;
      setMarker(78, 78, 0xff4d6d);
    },
    ensure: function (m) {
      if (m.spawned) return;
      var pts = [[70, 78], [86, 80], [78, 70], [82, 88], [67, 69]];
      for (var i = 0; i < pts.length; i++) m.thugs.push(spawnThug(pts[i][0], pts[i][1], true));
      m.spawned = true;
    },
    obj: function (m) { return '清理旧港高架下的帮派分子（' + m.count + '/5）'; },
    prog: function (m) { return m.spawned ? '剩余 ' + Math.max(0, 5 - m.count) + ' 名' : '前往旧港区 · 靠近后敌人会出现'; },
    update: function (m, dt) {
      if (!m.spawned) {
        if (Math.hypot(player.pos.x - 78, player.pos.z - 78) < 62 || player.inCar) m.def.ensure(m);
        return;
      }
      var c = 0;
      for (var i = 0; i < m.thugs.length; i++) if (m.thugs[i].dead) c++;
      if (c !== m.count) { m.count = c; updateMissionHud(); }
      if (c >= 5) missionComplete(m);
    },
    cleanup: function (m) {
      if (m.thugs) for (var i = 0; i < m.thugs.length; i++) { m.thugs[i].missionThug = false; }
    }
  },
  {
    id: 3, title: '霓虹快递', reward: 500,
    setup: function (m) { m.cp = 0; m.t = 110; m.pts = [[130, -78], [-78, 130], [130, 130]]; setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); },
    obj: function (m) { return '驾车依次穿过 3 个检查点（' + m.cp + '/3）'; },
    prog: function (m) { return '剩余时间 ' + Math.ceil(m.t) + ' 秒' + (player.inCar ? '' : ' · 需在车内'); },
    update: function (m, dt) {
      m.t -= dt;
      if (m.t <= 0) { m.cp = 0; m.t = 110; setMarker(m.pts[0][0], m.pts[0][1], 0xffe14a); toast('超时！重新开始计时'); return; }
      if (!player.inCar) return;
      var p = m.pts[m.cp];
      if (Math.hypot(player.inCar.x - p[0], player.inCar.z - p[1]) < 10) {
        m.cp++;
        sfxPickup(1);
        if (m.cp >= 3) { missionComplete(m); return; }
        setMarker(m.pts[m.cp][0], m.pts[m.cp][1], 0xffe14a);
        toast('检查点 ' + m.cp + '/3', 1200);
      }
    }
  },
  {
    id: 4, title: '军火补给', reward: 450,
    setup: function (m) {
      m.items = []; m.t = 100; m.count = 0;
      var pts = [[26, -78], [78, 26], [-26, 78], [-130, -26]];
      for (var i = 0; i < pts.length; i++) {
        var g = new T.Group();
        var box = new T.Mesh(new T.BoxGeometry(0.9, 0.7, 0.9), new T.MeshBasicMaterial({ color: 0xffa030 }));
        box.position.y = 0.5;
        var rim = new T.Mesh(new T.TorusGeometry(0.95, 0.06, 5, 18), new T.MeshBasicMaterial({ color: 0xffe14a }));
        rim.rotation.x = -Math.PI / 2; rim.position.y = 0.12;
        g.add(box, rim);
        g.position.set(pts[i][0], GROUND_Y, pts[i][1]);
        scene.add(g);
        m.items.push({ x: pts[i][0], z: pts[i][1], group: g, got: false });
      }
      m.markerIdx = 0; setMarker(pts[0][0], pts[0][1], 0xffa030);
    },
    obj: function (m) { return '收集散布街头的军火箱（' + m.count + '/4）'; },
    prog: function (m) { return '剩余时间 ' + Math.ceil(m.t) + ' 秒'; },
    update: function (m, dt) {
      m.t -= dt;
      if (m.t <= 0) { m.t = 60; toast('时间到，补给计时延长 60 秒'); }
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      for (var i = 0; i < m.items.length; i++) {
        var it = m.items[i];
        if (it.got) continue;
        if (Math.hypot(px - it.x, pz - it.z) < 3.0) {
          it.got = true; scene.remove(it.group); m.count++;
          wstates[1].reserve = Math.min(340, wstates[1].reserve + 40);
          wstates[3].reserve = Math.min(360, wstates[3].reserve + 45);
          player.money += 40;
          sfxPickup(4); toast('军火箱 ' + m.count + '/4 · 弹药 + 现金 +$40', 1300);
          // 下一个标记
          var next = null;
          for (var j = 0; j < m.items.length; j++) if (!m.items[j].got) { next = m.items[j]; break; }
          if (next) setMarker(next.x, next.z, 0xffa030); else hideMarker();
          updateMissionHud();
          if (m.count >= 4) { missionComplete(m); return; }
        }
      }
    },
    cleanup: function (m) { if (m.items) for (var i = 0; i < m.items.length; i++) if (!m.items[i].got) scene.remove(m.items[i].group); }
  },
  {
    id: 5, title: '通缉风暴', reward: 800,
    setup: function (m) { m.t = 95; setWantedLevel(3); hideMarker(); },
    obj: function (m) { return '在警察围捕下存活 95 秒'; },
    prog: function (m) { return '剩余 ' + Math.ceil(m.t) + ' 秒 · 通缉 ' + wanted + ' 星'; },
    update: function (m, dt) {
      m.t -= dt;
      if (wanted < 2) setWantedLevel(2);
      if (m.t <= 0) missionComplete(m);
    }
  }
];
function updateMissionHud() {
  if (curMission) {
    var d = curMission.def;
    ui['mission-title'].textContent = d.title;
    ui['mission-obj'].textContent = d.obj(curMission);
    ui['mission-prog'].textContent = d.prog ? d.prog(curMission) : '';
    ui['mission-reward'].textContent = '奖励 $' + d.reward;
  } else if (allDone) {
    ui['mission-title'].textContent = '自由模式';
    ui['mission-obj'].textContent = '主线已通关 · 霓虹港任你驰骋';
    ui['mission-prog'].textContent = '帮派、警察、补给箱与车辆都在等你';
    ui['mission-reward'].textContent = '';
  } else {
    ui['mission-title'].textContent = '新的委托';
    ui['mission-obj'].textContent = '正在接入下一项任务…';
    ui['mission-prog'].textContent = '';
    ui['mission-reward'].textContent = '';
  }
  document.body.classList.add('has-mission');
}
function startMission(i) {
  missionIndex = i;
  var def = MISSION_DEFS[i];
  curMission = { def: def, id: def.id, step: 0, t: 0, count: 0 };
  if (def.setup) def.setup(curMission);
  updateMissionHud();
  toast('新任务：' + def.title, 2000);
}
function cleanupMission(m) {
  if (m && m.def && m.def.cleanup) { try { m.def.cleanup(m); } catch (e) {} }
  hideMarker();
}
function missionComplete(m) {
  var reward = m.def.reward;
  player.money += reward;
  toast('任务完成：' + m.def.title + '  +$' + reward, 2600);
  sfxPickup(1);
  cleanupMission(m);
  curMission = null;
  if (missionIndex + 1 >= MISSION_DEFS.length) {
    missionIndex = MISSION_DEFS.length;
    allDone = true;
    missionGap = 0;
    setTimeout(function () { toast('主线通关！霓虹港进入自由模式', 3200); }, 1500);
  } else {
    missionIndex++;
    missionGap = 3.0;
  }
  updateMissionHud();
  updateHud();
}
function skipMission() {
  if (!curMission) return;
  cleanupMission(curMission);
  curMission = null;
  missionIndex++;
  if (missionIndex >= MISSION_DEFS.length) { missionIndex = MISSION_DEFS.length; allDone = true; missionGap = 0; }
  else missionGap = 1.6;
  toast('已跳过当前任务');
  updateMissionHud();
}
function updateMission(dt) {
  if (curMission) {
    if (curMission.def.update) curMission.def.update(curMission, dt);
  } else if (!allDone) {
    missionGap -= dt;
    if (missionGap <= 0) startMission(missionIndex);
  }
}

/* ---------------- 通缉 ---------------- */
function setWantedLevel(n) {
  wanted = clamp(n, 0, 5);
  crimeCd = 0; wantedTimer = 0;
  if (wanted === 0) despawnCops();
  updateHud();
}
function addWanted(n, silent) {
  if (n <= 0) return;
  var old = wanted;
  wanted = clamp(wanted + n, 0, 5);
  crimeCd = 0; wantedTimer = 0;
  if (wanted > old && !silent) toast('通缉等级上升 ' + '★'.repeat(wanted), 1400);
  if (old === 0 && wanted > 0 && !silent) toast('警察正在赶来！甩开他们可以降低通缉', 2000);
  updateHud();
}
function despawnCops() {
  for (var i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].kind === 'cop' && !enemies[i].dead) removeEnemyNow(enemies[i]);
  }
}
function updateWanted(dt) {
  crimeCd += dt;
  if (wanted > 0) {
    var target = Math.min(8, wanted * 2);
    if (aliveCops() < target) {
      copSpawnCd -= dt;
      if (copSpawnCd <= 0) {
        copSpawnCd = Math.max(0.9, 2.4 - wanted * 0.25);
        spawnCop();
      }
    }
    if (curMission && curMission.def.id === 5) { wantedTimer = 0; }
    else {
      var nearestCop = 999;
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.kind === 'cop' && !e.dead) nearestCop = Math.min(nearestCop, Math.hypot(e.pos.x - px, e.pos.z - pz));
      }
      if (nearestCop > 34 && crimeCd > 8) {
        wantedTimer += dt;
        if (wantedTimer > 16) {
          wanted--; wantedTimer = 0; crimeCd = 0;
          if (wanted === 0) { despawnCops(); toast('已甩开警察'); }
          else toast('通缉降低 · ' + '★'.repeat(wanted), 1600);
          updateHud();
        }
      } else wantedTimer = 0;
    }
  } else {
    copSpawnCd = 0.5;
  }
}

/* ---------------- 玩家伤害 / 死亡 / 重生 ---------------- */
function damagePlayer(dmg, src) {
  if (state !== 'playing') return;
  var d = dmg;
  if (player.armor > 0) {
    var a = Math.min(player.armor, d * 0.6);
    player.armor -= a; d -= a;
  }
  player.health -= d;
  hurtT = 0.35;
  sfxHurt();
  if (player.health <= 0) {
    player.health = 0;
    updateHud();
    die();
  } else updateHud();
}
function die() {
  if (state === 'dead') return;
  state = 'dead';
  if (player.inCar) exitCar();
  input.firing = false; input.aimTouch = false; input.aimMouse = false; input.moveX = input.moveY = 0;
  syncToggleBtns();
  document.body.classList.add('dead');
  $('death').classList.add('show');
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  syncBody();
}
function respawn() {
  if (state !== 'dead') return;
  $('death').classList.remove('show');
  player.health = 100; player.armor = 0;
  player.money = Math.max(0, player.money - 200);
  player.pos.set(PLAYER_START.x, GROUND_Y, PLAYER_START.z);
  player.vx = player.vz = player.vy = 0; player.onGround = true;
  playerObj.group.visible = true;
  setWantedLevel(0);
  state = 'playing';
  document.body.classList.remove('dead');
  syncBody();
  updateHud();
  requestLock();
  toast('在霓虹广场重生 · 医疗费 $200', 2000);
}

/* ---------------- 射击 / 武器 ---------------- */
var raycaster = new T.Raycaster();
var tv1 = new T.Vector3(), tv2 = new T.Vector3(), tv3 = new T.Vector3();
function getPlayerPos() {
  if (player.inCar) return { x: player.inCar.x, z: player.inCar.z };
  return { x: player.pos.x, z: player.pos.z };
}
function currentWeapon() { return WEAPONS[player.weapon]; }
function wstate() { return wstates[player.weapon]; }
function startReload() {
  if (player.inCar || state !== 'playing') return;
  var w = currentWeapon(), st = wstate();
  if (player.reloading > 0 || st.mag >= w.mag || st.reserve <= 0) return;
  player.reloading = w.reload;
  sfxReload();
  updateWeaponHud();
}
function switchWeapon(i) {
  if (i < 0) i = WEAPONS.length - 1;
  if (i >= WEAPONS.length) i = 0;
  if (i === player.weapon) return;
  player.weapon = i;
  player.reloading = 0;
  player.fireCd = Math.min(player.fireCd, 0.12);
  sfxClick();
  updateWeaponHud();
}
function cycleWeapon() { switchWeapon((player.weapon + 1) % WEAPONS.length); }
function spawnTracer(a, b, color) {
  var tr = null;
  for (var i = 0; i < tracers.length; i++) if (!tracers[i].active) { tr = tracers[i]; break; }
  if (!tr) {
    if (tracers.length >= 18) tr = tracers[0];
    else {
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
      var mat = new T.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false });
      var line = new T.Line(geo, mat);
      line.frustumCulled = false;
      scene.add(line);
      tr = { line: line, active: false, t: 0, dur: 0.08 };
      tracers.push(tr);
    }
  }
  var pos = tr.line.geometry.attributes.position;
  pos.setXYZ(0, a.x, a.y, a.z);
  pos.setXYZ(1, b.x, b.y, b.z);
  pos.needsUpdate = true;
  tr.line.material.color.setHex(color || 0xffe08a);
  tr.line.material.opacity = 0.92;
  tr.line.visible = true;
  tr.active = true; tr.t = 0;
}
function updateTracers(dt) {
  for (var i = 0; i < tracers.length; i++) {
    var tr = tracers[i];
    if (!tr.active) continue;
    tr.t += dt;
    tr.line.material.opacity = Math.max(0, 0.92 * (1 - tr.t / tr.dur));
    if (tr.t >= tr.dur) { tr.active = false; tr.line.visible = false; }
  }
}
function tryFire() {
  if (state !== 'playing' || player.inCar) return;
  var w = currentWeapon(), st = wstate();
  if (player.reloading > 0 || player.fireCd > 0) return;
  if (st.mag <= 0) {
    if (st.reserve > 0) startReload(); else { sfxClick(); toast('弹药耗尽', 800); }
    return;
  }
  st.mag--;
  player.fireCd = 60 / w.rpm;
  sfxShot(w);
  camera.getWorldDirection(tv1);
  var origin = tv2.copy(camera.position);
  var fwdX = Math.sin(player.yaw), fwdZ = Math.cos(player.yaw);
  var muzzle = new T.Vector3(player.pos.x + fwdX * 0.75 + Math.cos(player.yaw) * 0.28, player.pos.y + 1.38, player.pos.z + fwdZ * 0.75 - Math.sin(player.yaw) * 0.28);
  if (w.rocket) {
    spawnRocket(muzzle, tv1);
    shakeT = Math.max(shakeT, 0.12);
    // 附近行人逃跑
    for (var p = 0; p < peds.length; p++) if (!peds[p].dead && Math.hypot(peds[p].pos.x - player.pos.x, peds[p].pos.z - player.pos.z) < 30) peds[p].flee = 5;
    updateWeaponHud();
    return;
  }
  for (var s = 0; s < w.pellets; s++) {
    var dir = tv3.copy(tv1);
    dir.x += rand(-1, 1) * w.spread;
    dir.y += rand(-1, 1) * w.spread * 0.7;
    dir.z += rand(-1, 1) * w.spread;
    dir.normalize();
    raycaster.set(origin, dir);
    raycaster.far = w.range;
    raycaster.camera = camera;
    var hits = raycaster.intersectObjects(shootables, true);
    var end = new T.Vector3(origin.x + dir.x * w.range, origin.y + dir.y * w.range, origin.z + dir.z * w.range);
    if (hits.length > 0) {
      var h = hits[0];
      end.copy(h.point);
      resolveBulletHit(h, w.dmg);
    }
    spawnTracer(muzzle, end, w.id === 'sniper' ? 0x9ff4ff : 0xffe08a);
  }
  camPitch = clamp(camPitch + (w.id === 'sniper' ? 0.02 : 0.006), -0.25, 0.85);
  shakeT = Math.max(shakeT, w.id === 'shotgun' ? 0.14 : 0.05);
  for (var p2 = 0; p2 < peds.length; p2++) {
    if (!peds[p2].dead && Math.hypot(peds[p2].pos.x - player.pos.x, peds[p2].pos.z - player.pos.z) < 24) peds[p2].flee = 4;
  }
  updateWeaponHud();
}
function resolveBulletHit(hit, dmg) {
  var o = hit.object;
  while (o && !o.userData.entity) o = o.parent;
  if (!o) return;
  var ent = o.userData.entity;
  if (!ent) return;
  if (ent.kind === 'enemy') {
    damageEnemy(ent.ref, dmg);
  } else if (ent.kind === 'ped') {
    killPed(ent.ref, false);
  } else if (ent.kind === 'car') {
    if (hit.point) spawnSparks(hit.point.x, hit.point.y, hit.point.z, 4);
    damageCar(ent.ref, dmg * 0.6);
  }
}
function updateWeaponTimers(dt) {
  player.fireCd = Math.max(0, player.fireCd - dt);
  if (player.reloading > 0) {
    player.reloading -= dt;
    if (player.reloading <= 0) {
      player.reloading = 0;
      var w = currentWeapon(), st = wstate();
      var need = w.mag - st.mag;
      if (st.reserve === Infinity) st.mag = w.mag;
      else { var take = Math.min(need, st.reserve); st.mag += take; st.reserve -= take; }
      updateWeaponHud();
    }
  }
}
function updateWeaponHud() {
  var w = currentWeapon(), st = wstate();
  ui['weapon-icon'].textContent = w.icon;
  ui['weapon-name'].textContent = w.name;
  ui.ammo.textContent = st.mag;
  ui['ammo-reserve'].textContent = '/ ' + (st.reserve === Infinity ? '∞' : st.reserve);
  if (st.mag <= Math.max(1, Math.ceil(w.mag * 0.2))) ui.ammo.classList.add('low'); else ui.ammo.classList.remove('low');
  if (player.reloading > 0) ui['weapon-name'].textContent = w.name + ' · 换弹中';
  updateWeaponBar();
}
var wslotEls = [];
function buildWeaponBar() {
  ui['weapon-bar'].innerHTML = '';
  wslotEls.length = 0;
  for (var i = 0; i < WEAPONS.length; i++) {
    (function (idx) {
      var b = document.createElement('button');
      b.className = 'wslot';
      b.innerHTML = '<b>' + (idx + 1) + '</b><span>' + WEAPONS[idx].icon + '</span><span class="cnt">' + wstates[idx].mag + '</span>';
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); switchWeapon(idx); }, { passive: false });
      ui['weapon-bar'].appendChild(b);
      wslotEls.push(b);
    })(i);
  }
}
function updateWeaponBar() {
  for (var i = 0; i < wslotEls.length; i++) {
    var b = wslotEls[i];
    b.classList.toggle('active', i === player.weapon);
    var cnt = b.querySelector('.cnt');
    cnt.textContent = wstates[i].mag;
    var low = wstates[i].mag <= Math.max(1, Math.ceil(WEAPONS[i].mag * 0.2));
    cnt.classList.toggle('low', low);
  }
}

/* ---------------- 子弹命中 / 火箭弹 / 爆炸 ---------------- */
function spawnRocket(pos, dir) {
  var mesh = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), new T.MeshBasicMaterial({ color: 0xffb050 }));
  mesh.position.copy(pos);
  scene.add(mesh);
  rockets.push({ mesh: mesh, pos: pos.clone(), dir: dir.clone(), life: 4.5 });
}
function updateRockets(dt) {
  for (var i = rockets.length - 1; i >= 0; i--) {
    var r = rockets[i];
    r.pos.addScaledVector(r.dir, 58 * dt);
    r.mesh.position.copy(r.pos);
    r.life -= dt;
    var hit = r.pos.y < 0.35 || r.life <= 0 || Math.abs(r.pos.x) > WORLD_LIM + 10 || Math.abs(r.pos.z) > WORLD_LIM + 10;
    if (!hit) {
      for (var b = 0; b < buildingRects.length; b++) {
        var R = buildingRects[b];
        if (r.pos.x > R.x1 && r.pos.x < R.x2 && r.pos.z > R.z1 && r.pos.z < R.z2) { hit = true; break; }
      }
    }
    if (!hit) {
      for (var e = 0; e < enemies.length; e++) {
        var en = enemies[e];
        if (!en.dead && (en.pos.x - r.pos.x) * (en.pos.x - r.pos.x) + (en.pos.z - r.pos.z) * (en.pos.z - r.pos.z) < 5.5 && r.pos.y < 3) { hit = true; break; }
      }
    }
    if (!hit) {
      for (var c = 0; c < cars.length; c++) {
        var car = cars[c];
        if (car.mode === 'wreck' || car === player.inCar) continue;
        if (r.pos.y < 2.4 && carCoversPoint(car, r.pos.x, r.pos.z, 0.55)) { hit = true; break; }
      }
    }
    if (hit) {
      explode(r.pos.clone());
      scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      rockets.splice(i, 1);
    }
  }
}
function explode(pos) {
  var mesh = new T.Mesh(new T.SphereGeometry(1, 12, 10), new T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
  mesh.position.copy(pos);
  scene.add(mesh);
  explosions.push({ mesh: mesh, t: 0, dur: 0.38 });
  sfxExplosion();
  shakeT = Math.max(shakeT, 0.45);
  for (var fi = 0; fi < 22; fi++) {
    FX.emit(pos.x, pos.y + 0.2, pos.z, rand(-11, 11), rand(2, 11), rand(-11, 11), rand(0.25, 0.65), rand(0.35, 0.7), 0.05, 1, fi % 3 ? 0xffb060 : 0xffe08a, true, 14, 0.5);
  }
  for (var si = 0; si < 8; si++) {
    FX.emit(pos.x + rand(-1, 1), pos.y + rand(0.2, 1), pos.z + rand(-1, 1), rand(-2, 2), rand(1, 3.5), rand(-2, 2), rand(0.9, 1.6), 0.9, 3.6, 0.5, 0x25262e, false, -0.5, 1.2);
  }
  // 敌人伤害
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (e.dead) continue;
    var d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
    if (d < 9) damageEnemy(e, 60 + 90 * (1 - d / 9));
  }
  // 车辆伤害
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c];
    if (car.mode === 'wreck') continue;
    var dc = Math.hypot(car.x - pos.x, car.z - pos.z);
    if (dc < 8.5) damageCar(car, 55 + 70 * (1 - dc / 8.5));
  }
  // 行人
  for (var p = 0; p < peds.length; p++) {
    var pd = peds[p];
    if (!pd.dead && Math.hypot(pd.pos.x - pos.x, pd.pos.z - pos.z) < 7) { pd.flee = 6; }
  }
  // 玩家
  var px = player.inCar ? player.inCar.x : player.pos.x;
  var pz = player.inCar ? player.inCar.z : player.pos.z;
  var dp = Math.hypot(px - pos.x, pz - pos.z);
  if (dp < 7.5) damagePlayer(38 * (1 - dp / 7.5) + 6);
  addWanted(1, true);
}
function updateExplosions(dt) {
  for (var i = explosions.length - 1; i >= 0; i--) {
    var ex = explosions[i];
    ex.t += dt;
    var k = ex.t / ex.dur;
    var s = 0.8 + k * 7.5;
    ex.mesh.scale.setScalar(s);
    ex.mesh.material.opacity = 0.85 * (1 - k);
    if (ex.t >= ex.dur) {
      scene.remove(ex.mesh);
      ex.mesh.geometry.dispose();
      ex.mesh.material.dispose();
      explosions.splice(i, 1);
    }
  }
}

/* ---------------- 车辆逻辑 ---------------- */
function nearestCar(radius) {
  var px = player.pos.x, pz = player.pos.z;
  var best = null, bd = radius;
  for (var i = 0; i < cars.length; i++) {
    var c = cars[i];
    if (c.mode !== 'parked') continue;
    var d = Math.hypot(c.x - px, c.z - pz);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function enterCar(c) {
  if (!c || c.mode === 'wreck') return;
  player.inCar = c;
  c.mode = 'player'; c.speed = 0; c.vx = 0; c.vz = 0; c.steer = 0; c.roll = 0; c.pitch = 0; c.slip = 0; c.hitCd = 0;
  playerObj.group.visible = false;
  player.vx = player.vz = 0;
  input.joy.x = 0; input.joy.y = 0; input.firing = false;
  input.aimTouch = false; input.sprintTouch = false; syncToggleBtns();
  sfxEnter();
  toast('已上车 · ' + c.name, 1200);
  syncBody();
  updateHud();
}
function exitCar() {
  var c = player.inCar;
  if (!c) return;
  c.mode = 'parked'; c.speed = 0; c.vx = 0; c.vz = 0; c.steer = 0; c.roll = 0; c.pitch = 0; c.braking = false; c.brakeSmoke = false;
  if (headLight) headLight.visible = false;
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = -Math.cos(c.yaw), lz = Math.sin(c.yaw);
  var cands = [
    { x: c.x + lx * 2.8, z: c.z + lz * 2.8 },
    { x: c.x - lx * 2.8, z: c.z - lz * 2.8 },
    { x: c.x + fx * 3.6, z: c.z + fz * 3.6 },
    { x: c.x - fx * 3.6, z: c.z - fz * 3.6 }
  ];
  var chosen = null;
  for (var i = 0; i < cands.length; i++) {
    var cc = cands[i];
    if (!circleBlocked(cc.x, cc.z, 0.6)) { chosen = cc; break; }
  }
  if (!chosen) { var pushed = resolveCircle(c.x + lx * 2.8, c.z + lz * 2.8, 0.6); chosen = { x: pushed.x, z: pushed.z }; }
  player.pos.set(chosen.x, GROUND_Y, chosen.z);
  player.vx = player.vz = 0; player.vy = 0; player.onGround = true;
  player.yaw = c.yaw;
  playerObj.group.visible = true;
  playerObj.group.position.copy(player.pos);
  playerObj.group.rotation.y = player.yaw;
  player.inCar = null;
  input.firing = false;
  sfxClick();
  syncBody();
  updateHud();
}
function toggleEnterCar() {
  if (state !== 'playing') return;
  if (player.inCar) { exitCar(); return; }
  var c = nearestCar(4.6);
  if (c) enterCar(c);
}
function damageCar(c, dmg) {
  if (c.mode === 'wreck' || dmg <= 0) return;
  c.health -= dmg;
  c.flashT = 0.16;
  if (c.health > 0 && c !== player.inCar) { carTargetCar = c; carTargetT = 4.0; }
  if (c.health <= 0) {
    c.health = 0;
    wreckCar(c);
  }
}
function wreckCar(c) {
  if (c.mode === 'wreck') return;
  var wasPlayer = player.inCar === c;
  if (wasPlayer) { exitCar(); damagePlayer(45); }
  c.mode = 'wreck'; c.speed = 0;
  if (c.ai) c.ai = null;
  c.bodyMat.color.setHex(0x141418);
  c.bodyMat.metalness = 0.15; c.bodyMat.roughness = 0.85;
  if ('clearcoat' in c.bodyMat) c.bodyMat.clearcoat = 0;
  c.bodyMat.emissive = new T.Color(0x000000);
  c.glow.material.opacity = 0.04;
  if (c.headMat) { c.headMat.emissiveIntensity = 0; c.headMat.color.setHex(0x262626); }
  if (c.tailMat) { c.tailMat.emissiveIntensity = 0; c.tailMat.color.setHex(0x220008); }
  if (c.headGlows) c.headGlows.forEach(function (s) { s.visible = false; });
  if (c.tailGlows) c.tailGlows.forEach(function (s) { s.visible = false; });
  c.chassis.rotation.z = 0.06; c.chassis.rotation.x = -0.04;
  c.vx = 0; c.vz = 0; c.speed = 0; c.steer = 0; c.slip = 0;
  explode(new T.Vector3(c.x, 1.2, c.z));
  var idx = shootables.indexOf(c.group); if (idx >= 0) shootables.splice(idx, 1);
  if (c === missionCar) {
    // 任务车被打爆：3 秒后原地重生一辆，保证序章任务能继续
    setTimeout(function () {
      if (missionCar !== c) return;
      var nm = createCar(22, 9, 0, 0xffe14a, '霓虹 GT', 'parked', 'coupe');
      missionCar = nm;
      if (curMission && curMission.def.id === 1 && curMission.step < 2) {
        curMission.car = nm;
        if (curMission.step === 1) setMarker(nm.x, nm.z, 0xffe14a);
      }
    }, 3200);
  }
  setTimeout(function () {
    if (c.mode === 'wreck') {
      // 变成普通残骸后，补一辆车流
      if (cars.length < 40) spawnTrafficCarNear(c.x, c.z);
    }
  }, 6000);
}
function spawnTrafficCarNear(x, z) {
  var axis = Math.abs(x) % PITCH < 20 ? 'z' : 'x';
  var road = 26;
  var best = 26, bd = 1e9;
  for (var i = 0; i < ROADS.length; i++) { var d = Math.abs(ROADS[i] - x); if (d < bd) { bd = d; best = ROADS[i]; } }
  road = best;
  var dir = Math.random() < 0.5 ? 1 : -1;
  var cx, cz, cyaw, lane;
  if (axis === 'z') {
    lane = road + (dir > 0 ? -3.6 : 3.6);
    cx = lane; cz = rand(-190, 190); cyaw = dir > 0 ? 0 : Math.PI;
  } else {
    lane = road + (dir > 0 ? 3.6 : -3.6);
    cz = lane; cx = rand(-190, 190); cyaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  var car = createCar(cx, cz, cyaw, carColors[Math.floor(Math.random() * carColors.length)], carNames[Math.floor(Math.random() * carNames.length)], 'traffic');
  car.ai = { axis: axis, dir: dir, speed: rand(7, 11), lane: lane };
}
function updateCars(dt, playing) {
  for (var i = 0; i < cars.length; i++) {
    var c = cars[i];
    if (c.hitCd > 0) c.hitCd -= dt;
    if (c.mode === 'player') continue;
    if (c.mode === 'traffic') {
      var spd = c.ai.speed;
      var ax = c.ai.axis === 'x' ? c.ai.dir : 0;
      var az = c.ai.axis === 'z' ? c.ai.dir : 0;
      var bestRoad = ROADS[0];
      for (var ri = 1; ri < ROADS.length; ri++) {
        if (Math.abs(ROADS[ri] - (c.ai.axis === 'z' ? c.x : c.z)) < Math.abs(bestRoad - (c.ai.axis === 'z' ? c.x : c.z))) bestRoad = ROADS[ri];
      }
      var laneTarget = bestRoad + (c.ai.axis === 'z' ? (c.ai.dir > 0 ? -3.6 : 3.6) : (c.ai.dir > 0 ? 3.6 : -3.6));
      var laneErr = c.ai.axis === 'z' ? (laneTarget - c.x) : (laneTarget - c.z);
      if (c.ai.axis === 'z') c.x += clamp(laneErr, -2, 2) * Math.min(1, 2.5 * dt);
      else c.z += clamp(laneErr, -2, 2) * Math.min(1, 2.5 * dt);
      var px = player.inCar ? player.inCar.x : player.pos.x;
      var pz = player.inCar ? player.inCar.z : player.pos.z;
      var ddx = px - c.x, ddz = pz - c.z;
      var ahead = ddx * ax + ddz * az;
      var side = Math.abs(ddx * az - ddz * ax);
      var tgt = spd;
      if (ahead > 0 && ahead < 11 && side < 2.2) {
        tgt = Math.min(tgt, Math.max(0, (ahead - 5) * 1.6));
      }
      if (playing && !player.inCar && c.speed > 1.2 && c.hitCd <= 0 && carCoversPoint(c, player.pos.x, player.pos.z, 0.3)) {
        damagePlayer(clamp(c.speed * 2.2, 6, 26), { x: c.x, z: c.z });
        c.hitCd = 0.8; c.speed *= 0.4;
      }
      if (playing) {
        for (var j = 0; j < cars.length; j++) {
          if (j === i) continue;
          var o = cars[j]; if (o.mode === 'wreck' || o.mode === 'player') continue;
          var odx = o.x - c.x, odz = o.z - c.z;
          var oa = odx * ax + odz * az;
          var os = Math.abs(odx * az - odz * ax);
          if (oa > 0 && oa < 10 && os < 2.0) tgt = Math.min(tgt, Math.max(0, (oa - 6) * 1.8));
        }
        for (var k = 0; k < peds.length; k++) {
          var pd = peds[k]; if (pd.dead) continue;
          var qdx = pd.pos.x - c.x, qdz = pd.pos.z - c.z;
          var qa = qdx * ax + qdz * az, qs = Math.abs(qdx * az - qdz * ax);
          if (qa > 0 && qa < 8 && qs < 1.8) tgt = Math.min(tgt, Math.max(0, (qa - 4) * 2));
        }
      }
      var prevSpeed = c.speed;
      c.speed += clamp(tgt - c.speed, -14 * dt, 5.5 * dt);
      c.braking = c.speed < prevSpeed - 0.001;
      c.x += ax * c.speed * dt; c.z += az * c.speed * dt;
      if (c.x > 196 || c.x < -196 || c.z > 196 || c.z < -196) {
        var raxis = srand() < 0.5 ? 'x' : 'z';
        var road2 = ROADS[1 + Math.floor(srand() * 6)];
        var dir2 = c.ai.dir;
        if (raxis === 'z') { c.x = road2 + (dir2 > 0 ? -3.6 : 3.6); c.z = dir2 > 0 ? -196 : 196; c.yaw = dir2 > 0 ? 0 : Math.PI; }
        else { c.z = road2 + (dir2 > 0 ? 3.6 : -3.6); c.x = dir2 > 0 ? -196 : 196; c.yaw = dir2 > 0 ? Math.PI / 2 : -Math.PI / 2; }
        c.ai.axis = raxis; c.speed = c.ai.speed;
      }
    }
    if (c.mode === 'parked' && (Math.abs(c.vx || 0) > 0.02 || Math.abs(c.vz || 0) > 0.02)) {
      c.x += c.vx * dt; c.z += c.vz * dt;
      var dec = Math.exp(-2.8 * dt); c.vx *= dec; c.vz *= dec;
      if (Math.hypot(c.vx, c.vz) < 0.05) { c.vx = 0; c.vz = 0; }
      if (Math.abs(c.x) > 195) { c.x = clamp(c.x, -195, 195); c.vx *= -0.3; }
      if (Math.abs(c.z) > 195) { c.z = clamp(c.z, -195, 195); c.vz *= -0.3; }
      for (var bi2 = 0; bi2 < 3; bi2++) {
        var wp = resolveCircle(c.x + Math.sin(c.yaw) * (bi2 - 1) * 1.4, c.z + Math.cos(c.yaw) * (bi2 - 1) * 1.4, 0.7);
        if (wp.x !== c.x || wp.z !== c.z) { }
      }
    }
    updateCarVisual(c, dt, performance.now() * 0.001);
  }
}
function updateCarVisual(c, dt, nowS) {
  if (c.mode !== 'wreck') { c.group.position.set(c.x, 0, c.z); c.group.rotation.y = c.yaw; }
  var roll = c.roll || 0, pitch = c.pitch || 0;
  c.chassis.rotation.z = lerp(c.chassis.rotation.z, roll, 1 - Math.exp(-9 * dt));
  c.chassis.rotation.x = lerp(c.chassis.rotation.x, pitch, 1 - Math.exp(-9 * dt));
  c.chassis.position.y = lerp(c.chassis.position.y || 0, 0.012 + Math.abs(c.roll || 0) * 0.02, 1 - Math.exp(-9 * dt));
  if (c.mode !== 'wreck') {
    var spin = (c.speed || 0) * dt / 0.37;
    c.wheelRot += spin;
    for (var i = 0; i < c.wheels.length; i++) {
      var w = c.wheels[i];
      w.spin.rotation.x = c.wheelRot;
      if (w.front) w.pivot.rotation.y = (c.steer || 0) * 0.55;
    }
  }
  var wrecked = c.mode === 'wreck';
  if (c.tailMat) c.tailMat.emissiveIntensity = c.braking ? 3.4 + Math.sin(nowS * 20) * 0.5 : (c.mode === 'player' ? 1.8 : 1.45);
  if (c.headMat) c.headMat.emissiveIntensity = wrecked ? 0 : 2.6;
  // 受击闪白
  c.flashT = (c.flashT || 0) - dt;
  if (c.bodyMat && c.bodyMat.emissive) {
    if (c.flashT > 0 && !wrecked) { c.bodyMat.emissive.setHex(0xffd27a); c.bodyMat.emissiveIntensity = 1.2 + c.flashT * 9; }
    else if (c.bodyMat.emissiveIntensity) { c.bodyMat.emissive.setHex(0x000000); c.bodyMat.emissiveIntensity = 0; }
  }
  if (c.mode === 'player') {
    spawnCarSmoke(c, nowS, dt);
  }
  if (wrecked) {
    c.smokeT = (c.smokeT || 0) - dt;
    if (c.smokeT <= 0) {
      c.smokeT = 0.14;
      spawnSmoke(c.x + rand(-0.5, 0.5), 1.0, c.z + rand(-0.5, 0.5), 2.2);
    }
  } else if (c.health < 60) {
    // 受损冒烟：血越少烟越浓，低于 30% 带火星
    c.smokeT = (c.smokeT || 0) - dt;
    if (c.smokeT <= 0) {
      var heavy = c.health < 30;
      c.smokeT = heavy ? 0.07 : 0.16;
      var hx = c.x + Math.sin(c.yaw) * 1.55, hz = c.z + Math.cos(c.yaw) * 1.55;
      spawnSmoke(hx, 1.15, hz, heavy ? 2.4 : 1.4);
      if (heavy) {
        FX.emit(hx + rand(-0.2, 0.2), 1.05, hz + rand(-0.2, 0.2), rand(-0.5, 0.5), rand(0.8, 1.8), rand(-0.5, 0.5), rand(0.2, 0.4), 0.3, 0.05, 0.9, 0xff8a2a, true, -2, 1);
        if (Math.random() < 0.35) spawnSparks(hx, 1.0, hz, 2);
      }
    }
  }
  if (c.glow && c.glow.material && c.mode === 'player') {
    c.glow.material.opacity = 0.2 + Math.sin(nowS * 2.2 + c.x * 0.1) * 0.05;
  }
}
function spawnCarSmoke(c, nowS, dt) {
  var speed = Math.hypot(c.vx || 0, c.vz || 0);
  var drift = Math.abs(c.slip || 0);
  if (speed < 3 && !(c.brakeSmoke)) return;
  var rate = drift > 0.35 ? 0.03 : (c.brakeSmoke ? 0.05 : 0.12);
  c.smokeAcc = (c.smokeAcc || 0) + dt;
  if (c.smokeAcc < rate) return;
  c.smokeAcc = 0;
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);
  for (var s = -1; s <= 1; s += 2) {
    var wx = c.x - fx * 1.4 + lx * s * 0.9, wz = c.z - fz * 1.4 + lz * s * 0.9;
    if (drift > 0.35 || c.brakeSmoke) spawnSmoke(wx, 0.35, wz, 1.6);
    else FX.emit(wx, 0.3, wz, rand(-0.5, 0.5), rand(0.2, 0.7), rand(-0.5, 0.5), 0.35, 0.35, 1.2, 0.12, 0x9aa6bd, false, -0.1, 2);
  }
}
function carHitTest(c, x, z) {
  var dx = x - c.x, dz = z - c.z;
  var cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  var lx = cs * dx - sn * dz;
  var lz = sn * dx + cs * dz;
  var halfW = ((c.spec && c.spec.width) || 1.86) / 2 + 0.22;
  var front = ((c.spec && c.spec.frontZ) || 2.3) + 0.1;
  var rear = ((c.spec && c.spec.rearZ) || -2.3) - 0.1;
  return Math.abs(lx) < halfW && lz < front && lz > rear;
}
function carCoversPoint(c, x, z, pad) {
  // 按真实车壳（带朝向的矩形）+ 目标自身半径判定，pad 为目标的半宽
  var dx = x - c.x, dz = z - c.z;
  var cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  var lx = cs * dx - sn * dz;
  var lz = sn * dx + cs * dz;
  var spec = c.spec || {};
  var halfW = (spec.width || 1.86) / 2 + (pad || 0);
  var front = (spec.frontZ || 2.3) + (pad || 0);
  var rear = (spec.rearZ || -2.3) - (pad || 0);
  return Math.abs(lx) < halfW && lz < front && lz > rear;
}
function updateDriving(dt) {
  var c = player.inCar;
  if (!c) return;
  var steer = clamp(-input.moveX, -1, 1);
  var throttle = clamp(input.moveY, -1, 1);
  c.steer = lerp(c.steer || 0, steer, clamp(8 * dt, 0, 1));
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);
  var speedF = c.vx * fx + c.vz * fz;
  var speedL = c.vx * lx + c.vz * lz;
  var MAXF = 36;
  if (throttle > 0.05) {
    if (speedF < MAXF) { c.vx += fx * 19 * throttle * dt; c.vz += fz * 19 * throttle * dt; }
  } else if (throttle < -0.05) {
    if (speedF > 0.5) { c.vx -= fx * 34 * (-throttle) * dt; c.vz -= fz * 34 * (-throttle) * dt; }
    else if (speedF > -13) { c.vx += fx * 12 * throttle * dt; c.vz += fz * 12 * throttle * dt; }
  }
  var braking = (throttle < -0.05 && speedF > 0.5);
  var dragK = throttle > 0.05 ? 0.16 : (braking ? 0.3 : (throttle < -0.05 ? 0.2 : 0.6));
  var drag = Math.exp(-dragK * dt);
  c.vx *= drag; c.vz *= drag;
  // 横向抓地 / 手刹漂移
  var brakeSmokeOn = false;
  if (input.handbrake) {
    c.vx -= lx * speedL * Math.min(1, 1.0 * dt);
    c.vz -= lz * speedL * Math.min(1, 1.0 * dt);
    if (Math.abs(speedF) > 6) {
      c.yaw += c.steer * (speedF < 0 ? -1 : 1) * 2.6 * dt * clamp(Math.abs(speedF) / 10, 0, 1);
      brakeSmokeOn = true;
    }
  } else {
    var grip = 6.5;
    c.vx -= lx * speedL * Math.min(1, grip * dt);
    c.vz -= lz * speedL * Math.min(1, grip * dt);
  }
  // 转向（自行车模型）
  var speedNow = c.vx * fx + c.vz * fz;
  var turnRate = c.steer * clamp(Math.abs(speedNow) / 5, 0, 1) * (2.75 - clamp(Math.abs(speedNow) / MAXF * 1.1, 0, 0.9)) * (speedNow < 0 ? -1 : 1);
  c.yaw += turnRate * dt;
  var sp = Math.hypot(c.vx, c.vz);
  if (sp > MAXF) { c.vx *= MAXF / sp; c.vz *= MAXF / sp; }
  var sp2 = Math.hypot(c.vx, c.vz);
  c.slip = sp2 > 2 ? Math.asin(clamp(speedL / sp2, -1, 1)) : 0;
  c.brakeSmoke = brakeSmokeOn;
  // 车体多点碰撞
  var fx2 = Math.sin(c.yaw), fz2 = Math.cos(c.yaw);
  var lx2 = Math.cos(c.yaw), lz2 = -Math.sin(c.yaw);
  var hit = null;
  var probes = [[0, 2.3], [0, -2.3], [0.92, 0], [-0.92, 0], [0.7, 1.6], [-0.7, 1.6], [0.7, -1.6], [-0.7, -1.6]];
  for (var pi = 0; pi < probes.length && !hit; pi++) {
    var wx = c.x + fx2 * probes[pi][1] + lx2 * probes[pi][0];
    var wz = c.z + fz2 * probes[pi][1] + lz2 * probes[pi][0];
    var res = resolveCircle(wx, wz, 0.5);
    if (res.x !== wx || res.z !== wz) hit = { x: res.x - wx, z: res.z - wz };
  }
  if (hit) {
    var hl = Math.hypot(hit.x, hit.z) || 1;
    var nx = hit.x / hl, nz = hit.z / hl;
    var vn = c.vx * nx + c.vz * nz;
    var impact = Math.max(0, -vn);
    c.x += nx * Math.min(0.8, hl);
    c.z += nz * Math.min(0.8, hl);
    if (vn < 0) {
      c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35;
      c.vx *= 0.86; c.vz *= 0.86;
    }
    if (impact > 6) {
      damageCar(c, impact * 1.3);
      spawnSparks(c.x + fx2 * 2.2, 0.7, c.z + fz2 * 2.2, 8);
      sfxCrash();
      shakeT = Math.max(shakeT, Math.min(0.35, impact * 0.014));
    }
  }
  if (Math.abs(c.x) > 195) { c.x = clamp(c.x, -195, 195); c.vx *= -0.3; }
  if (Math.abs(c.z) > 195) { c.z = clamp(c.z, -195, 195); c.vz *= -0.3; }
  // 车辆互撞
  if (!c.hitCd) c.hitCd = 0;
  if (c.hitCd > 0) c.hitCd -= dt;
  for (var oi = 0; oi < cars.length; oi++) {
    var o = cars[oi];
    if (o === c || (o.hitCd || 0) > 0) continue;
    var odx = o.x - c.x, odz = o.z - c.z;
    if (odx * odx + odz * odz > 36) continue;
    var other = carHitTest(o, c.x + fx2 * 2.2, c.z + fz2 * 2.2) || carHitTest(o, c.x, c.z);
    if (other) {
      var rel = Math.hypot(c.vx - (o.vx || 0), c.vz - (o.vz || 0));
      o.hitCd = 0.45; c.hitCd = 0.3;
      o.vx = (o.vx || 0) + c.vx * 0.6;
      o.vz = (o.vz || 0) + c.vz * 0.6;
      if (o.mode === 'traffic') o.mode = 'parked';
      if (rel > 3) {
        damageCar(o, rel * 0.6);
        damageCar(c, rel * 0.3);
        sfxCrash();
        spawnSparks((c.x + o.x) / 2, 0.8, (c.z + o.z) / 2, 7);
        if (rel > 12) shakeT = Math.max(shakeT, 0.3);
      }
      c.vx *= 0.9; c.vz *= 0.9;
    }
  }
  // 行人
  var curSpeed = Math.hypot(c.vx, c.vz);
  for (var i = 0; i < peds.length; i++) {
    var pd = peds[i]; if (pd.dead) continue;
    if (curSpeed > 5 && carCoversPoint(c, pd.pos.x, pd.pos.z, 0.3)) {
      killPed(pd, true, c.vx * 0.9, c.vz * 0.9);
      c.vx *= 0.94; c.vz *= 0.94;
      spawnSparks(pd.pos.x, 1.0, pd.pos.z, 4);
    }
  }
  // 敌人
  for (var e2 = 0; e2 < enemies.length; e2++) {
    var en = enemies[e2]; if (en.dead) continue;
    if (curSpeed > 5 && carCoversPoint(c, en.pos.x, en.pos.z, 0.3)) {
      damageEnemy(en, curSpeed * 3.0);
      c.vx *= 0.9; c.vz *= 0.9;
    }
  }
  // 侧倾 / 俯仰 / 加速抬头
  var fwdSpeed = c.vx * fx2 + c.vz * fz2;
  var slipK = clamp((c.slip || 0) * Math.abs(c.slip || 0) * Math.sign(c.slip || 1) * 0.25, -0.09, 0.09);
  var targetRoll = clamp(-c.steer * clamp(Math.abs(fwdSpeed) / MAXF, 0, 1) * 0.085, -0.1, 0.1) + slipK;
  var targetPitch = throttle > 0.05 ? -0.03 : (braking || input.handbrake ? 0.05 : 0);
  c.roll = lerp(c.roll || 0, targetRoll, 1 - Math.exp(-6 * dt));
  c.pitch = lerp(c.pitch || 0, targetPitch, 1 - Math.exp(-8 * dt));
  c.braking = braking || input.handbrake;
  c.speed = fwdSpeed;
  c.x += c.vx * dt; c.z += c.vz * dt;
  updateCarVisual(c, dt, performance.now() * 0.001);
  // 车头大灯
  headLight.position.set(c.x + fx2 * 2.0, 0.95, c.z + fz2 * 2.0);
  headLight.target.position.set(c.x + fx2 * 34, 0.1, c.z + fz2 * 34);
  headLight.visible = true;
  // HUD 与 FOV
  var kmh = Math.round(Math.hypot(c.vx, c.vz) * 3.6);
  if (ui['speed-num']) ui['speed-num'].textContent = kmh;
  var targetFov = 62 + clamp(Math.hypot(c.vx, c.vz) / MAXF, 0, 1) * 8;
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

/* ---------------- 玩家步行 / 摄像机 ---------------- */
function updatePlayerOnFoot(dt) {
  var speedBase = input.aiming ? 3.1 : (input.sprint ? 8.2 : 5.2);
  var fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  var rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  var mx = input.moveX, my = input.moveY;
  var wx = fx * my + rx * mx;
  var wz = fz * my + rz * mx;
  var len = Math.hypot(wx, wz);
  if (len > 1) { wx /= len; wz /= len; }
  var moving = len > 0.1;
  var targetVx = wx * speedBase, targetVz = wz * speedBase;
  player.vx = lerp(player.vx, targetVx, 1 - Math.exp(-12 * dt));
  player.vz = lerp(player.vz, targetVz, 1 - Math.exp(-12 * dt));
  if (input.jumpEdge) {
    if (player.onGround) { player.vy = 7.6; player.onGround = false; }
    input.jumpEdge = false;
  }
  player.vy -= 22 * dt;
  player.pos.x += player.vx * dt;
  player.pos.z += player.vz * dt;
  player.pos.y += player.vy * dt;
  if (player.pos.y <= GROUND_Y) { player.pos.y = GROUND_Y; player.vy = 0; player.onGround = true; }
  var res = resolveCircle(player.pos.x, player.pos.z, 0.45);
  player.pos.x = res.x; player.pos.z = res.z;
  if (moving) {
    player.yaw = angLerp(player.yaw, Math.atan2(wx, wz), 1 - Math.exp(-14 * dt));
  } else if (input.aiming || input.firing) {
    player.yaw = angLerp(player.yaw, camYaw + Math.PI, 1 - Math.exp(-16 * dt));
  }
  var run = Math.hypot(player.vx, player.vz);
  playerObj.armR.userData.aim = !!(input.aiming || input.firing);
  animHuman(playerObj, run > 0.25, dt, input.sprint ? 11.5 : 8.6);
  playerObj.group.position.copy(player.pos);
  playerObj.group.rotation.y = player.yaw;
}
function updateCamera(dt, menuMode) {
  if (menuMode) return;
  var target = tv1;
  var fp = viewMode === 2, far = viewMode === 1;
  var direct = false, lx = 0, ly = 0, lz = 0;
  if (player.inCar) {
    var c = player.inCar;
    target.set(c.x, 1.55, c.z);
    if (input.lookId === null) {
      camYaw = angLerp(camYaw, c.yaw + Math.PI, 1 - Math.exp(-(fp ? 5 : 2.4) * dt));
      camPitch = lerp(camPitch, fp ? 0.05 : (far ? 0.32 : 0.24), 1 - Math.exp(-3 * dt));
    }
    if (fp) {
      var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      var hx = c.x + fx * 0.3, hy = 1.38, hz = c.z + fz * 0.3;
      var kk = 1 - Math.exp(-22 * dt);
      camera.position.x = lerp(camera.position.x, hx, kk);
      camera.position.y = lerp(camera.position.y, hy, kk);
      camera.position.z = lerp(camera.position.z, hz, kk);
      var cp1 = Math.cos(camPitch);
      lx = hx - Math.sin(camYaw) * cp1 * 10;
      ly = hy - Math.sin(camPitch) * 10;
      lz = hz - Math.cos(camYaw) * cp1 * 10;
      direct = true;
    }
  } else {
    target.set(player.pos.x, player.pos.y + 1.45, player.pos.z);
    if (fp) {
      var eyeY = player.pos.y + 1.62;
      var kk2 = 1 - Math.exp(-26 * dt);
      camera.position.x = lerp(camera.position.x, target.x, kk2);
      camera.position.y = lerp(camera.position.y, eyeY, kk2);
      camera.position.z = lerp(camera.position.z, target.z, kk2);
      var cp2 = Math.cos(camPitch);
      lx = camera.position.x - Math.sin(camYaw) * cp2 * 10;
      ly = eyeY - Math.sin(camPitch) * 10;
      lz = camera.position.z - Math.cos(camYaw) * cp2 * 10;
      direct = true;
    }
  }
  playerObj.group.visible = !fp && !player.inCar;
  if (!direct) {
    var dist = player.inCar ? (far ? 13.8 : 9.4) : (far ? 11.8 : (input.aiming ? 3.7 : 6.6));
    var cp = Math.cos(camPitch);
    var px = target.x + Math.sin(camYaw) * cp * dist;
    var pz = target.z + Math.cos(camYaw) * cp * dist;
    var py = target.y + Math.sin(camPitch) * dist + 0.5;
    if (py < 0.6) py = 0.6;
    /* 第三人称越肩：把镜头本身横移到角色右肩外侧，再沿准星方向往前看，
       这样准星落在角色前方的空处，角色在画面左侧，不会挡住瞄准点 */
    var sh = 0, oy = 0.25;
    if (!player.inCar) {
      sh = input.aiming ? 1.15 : 1.5;
      oy = input.aiming ? 0.55 : 0.6;
    }
    var rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    var px = target.x + Math.sin(camYaw) * cp * dist + rx * sh;
    var pz = target.z + Math.cos(camYaw) * cp * dist + rz * sh;
    var py = target.y + oy + Math.sin(camPitch) * dist * 0.6;
    if (py < 0.75) py = 0.75;
    var k = 1 - Math.exp(-14 * dt);
    camera.position.x = lerp(camera.position.x, px, k);
    camera.position.y = lerp(camera.position.y, py, k);
    camera.position.z = lerp(camera.position.z, pz, k);
    var fwx = -Math.sin(camYaw) * cp, fwy = -Math.sin(camPitch), fwz = -Math.cos(camYaw) * cp;
    camera.lookAt(px + fwx * 30, py + fwy * 30, pz + fwz * 30);
  } else {
    camera.lookAt(lx, ly, lz);
  }
  sun.position.set(target.x + 42, 70, target.z + 30);
  sun.target.position.set(target.x, 0, target.z);
  if (shakeT > 0) {
    shakeT -= dt;
    camera.position.x += rand(-1, 1) * shakeT * 0.6;
    camera.position.y += rand(-1, 1) * shakeT * 0.6;
  }
  var wantFov = (fp && !input.aiming) ? 72 : (input.aiming ? 48 : 62);
  if (Math.abs(camera.fov - wantFov) > 0.05) {
    camera.fov = lerp(camera.fov, wantFov, 1 - Math.exp(-10 * dt));
    camera.updateProjectionMatrix();
  }
}
function updateHud() {
  if (!ui.money) return;
  ui.money.textContent = '$' + Math.floor(player.money);
  var hp = clamp(player.health, 0, 100), ar = clamp(player.armor, 0, 100);
  ui['health-fill'].style.width = hp + '%';
  ui['armor-fill'].style.width = ar + '%';
  ui['health-num'].textContent = Math.ceil(hp);
  ui['armor-num'].textContent = Math.ceil(ar);
  var pos = getPlayerPos();
  ui.area.textContent = areaName(pos.x, pos.z);
  ui.clock.textContent = fmtTime(gameMinutes);
  updateWeaponHud();
  if (player.inCar) {
    var c = player.inCar;
    ui['speed-num'].textContent = Math.round(Math.abs(c.speed) * 3.6);
    ui['car-name'].textContent = c.name;
    ui['car-health-fill'].style.width = clamp(c.health, 0, 100) + '%';
  }
  // 被攻击车辆的血条
  var tc = carTargetCar;
  if (tc && carTargetT > 0 && state === 'playing' && tc.mode !== 'wreck' && tc.health > 0) {
    var cr = clamp(tc.health / 100, 0, 1);
    ui['car-target'].classList.add('show');
    ui['car-target'].classList.toggle('crit', cr <= 0.3);
    ui['car-target'].classList.toggle('warn', cr > 0.3 && cr <= 0.6);
    ui['car-target-name'].textContent = tc.name || '车辆';
    ui['car-target-num'].textContent = Math.ceil(cr * 100) + '%';
    ui['car-target-fill'].style.width = (cr * 100) + '%';
  } else {
    ui['car-target'].classList.remove('show', 'warn', 'crit');
  }
  // 任务框
  if (curMission) updateMissionHud();
  // 通缉星
  if (ui.stars.children.length !== 5) {
    ui.stars.innerHTML = '';
    for (var i = 0; i < 5; i++) { var b = document.createElement('b'); b.textContent = '★'; ui.stars.appendChild(b); }
  }
  for (var s = 0; s < 5; s++) ui.stars.children[s].classList.toggle('lit', s < wanted);
  // 交互提示
  var prompt = '';
  if (state === 'playing') {
    if (player.inCar) prompt = (isTouch() ? '按「下车」' : '按 F / E') + ' 下车';
    else {
      var c2 = nearestCar(4.6);
      if (c2) prompt = (isTouch() ? '按「上车」' : '按 F / E') + ' 上车 · ' + c2.name;
    }
  }
  if (prompt) { ui.prompt.textContent = prompt; ui.prompt.classList.add('show'); }
  else ui.prompt.classList.remove('show');
  // 触控按钮文字
  if (ui['btn-enter']) {
    ui['btn-enter'].textContent = player.inCar ? '下车' : '上车';
    ui['btn-jump'].textContent = player.inCar ? '手刹' : '跳跃';
  }
}
function syncBody() {
  var inGame = state === 'playing' || state === 'paused' || state === 'dead';
  document.body.classList.toggle('in-game', inGame);
  document.body.classList.toggle('in-car', !!player.inCar && inGame);
  document.body.classList.toggle('can-shoot', !player.inCar && inGame && state !== 'dead');
  document.body.classList.toggle('dead', state === 'dead');
  document.body.classList.toggle('aiming', !!input.aiming && !player.inCar && state === 'playing');
}

/* ---------------- 小地图 ---------------- */
var mmCanvas = $('minimap'), mctx = mmCanvas.getContext('2d');
function drawMinimap() {
  if (!mctx) return;
  var W = 220, cx = W / 2, cy = W / 2;
  var mmDpr = Math.min(window.devicePixelRatio || 1, 2);
  var mmSize = Math.round(W * mmDpr);
  if (mmCanvas.width !== mmSize) { mmCanvas.width = mmSize; mmCanvas.height = mmSize; }
  mctx.setTransform(mmDpr, 0, 0, mmDpr, 0, 0);
  var pos = getPlayerPos();
  var yaw = player.inCar ? player.inCar.yaw : player.yaw;
  var k = W / 150;
  mctx.clearRect(0, 0, W, W);
  mctx.save();
  mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 5, 0, TAU); mctx.clip();
  mctx.fillStyle = '#0a1220'; mctx.fillRect(0, 0, W, W);
  function tx(x) { return cx + (x - pos.x) * k; }
  function tz(z) { return cy + (z - pos.z) * k; }
  // 道路
  mctx.strokeStyle = '#1c2942'; mctx.lineWidth = ROAD * k;
  for (var i = 0; i < ROADS.length; i++) {
    mctx.beginPath(); mctx.moveTo(tx(ROADS[i]), 0); mctx.lineTo(tx(ROADS[i]), W); mctx.stroke();
    mctx.beginPath(); mctx.moveTo(0, tz(ROADS[i])); mctx.lineTo(W, tz(ROADS[i])); mctx.stroke();
  }
  // 街区
  mctx.fillStyle = '#2a3552';
  for (var a = 0; a < BLOCKS.length; a++) {
    for (var b = 0; b < BLOCKS.length; b++) {
      var x0 = tx(BLOCKS[a] - 18), z0 = tz(BLOCKS[b] - 18);
      if (x0 > W || z0 > W || x0 + 36 * k < 0 || z0 + 36 * k < 0) continue;
      mctx.fillRect(x0, z0, 36 * k, 36 * k);
    }
  }
  // 广场
  mctx.fillStyle = '#1b5e72';
  mctx.beginPath(); mctx.arc(tx(0), tz(0), 12 * k, 0, TAU); mctx.fill();
  // 拾取物
  for (var p = 0; p < pickups.length; p++) {
    var pk = pickups[p];
    if (!pk.active) continue;
    mctx.fillStyle = pk.kind === 'cash' ? '#39ff88' : pk.kind === 'health' ? '#ff5a7a' : pk.kind === 'armor' ? '#5ab4ff' : '#ffe14a';
    mctx.fillRect(tx(pk.x) - 2, tz(pk.z) - 2, 4, 4);
  }
  // 车辆
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c];
    if (car === player.inCar || car.mode === 'wreck') continue;
    mctx.fillStyle = car.mode === 'traffic' ? '#cfd8e6' : '#8494ad';
    mctx.fillRect(tx(car.x) - 2, tz(car.z) - 2, 4, 4);
  }
  // 敌人
  for (var e = 0; e < enemies.length; e++) {
    var en = enemies[e];
    if (en.dead) continue;
    if (Math.hypot(en.pos.x - pos.x, en.pos.z - pos.z) > 82) continue;
    mctx.fillStyle = en.kind === 'cop' ? '#4da3ff' : '#ff4d6d';
    mctx.beginPath(); mctx.arc(tx(en.pos.x), tz(en.pos.z), 3.2, 0, TAU); mctx.fill();
  }
  // 任务标记
  if (markerOn) {
    var mx0 = tx(markerPos.x), mz0 = tz(markerPos.z);
    mctx.fillStyle = '#ffe14a';
    mctx.beginPath(); mctx.arc(mx0, mz0, 5, 0, TAU); mctx.fill();
    mctx.strokeStyle = '#ffe14a'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(mx0, mz0, 9, 0, TAU); mctx.stroke();
  }
  // 玩家箭头
  mctx.translate(cx, cy);
  mctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
  mctx.fillStyle = '#00f0ff';
  mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(6, 7); mctx.lineTo(0, 3.5); mctx.lineTo(-6, 7); mctx.closePath(); mctx.fill();
  mctx.restore();
  // 外圈
  mctx.strokeStyle = 'rgba(0,240,255,.4)'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 5, 0, TAU); mctx.stroke();
}

/* ---------------- 质量预设 / 尺寸 ---------------- */
var QUALITY = {
  ultra: { pr: 2, shadows: true, shadowSize: 2048, fog: 0.0015, rain: true },
  high: { pr: 1.35, shadows: true, shadowSize: 1024, fog: 0.0020, rain: true },
  medium: { pr: 1.5, shadows: false, shadowSize: 1024, fog: 0.0023, rain: true },
  low: { pr: 0.9, shadows: false, shadowSize: 512, fog: 0.0030, rain: false }
};
function loadQuality() {
  try {
    var q = localStorage.getItem('neonharbor_quality_v2');
    if (q && QUALITY[q]) return q;
  } catch (e) {}
  return IS_TOUCH ? 'medium' : 'ultra';
}
quality = loadQuality();
function refreshShadowMaterials() {
  scene.traverse(function (o) {
    if (o.isMesh && o.material) {
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < ms.length; i++) ms[i].needsUpdate = true;
    }
  });
}
function applyQuality() {
  var q = QUALITY[quality] || QUALITY.high;
  var shadowChanged = qualityApplied && renderer.shadowMap.enabled !== q.shadows;
  renderer.setPixelRatio(Math.max(0.5, Math.min(q.pr * resScale, window.devicePixelRatio || 1)));
  renderer.shadowMap.enabled = q.shadows;
  if (shadowChanged) refreshShadowMaterials();
  sun.castShadow = q.shadows;
  if (sun.shadow.mapSize.width !== q.shadowSize) {
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  scene.fog.density = q.fog;
  if (rain) rain.visible = q.rain;
  qualityApplied = true;
  renderer.toneMappingExposure = quality === 'low' ? 1.0 : 1.06;
  document.querySelectorAll('.qbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.q === quality); });
  try { localStorage.setItem('neonharbor_quality_v2', quality); } catch (e) {}
  onResize();
}
function onResize() {
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  updateRotateTip();
  if (mapOpen) {
    resizeBigMap();
    mapScale = clamp(mapScale, mapFit * 0.8, mapFit * 14);
    clampMapCenter(); drawBigMap();
  }
}
var rotateDismissed = false;
function updateRotateTip() {
  var portrait = window.innerHeight > window.innerWidth;
  var shouldShow = IS_TOUCH && portrait && state !== 'menu' && !rotateDismissed;
  if (shouldShow && state === 'playing') pauseGame();
  $('rotate-tip').classList.toggle('show', shouldShow);
}
if ($('rotate-close')) {
  $('rotate-close').addEventListener('click', function () {
    rotateDismissed = true;
    updateRotateTip();
    if (state === 'paused') resumeGame();
  });
}

/* ---------------- 菜单 / 暂停 / 状态 ---------------- */
function requestLock() {
  if (IS_TOUCH) return;
  if (document.pointerLockElement !== canvas) {
    try {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
}
function resetInputs() {
  input.keys = {};
  input.lookId = null;
  input.drive.fwd = false; input.drive.back = false; input.drive.left = false; input.drive.right = false;
  input.joy.x = 0; input.joy.y = 0;
  input.firing = false; input.fireEdge = false;
  input.aimMouse = false; input.aimTouch = false; input.sprintTouch = false;
  input.jumpEdge = false; input.handbrake = false;
  if (typeof syncToggleBtns === 'function') syncToggleBtns();
  if (ui['joystick-knob']) ui['joystick-knob'].style.transform = 'translate(0,0)';
  if (ui.joystick) ui.joystick.classList.remove('active');
}
function startGame() {
  initAudio();
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  $('menu').classList.remove('show');
  state = 'playing';
  resetInputs();
  syncBody();
  updateHud();
  updateWeaponHud();
  drawMinimap();
  requestLock();
  updateRotateTip();
  toast('欢迎来到霓虹港，' + (isTouch() ? '左摇杆移动，右侧滑屏看视角' : '点击画面锁定鼠标视角'), 2800);
  if (!allDone && !curMission) { missionGap = 0.5; }
}
function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  resetInputs();
  $('pause').classList.add('show');
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
  syncBody();
  updateRotateTip();
}
function resumeGame() {
  if (state !== 'paused') return;
  $('pause').classList.remove('show');
  state = 'playing';
  resetInputs();
  requestLock();
  syncBody();
  updateRotateTip();
}
function toggleMute() {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  ui['btn-mute'].textContent = audio.muted ? '🔇' : '🔊';
  ui['btn-mute'].classList.toggle('off', audio.muted);
}
function toggleRadio() {
  audio.radioOn = !audio.radioOn;
  ui['btn-radio'].classList.toggle('off', !audio.radioOn);
  toast(audio.radioOn ? '电台音乐：开' : '电台音乐：关', 900);
}
$('start-btn').addEventListener('click', startGame);
$('resume-btn').addEventListener('click', function () { initAudio(); resumeGame(); });
$('pause-btn') && $('pause-btn').addEventListener('click', pauseGame);
ui['btn-pause'].addEventListener('click', function () { initAudio(); pauseGame(); });
$('btn-mute').textContent = '🔊';
$('btn-radio').classList.remove('off');
ui['btn-mute'].addEventListener('click', function () { initAudio(); toggleMute(); });
ui['btn-radio'].addEventListener('click', function () { initAudio(); toggleRadio(); });

/* ---------------- 全屏模式 ---------------- */
var fsPseudo = false, fsChanging = false;
function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null; }
function fsIsOn() { return !!fsEl() || fsPseudo; }
function updateFsUi() {
  var on = fsIsOn();
  if (ui['btn-fullscreen']) ui['btn-fullscreen'].textContent = on ? '⛗' : '⛶';
  var pb = $('fs-pause-btn'); if (pb) pb.textContent = on ? '退出全屏' : '全屏游玩';
  var mb = $('btn-fs-menu'); if (mb) mb.textContent = on ? '⛗ 退出全屏' : '⛶ 全屏模式（推荐）';
}
function enterPseudoFs(msg) {
  fsPseudo = true; document.body.classList.add('pseudo-fs'); updateFsUi();
  toast(msg || '已进入沉浸模式（浏览器不支持网页全屏，添加到主屏幕可全屏玩）', 2800);
}
function exitPseudoFs() { fsPseudo = false; document.body.classList.remove('pseudo-fs'); updateFsUi(); toast('已退出沉浸模式', 1200); }
function lockLandscape() {
  if (!isTouch()) return;
  try { if (screen.orientation && screen.orientation.lock) { var lp = screen.orientation.lock('landscape'); if (lp && lp.catch) lp.catch(function () {}); } } catch (e) {}
}
function toggleFullscreen() {
  try {
    if (fsEl()) {
      var ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) { var r0 = ex.call(document); if (r0 && r0.catch) r0.catch(function () {}); }
      return;
    }
    if (fsPseudo) { exitPseudoFs(); return; }
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) {
      fsChanging = true;
      var p = req.call(el, { navigationUI: 'hide' });
      var afterFs = function () {
        lockLandscape(); setTimeout(onResize, 120); updateFsUi();
        setTimeout(function () { fsChanging = false; }, 500);
        if (state === 'playing' && !isTouch()) toast('已进入全屏，点一下画面继续锁定视角', 2200);
      };
      if (p && p.then) p.then(afterFs).catch(function () { fsPseudo = false; document.body.classList.remove('pseudo-fs'); fsChanging = false; enterPseudoFs('这个浏览器不让网页全屏，已改为沉浸模式'); });
      else afterFs();
    } else {
      enterPseudoFs();
    }
  } catch (e) { fsChanging = false; enterPseudoFs('这个浏览器不让网页全屏，已改为沉浸模式'); }
}
function onFsChange() {
  updateFsUi(); lockLandscape(); setTimeout(onResize, 120);
  setTimeout(function () { fsChanging = false; }, 350);
}
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);
document.addEventListener('MSFullscreenChange', onFsChange);
if (ui['btn-fullscreen']) ui['btn-fullscreen'].addEventListener('click', function () { initAudio(); toggleFullscreen(); });
var fspb = $('fs-pause-btn'); if (fspb) fspb.addEventListener('click', function () { initAudio(); toggleFullscreen(); });
var fsm = $('btn-fs-menu'); if (fsm) fsm.addEventListener('click', function () { initAudio(); toggleFullscreen(); });
var fsExit = $('fs-exit'); if (fsExit) fsExit.addEventListener('click', function () { toggleFullscreen(); });
$('skip-btn').addEventListener('click', function () { if (state === 'paused') { skipMission(); $('pause').classList.remove('show'); state = 'playing'; requestLock(); syncBody(); } });
$('restart-btn').addEventListener('click', function () { location.reload(); });
$('respawn-btn').addEventListener('click', function () { initAudio(); respawn(); });
document.querySelectorAll('.qbtn').forEach(function (b) {
  b.addEventListener('click', function () { quality = b.dataset.q; autoQuality = false; applyQuality(); });
});

/* 指针锁定 */
function requestLockSafe() { requestLock(); }
document.addEventListener('pointerlockchange', function () {
  var locked = document.pointerLockElement === canvas;
  if (!locked && state === 'playing' && !IS_TOUCH && !fsChanging) pauseGame();
});
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state === 'playing') pauseGame();
});

/* ---------------- 键盘 ---------------- */
window.addEventListener('keydown', function (e) {
  var k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
  if (e.repeat) { return; }
  if (editMode) { if (k === 'escape') exitButtonEditor(); return; }
  if (mapOpen) { if (k === 'escape' || k === 'g') closeMap(); return; }
  if (k === 'g' && (state === 'playing' || state === 'paused')) { toggleMap(); return; }
  input.keys[k] = true;
  if (k === 't') { toggleFullscreen(); return; }
  if (k === 'v') { cycleView(); return; }
  if (state === 'playing') {
    if (k === ' ') { if (!player.inCar) input.jumpEdge = true; }
    else if (k === 'r') { if (!player.inCar) startReload(); else { /* noop */ } }
    else if (k === 'f' || k === 'e') toggleEnterCar();
    else if (k === 'q') cycleWeapon();
    else if (k === 'm') toggleMute();
    else if (k === 'b') toggleRadio();
    else if (k === 'escape') pauseGame();
    else if (k === 'p') pauseGame();
    else if (k >= '1' && k <= '6') switchWeapon(parseInt(k, 10) - 1);
  } else if (state === 'dead' && k === 'r') {
    respawn();
  } else if (state === 'menu' && (k === 'enter' || k === ' ')) {
    startGame();
  }
}, { passive: false });
window.addEventListener('keyup', function (e) {
  input.keys[e.key.toLowerCase()] = false;
});
window.addEventListener('blur', function () {
  input.keys = {};
  input.firing = false; input.aimMouse = false;
  input.moveX = 0; input.moveY = 0;
});

/* ---------------- 鼠标（电脑） ---------------- */
document.addEventListener('mousedown', function (e) {
  if (state !== 'playing') return;
  if (document.pointerLockElement !== canvas) {
    if (!IS_TOUCH && e.target === canvas) requestLock();
    return;
  }
  if (e.button === 0) { input.firing = true; input.fireEdge = true; }
  else if (e.button === 2) { input.aimMouse = true; }
});
document.addEventListener('mouseup', function (e) {
  if (e.button === 0) input.firing = false;
  if (e.button === 2) input.aimMouse = false;
});
document.addEventListener('mousemove', function (e) {
  if (document.pointerLockElement === canvas && state === 'playing') {
    camYaw -= (e.movementX || 0) * 0.0022;
    camPitch = clamp(camPitch + (e.movementY || 0) * 0.0022, -0.25, 0.85);
  }
});
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
window.addEventListener('wheel', function (e) {
  if (mapOpen || editMode) return;
  if (state !== 'playing') return;
  if (document.pointerLockElement === canvas || !IS_TOUCH) {
    if (e.deltaY > 0) switchWeapon((player.weapon + 1) % WEAPONS.length);
    else switchWeapon((player.weapon - 1 + WEAPONS.length) % WEAPONS.length);
  }
}, { passive: true });

/* ---------------- 触控：视角 / 摇杆 / 按钮 ---------------- */
/* 视角手势挂在 window 上：屏幕任意空白处按住滑动都算，不怕被 HUD 层挡住 */
window.addEventListener('pointerdown', function (e) {
  if (state !== 'playing') return;
  if (e.pointerType === 'mouse') return;
  var tg = e.target;
  if (tg && tg.closest && tg.closest('button, .overlay, #weapon-bar, #top-actions, #minimap, #hud-tr, #mm-expand, #map-overlay, #edit-bar')) return;
  if (input.lookId !== null) return;
  input.lookId = e.pointerId;
  input.lookX = e.clientX; input.lookY = e.clientY;
}, { passive: true });
window.addEventListener('pointermove', function (e) {
  if (e.pointerId !== input.lookId || state !== 'playing') return;
  var dx = e.clientX - input.lookX, dy = e.clientY - input.lookY;
  input.lookX = e.clientX; input.lookY = e.clientY;
  var sens = input.aiming ? 0.0032 : 0.0052;
  camYaw -= dx * sens;
  camPitch = clamp(camPitch + dy * sens * 0.8, -0.5, 0.85);
}, { passive: true });
function endLook(e) { if (e.pointerId === input.lookId) input.lookId = null; }
window.addEventListener('pointerup', endLook);
window.addEventListener('pointercancel', endLook);
window.addEventListener('blur', function () { input.lookId = null; });
document.addEventListener('touchmove', function (e) {
  if (state === 'playing' && e.cancelable) e.preventDefault();
}, { passive: false });

/* ---------------- 视角切换：标准 / 远景 / 第一人称 ---------------- */
var viewMode = 0;
var VIEW_NAMES = ['标准视角', '远景视角', '第一人称'];
function updateViewBtn() {
  if (ui['btn-view']) ui['btn-view'].textContent = ['标准', '远景', '第一人称'][viewMode];
}
function cycleView() {
  viewMode = (viewMode + 1) % 3;
  camPitch = viewMode === 2 ? 0.05 : (viewMode === 1 ? 0.3 : 0.24);
  updateViewBtn();
  if (state === 'playing') toast('视角：' + VIEW_NAMES[viewMode], 1200);
}
updateViewBtn();

var joyEl = $('joystick'), joyKnob = $('joystick-knob');
var joyRect = null;
function joyStart(e) {
  if (state !== 'playing') return;
  e.preventDefault(); e.stopPropagation();
  if (input.joyId !== null) return;
  input.joyId = e.pointerId;
  joyRect = joyEl.getBoundingClientRect();
  joyEl.classList.add('active');
  try { joyEl.setPointerCapture(e.pointerId); } catch (err) {}
  joyMove(e);
}
function joyMove(e) {
  if (input.joyId !== e.pointerId) return;
  if (!joyRect) joyRect = joyEl.getBoundingClientRect();
  var r = joyRect;
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  var rad = r.width * 0.34;
  var dx = e.clientX - cx, dy = e.clientY - cy;
  var len = Math.hypot(dx, dy);
  if (len > rad) { dx = dx / len * rad; dy = dy / len * rad; }
  joyKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  input.joy.x = dx / rad;
  input.joy.y = -dy / rad;
}
function joyEnd(e) {
  if (input.joyId !== e.pointerId) return;
  input.joyId = null;
  joyEl.classList.remove('active');
  joyKnob.style.transform = 'translate(0,0)';
  input.joy.x = 0; input.joy.y = 0;
  joyRect = null;
}
joyEl.addEventListener('pointerdown', joyStart, { passive: false });
window.addEventListener('pointermove', joyMove, { passive: true });
window.addEventListener('pointerup', joyEnd);
window.addEventListener('pointercancel', joyEnd);

function bindHold(el, onDown, onUp) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    el.classList.add('active');
    if (onDown) onDown(e);
  }, { passive: false });
  var up = function (e) {
    el.classList.remove('active');
    if (onUp) onUp(e);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
function bindTap(el, fn) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    el.classList.add('active');
    setTimeout(function () { el.classList.remove('active'); }, 120);
    fn();
  }, { passive: false });
}
bindHold($('btn-fire'), function () { if (state !== 'playing') return; input.firing = true; input.fireEdge = true; }, function () { input.firing = false; });
function syncToggleBtns() {
  var a = $('btn-aim'), s = $('btn-sprint');
  if (a) a.classList.toggle('active', !!input.aimTouch);
  if (s) s.classList.toggle('active', !!input.sprintTouch);
}
function bindToggle(el, prop) {
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    input[prop] = !input[prop];
    syncToggleBtns();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
  });
}
bindToggle($('btn-aim'), 'aimTouch');
bindToggle($('btn-sprint'), 'sprintTouch');
bindTap($('btn-reload'), function () { if (state === 'playing') startReload(); });
bindTap($('btn-switch'), function () { if (state === 'playing') cycleWeapon(); });
bindTap($('btn-enter'), function () { if (state === 'playing') toggleEnterCar(); });
bindTap($('btn-view'), function () { cycleView(); });
function bindDriveBtn(id, key) {
  var el = $(id);
  if (!el) return;
  bindHold(el, function () { if (state === 'playing') input.drive[key] = true; }, function () { input.drive[key] = false; });
  el.addEventListener('pointerdown', function (e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }, { passive: true });
}
bindDriveBtn('drv-fwd', 'fwd');
bindDriveBtn('drv-left', 'left');
bindDriveBtn('drv-back', 'back');
bindDriveBtn('drv-right', 'right');
bindHold($('btn-jump'), function () {
  if (state !== 'playing') return;
  if (player.inCar) input.handbrake = true;
  else input.jumpEdge = true;
}, function () { input.handbrake = false; });

/* 为触控按钮添加 pointer capture（防止滑出丢抬起） */
['btn-fire', 'btn-aim', 'btn-sprint', 'btn-reload', 'btn-switch', 'btn-enter', 'btn-jump'].forEach(function (id) {
  var el = $(id);
  if (el) el.addEventListener('pointerdown', function (e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }, { passive: true });
});

/* ================= v4：全屏地图（可拖动 / 缩放） ================= */
var mapOpen = false, mapPrevPlaying = false, mapEverOpened = false, mapInited = false;
var mapCanvas = $('bigmap'), mapCtx = mapCanvas ? mapCanvas.getContext('2d') : null;
var mapCX = 0, mapCZ = 0, mapScale = 1, mapFit = 1, mapDpr = 1;
var mapPts = {};
var MAP_BOUND = WORLD_LIM + 44;
function clampMapCenter() { var lim = MAP_BOUND - 20; mapCX = clamp(mapCX, -lim, lim); mapCZ = clamp(mapCZ, -lim, lim); }
function resizeBigMap() {
  if (!mapCanvas || !mapCtx) return;
  var w = mapCanvas.clientWidth || window.innerWidth, h = mapCanvas.clientHeight || window.innerHeight;
  if (w < 2 || h < 2) return;
  mapDpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = Math.round(w * mapDpr);
  mapCanvas.height = Math.round(h * mapDpr);
  var nf = Math.min(w, h) / ((MAP_BOUND * 2) + 16);
  if (!mapInited || mapScale < mapFit * 0.5) { mapScale = nf; mapInited = true; }
  mapFit = nf;
}
function mapZoomAt(clientX, clientY, factor) {
  if (!mapCanvas || !mapScale) return;
  var rc = mapCanvas.getBoundingClientRect();
  if (rc.width < 2 || rc.height < 2) return;
  var px = clientX - rc.left, py = clientY - rc.top;
  var wx = mapCX + (px - rc.width / 2) / mapScale, wz = mapCZ + (py - rc.height / 2) / mapScale;
  mapScale = clamp(mapScale * factor, mapFit * 0.8, mapFit * 14);
  mapCX = wx - (px - rc.width / 2) / mapScale;
  mapCZ = wz - (py - rc.height / 2) / mapScale;
  clampMapCenter();
  drawBigMap();
}
function mapCenterZoom(factor) {
  if (!mapCanvas) return;
  var rc = mapCanvas.getBoundingClientRect();
  mapZoomAt(rc.left + rc.width / 2, rc.top + rc.height / 2, factor);
}
function drawBigMap() {
  if (!mapCtx || !mapCanvas) return;
  var w = mapCanvas.width / mapDpr, h = mapCanvas.height / mapDpr;
  if (w < 2 || h < 2) return;
  var ctx = mapCtx, k = mapScale;
  ctx.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
  var bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#081427'); bg.addColorStop(1, '#040a15');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  var sx = function (x) { return w / 2 + (x - mapCX) * k; };
  var sz = function (z) { return h / 2 + (z - mapCZ) * k; };
  var city0x = sx(-WORLD_LIM), city0z = sz(-WORLD_LIM), cityS = WORLD_LIM * 2 * k;
  ctx.fillStyle = 'rgba(70,140,190,.10)';
  var spacing = Math.max(26, 46 * k), ox = ((-mapCX * k) % spacing + spacing) % spacing, oz = ((-mapCZ * k) % spacing + spacing) % spacing;
  for (var gx = ox; gx < w; gx += spacing) for (var gz = oz; gz < h; gz += spacing) ctx.fillRect(gx, gz, 1.6, 1.6);
  ctx.fillStyle = '#0c1830'; ctx.fillRect(city0x, city0z, cityS, cityS);
  ctx.strokeStyle = 'rgba(0,240,255,.45)'; ctx.lineWidth = Math.max(1.5, k * 1.2); ctx.strokeRect(city0x, city0z, cityS, cityS);
  ctx.strokeStyle = '#22365f'; ctx.lineWidth = Math.max(1, ROAD * k); ctx.lineCap = 'butt';
  for (var i = 0; i < ROADS.length; i++) {
    var rx = sx(ROADS[i]);
    if (rx > -ROAD * k && rx < w + ROAD * k) { ctx.beginPath(); ctx.moveTo(rx, city0z); ctx.lineTo(rx, city0z + cityS); ctx.stroke(); }
    var rz = sz(ROADS[i]);
    if (rz > -ROAD * k && rz < h + ROAD * k) { ctx.beginPath(); ctx.moveTo(city0x, rz); ctx.lineTo(city0x + cityS, rz); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(255,225,74,.30)'; ctx.lineWidth = Math.max(.6, k * .45);
  ctx.setLineDash([Math.max(3, 4 * k), Math.max(3, 4 * k)]);
  for (var i2 = 0; i2 < ROADS.length; i2++) {
    var rx2 = sx(ROADS[i2]);
    if (rx2 > 0 && rx2 < w) { ctx.beginPath(); ctx.moveTo(rx2, Math.max(city0z, 0)); ctx.lineTo(rx2, Math.min(city0z + cityS, h)); ctx.stroke(); }
    var rz2 = sz(ROADS[i2]);
    if (rz2 > 0 && rz2 < h) { ctx.beginPath(); ctx.moveTo(Math.max(city0x, 0), rz2); ctx.lineTo(Math.min(city0x + cityS, w), rz2); ctx.stroke(); }
  }
  ctx.setLineDash([]);
  var parks = { '-104,-104': 1, '104,52': 1, '-52,104': 1 };
  for (var a = 0; a < BLOCKS.length; a++) for (var b = 0; b < BLOCKS.length; b++) {
    var bx = BLOCKS[a], bz = BLOCKS[b];
    if (bx === 0 && bz === 0) continue;
    var x0 = sx(bx - 18), z0 = sz(bz - 18), s = 36 * k;
    if (x0 > w || z0 > h || x0 + s < 0 || z0 + s < 0) continue;
    if (parks[bx + ',' + bz]) {
      ctx.fillStyle = '#0f3d30'; ctx.fillRect(x0, z0, s, s);
      ctx.strokeStyle = 'rgba(57,255,136,.35)'; ctx.lineWidth = Math.max(1, k * .7); ctx.strokeRect(x0, z0, s, s);
      ctx.fillStyle = 'rgba(70,210,140,.55)';
      for (var t = 0; t < 9; t++) {
        var tx = sx(bx - 12 + (t % 3) * 12 + ((t * 7) % 5 - 2)), tz = sz(bz - 12 + Math.floor(t / 3) * 12 + ((t * 3) % 5 - 2));
        ctx.beginPath(); ctx.arc(tx, tz, Math.max(1.5, 2.2 * k), 0, TAU); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#162848'; ctx.fillRect(x0, z0, s, s);
      ctx.strokeStyle = 'rgba(110,160,230,.18)'; ctx.lineWidth = 1; ctx.strokeRect(x0, z0, s, s);
    }
  }
  ctx.fillStyle = '#3a5488'; ctx.strokeStyle = 'rgba(160,205,255,.42)'; ctx.lineWidth = Math.max(.7, k * .6);
  for (var br = 0; br < buildingRects.length; br++) {
    var R = buildingRects[br];
    if (R.x2 - R.x1 < 6.5 && R.z2 - R.z1 < 6.5) continue;
    var Rbx = sx(R.x1), Rbz = sz(R.z1), Rbw = (R.x2 - R.x1) * k, Rbh = (R.z2 - R.z1) * k;
    if (Rbx > w || Rbz > h || Rbx + Rbw < 0 || Rbz + Rbh < 0) continue;
    ctx.fillRect(Rbx, Rbz, Rbw, Rbh);
    if (k > 1.3) ctx.strokeRect(Rbx, Rbz, Rbw, Rbh);
  }
  var pcx = sx(0), pcz = sz(0);
  ctx.fillStyle = '#0e4a60'; ctx.beginPath(); ctx.arc(pcx, pcz, Math.max(4, 17 * k), 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,240,255,.6)'; ctx.lineWidth = Math.max(1, k * .8); ctx.stroke();
  ctx.fillStyle = '#35c8ee'; ctx.beginPath(); ctx.arc(pcx, pcz, Math.max(2, 3.4 * k), 0, TAU); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 ' + Math.max(11, Math.min(22, Math.round(12 + k * 2.4))) + 'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  var label = function (text, x, z, color) {
    var px = sx(x), pz = sz(z);
    if (px < -50 || px > w + 50 || pz < 12 || pz > h - 12) return;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(3,8,18,.88)'; ctx.strokeText(text, px, pz);
    ctx.fillStyle = color || 'rgba(205,235,255,.78)'; ctx.fillText(text, px, pz);
  };
  label('旧港区', -128, 0); label('霓虹东区', 128, 0); label('北岸', 0, -140); label('南码头', 0, 140);
  label('市中心', 52, -52); label('霓虹广场', 0, 31, 'rgba(120,245,255,.95)');
  for (var p = 0; p < pickups.length; p++) {
    var pk = pickups[p]; if (!pk.active) continue;
    var ppx = sx(pk.x), ppz = sz(pk.z);
    if (ppx < -4 || ppx > w + 4 || ppz < -4 || ppz > h + 4) continue;
    ctx.fillStyle = pk.kind === 'cash' ? '#39ff88' : pk.kind === 'health' ? '#ff5a7a' : pk.kind === 'armor' ? '#5ab4ff' : '#ffe14a';
    ctx.fillRect(ppx - 2.5, ppz - 2.5, 5, 5);
  }
  for (var c = 0; c < cars.length; c++) {
    var car = cars[c]; if (car.mode === 'wreck' || car === player.inCar) continue;
    var cpx = sx(car.x), cpz = sz(car.z);
    if (cpx < -4 || cpx > w + 4 || cpz < -4 || cpz > h + 4) continue;
    ctx.fillStyle = car.mode === 'traffic' ? 'rgba(220,232,245,.85)' : 'rgba(140,160,190,.8)';
    ctx.fillRect(cpx - 2, cpz - 2, 4, 4);
  }
  for (var e = 0; e < enemies.length; e++) {
    var en = enemies[e]; if (en.dead) continue;
    var epx = sx(en.pos.x), epz = sz(en.pos.z);
    if (epx < -6 || epx > w + 6 || epz < -6 || epz > h + 6) continue;
    ctx.fillStyle = en.kind === 'cop' ? '#4da3ff' : '#ff4d6d';
    ctx.beginPath(); ctx.arc(epx, epz, 3.2, 0, TAU); ctx.fill();
  }
  if (markerOn) {
    var mpx = sx(markerPos.x), mpz = sz(markerPos.z);
    ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(mpx, mpz, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mpx, mpz, 10 + Math.sin(performance.now() / 250) * 1.5, 0, TAU); ctx.stroke();
  }
  var pl = getPlayerPos(), yaw = player.inCar ? player.inCar.yaw : player.yaw;
  var pposx = sx(pl.x), pposz = sz(pl.z);
  ctx.save(); ctx.translate(pposx, pposz); ctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
  ctx.fillStyle = '#00f0ff'; ctx.strokeStyle = 'rgba(2,10,20,.95)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = '800 ' + Math.max(11, Math.min(16, Math.round(11 + k))) + 'px "PingFang SC",sans-serif';
  ctx.fillStyle = 'rgba(0,240,255,.85)'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('N ▲ 北', 10, 10);
}
function openMap() {
  if (mapOpen || editMode) return;
  if (state !== 'playing' && state !== 'paused') return;
  mapOpen = true; mapPrevPlaying = (state === 'playing');
  if (state === 'playing') {
    state = 'paused'; resetInputs();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (err) {}
    syncBody(); updateRotateTip();
  }
  var ov = $('map-overlay'); if (ov) ov.classList.add('show');
  if (!mapEverOpened) mapInited = false;
  mapEverOpened = true;
  resizeBigMap();
  if (mapInited) { mapScale = clamp(mapScale, mapFit * 0.8, mapFit * 14); clampMapCenter(); }
  var pl = getPlayerPos();
  var ael = $('map-area'); if (ael) ael.textContent = '· ' + areaName(pl.x, pl.z);
  drawBigMap();
}
function closeMap() {
  if (!mapOpen) return;
  mapOpen = false; mapPts = {};
  var ov = $('map-overlay'); if (ov) ov.classList.remove('show');
  if (mapCanvas) mapCanvas.classList.remove('grabbing');
  if (mapPrevPlaying && state === 'paused') {
    state = 'playing'; resetInputs(); syncBody(); requestLock(); updateRotateTip();
  }
}
function toggleMap() { if (mapOpen) closeMap(); else openMap(); }
if (mapCanvas) {
  mapCanvas.addEventListener('pointerdown', function (e) {
    if (editMode) return;
    e.preventDefault(); e.stopPropagation();
    mapPts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { mapCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    mapCanvas.classList.add('grabbing');
  });
  mapCanvas.addEventListener('pointermove', function (e) {
    var pt = mapPts[e.pointerId]; if (!pt) return;
    e.preventDefault();
    var ids = Object.keys(mapPts);
    if (ids.length >= 2) {
      var idA = ids[0], idB = ids[1];
      var a0 = mapPts[idA], b0 = mapPts[idB];
      var before = Math.hypot(a0.x - b0.x, a0.y - b0.y);
      var eid = String(e.pointerId);
      if (idA === eid) { a0.x = e.clientX; a0.y = e.clientY; } else if (idB === eid) { b0.x = e.clientX; b0.y = e.clientY; }
      var after = Math.hypot(a0.x - b0.x, a0.y - b0.y);
      if (before > 4 && after > 4) mapZoomAt((a0.x + b0.x) / 2, (a0.y + b0.y) / 2, after / before);
      return;
    }
    var dx = e.clientX - pt.x, dy = e.clientY - pt.y;
    pt.x = e.clientX; pt.y = e.clientY;
    mapCX -= dx / mapScale; mapCZ -= dy / mapScale;
    clampMapCenter(); drawBigMap();
  });
  var mapPtrUp = function (e) {
    if (!(e.pointerId in mapPts)) return;
    delete mapPts[e.pointerId];
    if (Object.keys(mapPts).length === 0) mapCanvas.classList.remove('grabbing');
  };
  mapCanvas.addEventListener('pointerup', mapPtrUp);
  mapCanvas.addEventListener('pointercancel', mapPtrUp);
  mapCanvas.addEventListener('wheel', function (e) {
    e.preventDefault(); e.stopPropagation();
    mapZoomAt(e.clientX, e.clientY, e.deltaY > 0 ? 0.86 : 1.16);
  }, { passive: false });
}
(function () {
  var b;
  b = $('map-zoom-out'); if (b) b.addEventListener('click', function () { mapCenterZoom(0.8); });
  b = $('map-zoom-in'); if (b) b.addEventListener('click', function () { mapCenterZoom(1.25); });
  b = $('map-player'); if (b) b.addEventListener('click', function () {
    var p = getPlayerPos(); mapCX = p.x; mapCZ = p.z;
    if (mapScale < mapFit * 2.2) mapScale = mapFit * 6;
    clampMapCenter(); drawBigMap();
  });
  b = $('map-close'); if (b) b.addEventListener('click', closeMap);
  if (mmCanvas) mmCanvas.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMap(); });
  b = $('mm-expand'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMap(); });
})();

/* ================= v4：按钮自定义布局 ================= */
var editMode = false, editScope = 'hud';
var LAYOUT_KEY = 'neonharbor_layout_v1';
var savedLayout = {};
try { savedLayout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}') || {}; } catch (err) { savedLayout = {}; }
function hudLayoutTargets() {
  var list = [];
  function add(el, key) { if (el) list.push({ el: el, key: key }); }
  add($('joystick'), 'joystick');
  ['btn-view', 'btn-switch', 'btn-sprint', 'btn-enter', 'btn-reload', 'btn-aim', 'btn-jump', 'btn-fire'].forEach(function (id) { add($(id), id); });
  ['drv-fwd', 'drv-left', 'drv-back', 'drv-right'].forEach(function (id) { add($(id), id); });
  ['btn-fullscreen', 'btn-mute', 'btn-radio', 'btn-pause'].forEach(function (id) { add($(id), id); });
  var slots = document.querySelectorAll('#weapon-bar .wslot');
  for (var i = 0; i < slots.length; i++) add(slots[i], 'wslot-' + i);
  add($('hud-tr'), 'hud-tr');
  add($('mm-expand'), 'mm-expand');
  return list;
}
function mapLayoutTargets() {
  var list = [];
  function add(el, key) { if (el) list.push({ el: el, key: key }); }
  ['map-zoom-out', 'map-zoom-in', 'map-player', 'map-close'].forEach(function (id) { add($(id), id); });
  return list;
}
function layoutTargets() { return hudLayoutTargets().concat(mapLayoutTargets()); }
function applySavedLayout() {
  layoutTargets().forEach(function (t) {
    var p = savedLayout[t.key];
    if (p && typeof p.x === 'number' && typeof p.y === 'number') {
      t.el.classList.add('nh-custom-pos');
      t.el.style.left = (p.x * 100).toFixed(3) + 'vw';
      t.el.style.top = (p.y * 100).toFixed(3) + 'vh';
      t.el.style.right = 'auto';
      t.el.style.bottom = 'auto';
    }
  });
}
function pinTargetsForEdit(targets) {
  (targets || hudLayoutTargets()).forEach(function (t) {
    var el = t.el;
    el.dataset.nhKey = t.key;
    el.classList.add('nh-drag');
    var r = el.getBoundingClientRect();
    el.classList.add('nh-fixed');
    el.style.left = Math.round(r.left) + 'px';
    el.style.top = Math.round(r.top) + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  });
}
function enterButtonEditor() {
  if (editMode || mapOpen) return;
  if (state === 'playing') pauseGame();
  if (state !== 'paused') return;
  editMode = true; editScope = 'hud';
  $('pause').classList.remove('show');
  document.body.classList.remove('edit-map');
  document.body.classList.add('edit-layout');
  syncBody();
  pinTargetsForEdit(hudLayoutTargets());
  toast('拖动任意按钮到喜欢的位置，松手自动保存', 2200);
}
function enterMapButtonEditor() {
  if (editMode || !mapOpen) return;
  editMode = true; editScope = 'map';
  document.body.classList.add('edit-layout', 'edit-map');
  pinTargetsForEdit(mapLayoutTargets());
  toast('拖动地图按钮到喜欢的位置，松手自动保存', 2200);
}
function exitButtonEditor() {
  if (!editMode) return;
  var wasMap = editScope === 'map';
  editMode = false; editScope = 'hud';
  document.body.classList.remove('edit-layout', 'edit-map');
  layoutTargets().forEach(function (t) {
    var el = t.el;
    el.classList.remove('nh-drag', 'nh-fixed', 'nh-custom-pos', 'dragging');
    el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = '';
  });
  applySavedLayout();
  if (wasMap) {
    var ov = $('map-overlay'); if (ov) ov.classList.add('show');
    drawBigMap();
    toast('地图按钮布局已保存', 1400);
  } else {
    if (state === 'paused') $('pause').classList.add('show');
    toast('按钮布局已保存', 1400);
  }
}
function resetButtonLayout() {
  savedLayout = {};
  try { localStorage.removeItem(LAYOUT_KEY); } catch (err) {}
  layoutTargets().forEach(function (el) {
    var e = el.el;
    e.classList.remove('nh-custom-pos', 'nh-fixed', 'dragging');
    e.style.left = ''; e.style.top = ''; e.style.right = ''; e.style.bottom = '';
  });
  if (editMode) pinTargetsForEdit(editScope === 'map' ? mapLayoutTargets() : hudLayoutTargets());
  toast('已重置为默认位置', 1500);
}
var editDrag = null;
document.addEventListener('pointerdown', function (e) {
  if (!editMode) return;
  var t = e.target && e.target.closest ? e.target.closest('.nh-drag') : null;
  if (!t) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  var r = t.getBoundingClientRect();
  editDrag = { el: t, id: e.pointerId, sx: e.clientX, sy: e.clientY, l: r.left, t0: r.top, w: r.width, h: r.height };
  t.classList.add('dragging');
  try { t.setPointerCapture(e.pointerId); } catch (err) {}
}, true);
window.addEventListener('pointermove', function (e) {
  if (!editDrag || e.pointerId !== editDrag.id) return;
  e.preventDefault(); e.stopPropagation();
  var d = editDrag;
  var nx = d.l + (e.clientX - d.sx), ny = d.t0 + (e.clientY - d.sy);
  nx = Math.max(0, Math.min(window.innerWidth - d.w, nx));
  ny = Math.max(0, Math.min(window.innerHeight - d.h, ny));
  d.el.style.left = nx.toFixed(1) + 'px';
  d.el.style.top = ny.toFixed(1) + 'px';
  d.el.style.right = 'auto'; d.el.style.bottom = 'auto';
}, true);
function endEditDrag(e) {
  if (!editDrag) return;
  if (e && e.pointerId !== undefined && e.pointerId !== editDrag.id) return;
  var d = editDrag; editDrag = null;
  d.el.classList.remove('dragging');
  var r = d.el.getBoundingClientRect();
  var x = Math.max(0, Math.min(1, r.left / Math.max(1, window.innerWidth)));
  var y = Math.max(0, Math.min(1, r.top / Math.max(1, window.innerHeight)));
  var key = d.el.dataset.nhKey;
  if (key) {
    savedLayout[key] = { x: x, y: y };
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(savedLayout)); } catch (err) {}
    d.el.classList.add('nh-custom-pos');
  }
  d.el.style.left = (x * 100).toFixed(3) + 'vw';
  d.el.style.top = (y * 100).toFixed(3) + 'vh';
}
window.addEventListener('pointerup', endEditDrag, true);
window.addEventListener('pointercancel', endEditDrag, true);
(function () {
  var b;
  b = $('custom-btn'); if (b) b.addEventListener('click', function () { initAudio(); enterButtonEditor(); });
  b = $('map-edit'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); enterMapButtonEditor(); });
  b = $('edit-done'); if (b) b.addEventListener('click', exitButtonEditor);
  b = $('edit-reset'); if (b) b.addEventListener('click', resetButtonLayout);
})();
/* 自定义模式下屏蔽按钮本身的点击动作（编辑栏除外），避免拖动时误触 */
document.addEventListener('click', function (e) {
  if (!editMode) return;
  var t = e.target;
  if (t && t.closest && t.closest('#edit-bar')) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
}, true);

/* ---------------- 主循环 ---------------- */
buildWeaponBar();
applyQuality();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', function () { setTimeout(onResize, 180); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

var hudT = 0, mmT = 0, rainT = 0, fpsFrames = 0, fpsAcc = performance.now(), menuCamT = 0.6;

function updateInputState() {
  var k = input.keys;
  var kx = ((k['d'] || k['arrowright']) ? 1 : 0) - ((k['a'] || k['arrowleft']) ? 1 : 0);
  var ky = ((k['w'] || k['arrowup']) ? 1 : 0) - ((k['s'] || k['arrowdown']) ? 1 : 0);
  var drv = input.drive;
  kx += (drv.right ? 1 : 0) - (drv.left ? 1 : 0);
  ky += (drv.fwd ? 1 : 0) - (drv.back ? 1 : 0);
  var mx = clamp(kx + input.joy.x, -1, 1);
  var my = clamp(ky + input.joy.y, -1, 1);
  if (Math.hypot(mx, my) < 0.08) { mx = 0; my = 0; }
  input.moveX = mx; input.moveY = my;
  input.sprint = !!(k['shift'] || input.sprintTouch);
  input.aiming = !player.inCar && !!(input.aimMouse || input.aimTouch || k['c']);
  if (player.inCar) input.jumpEdge = false;
}
function updateAmbient(dt, playing) {
  waterMat.uniforms.uTime.value = (waterMat.uniforms.uTime.value + dt) % 600;
  if (markerOn) {
    markerGroup.userData.ring.rotation.z += dt * 1.6;
    markerGroup.rotation.y += dt * 0.3;
  }
  updateCars(dt, playing);
  updatePeds(dt, playing);
  updateEnemies(dt, playing);
  updatePickups(dt, playing);
  updateTracers(dt);
  updateRockets(dt);
  updateExplosions(dt);
  FX.update(dt);
  rainT += dt;
  if (rainT > 0.03) { rainT = 0; updateRain(0.03); }
}
function update(dt) {
  updateInputState();
  updateWeaponTimers(dt);
  if (!player.inCar) updatePlayerOnFoot(dt);
  else updateDriving(dt);
  // 开火
  if (state === 'playing' && input.firing && !player.inCar) {
    var w = currentWeapon();
    if (w.auto || input.fireEdge) tryFire();
  }
  input.fireEdge = false;
  // 阴影范围跟随玩家（阳光方向保持恒定）
  if (renderer.shadowMap.enabled) {
    var sl = getPlayerPos();
    sun.position.set(sl.x + 42, 70, sl.z + 30);
    sun.target.position.set(sl.x, 0, sl.z);
    sun.target.updateMatrixWorld();
  }
  updateCamera(dt, false);
  updateAmbient(dt, true);
  updateMission(dt);
  updateWanted(dt);
  // 受伤暗角
  hurtT = Math.max(0, hurtT - dt);
  carTargetT = Math.max(0, carTargetT - dt);
  var vig = clamp((1 - player.health / 100) * 0.3 + hurtT * 1.6, 0, 0.9);
  ui['hurt-vignette'].style.opacity = vig.toFixed(2);
  // 时间
  gameMinutes += dt * 1.0;
  hudT += dt; mmT += dt;
  if (hudT > 0.1) { hudT = 0; updateHud(); }
  if (mmT > 0.09) { mmT = 0; drawMinimap(); }
  syncBody();
}
function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  fpsFrames++;
  var nowMs = performance.now();
  if (nowMs - fpsAcc > 500) {
    var fv = Math.round(fpsFrames * 1000 / (nowMs - fpsAcc));
    fpsFrames = 0; fpsAcc = nowMs;
    if (ui.fps) ui.fps.textContent = fv + ' FPS';
    if (state === 'playing' && autoQuality) {
      if (fv < 25) {
        lowFpsCount++;
        if (lowFpsCount >= 2) {
          lowFpsCount = 0;
          var qorder = ['ultra', 'high', 'medium', 'low'];
          var qi = qorder.indexOf(quality);
          if (qi >= 0 && qi < qorder.length - 1) {
            quality = qorder[qi + 1];
            applyQuality();
            toast('帧率偏低，已自动切换画质为「' + ({ ultra: '极致', high: '高', medium: '中', low: '流畅' }[quality]) + '」', 2000);
          } else if (resScale > 0.62) {
            resScale = Math.max(0.62, resScale - 0.12);
            applyQuality();
            toast('帧率仍偏低，已降低渲染分辨率', 1800);
          }
        }
      } else if (fv >= 28) lowFpsCount = 0;
    }
  }
  if (state === 'menu') {
    menuCamT += dt * 0.12;
    camera.position.set(Math.sin(menuCamT) * 26, 8.5 + Math.sin(menuCamT * 0.5) * 2, Math.cos(menuCamT) * 26);
    camera.lookAt(0, 4, 0);
    updateAmbient(dt, false);
    renderer.render(scene, camera);
    return;
  }
  if (state === 'paused') {
    renderer.render(scene, camera);
    return;
  }
  if (state === 'dead') {
    updateAmbient(dt, false);
    camera.lookAt((player.inCar ? player.inCar.x : player.pos.x), 1.2, (player.inCar ? player.inCar.z : player.pos.z));
    renderer.render(scene, camera);
    return;
  }
  update(dt);
  renderer.render(scene, camera);
}

/* ---------------- 启动 ---------------- */
state = 'menu';
buildWeaponBar();
applyQuality();
syncBody();
updateHud();
applySavedLayout();
// 菜单界面默认相机
camera.position.set(0, 9, 30);
camera.lookAt(0, 4, 0);
updateHud();
requestAnimationFrame(function () {
  setTimeout(function () {
    var ld = $('loading');
    if (ld) ld.classList.add('hide');
  }, 350);
  animate();
});
window.__NH = {
  player: player, get state() { return state; }, cars: cars, enemies: enemies, peds: peds, pickups: pickups,
  missions: MISSION_DEFS, startGame: startGame, setWantedLevel: setWantedLevel,
  get wanted() { return wanted; }, get curMission() { return curMission; }, get missionIndex() { return missionIndex; },
  input: input, tick: function (dt) { if (state === 'playing') update(dt); },
  enterCar: enterCar, exitCar: exitCar, toggleEnterCar: toggleEnterCar, switchWeapon: switchWeapon,
  damagePlayer: damagePlayer, addWanted: addWanted, get quality() { return quality; },
  damageCar: damageCar, resolveBulletHit: resolveBulletHit, carCoversPoint: carCoversPoint,
  get carTargetT() { return carTargetT; },
  damageEnemy: damageEnemy, killEnemy: killEnemy, respawn: respawn, die: die, pauseGame: pauseGame, resumeGame: resumeGame,
  get wstates() { return wstates; }, get weapons() { return WEAPONS; }, get camYaw() { return camYaw; }, get camPitch() { return camPitch; },
  scene: scene, camera: camera, renderer: renderer, T: T, water: water, get playerObj() { return playerObj; }, H: { hemi: hemi, sun: sun, rim: rim, plazaLight: plazaLight },
  openMap: openMap, closeMap: closeMap, toggleMap: toggleMap, get mapOpen() { return mapOpen; },
  get mapState() { return { cx: mapCX, cz: mapCZ, scale: mapScale, fit: mapFit }; },
  setMapView: function (cx, cz, sc) { if (typeof cx === 'number') mapCX = cx; if (typeof cz === 'number') mapCZ = cz; if (typeof sc === 'number') mapScale = sc; clampMapCenter(); drawBigMap(); },
  drawBigMap: drawBigMap, enterButtonEditor: enterButtonEditor, enterMapButtonEditor: enterMapButtonEditor, exitButtonEditor: exitButtonEditor, hudLayoutTargets: hudLayoutTargets, mapLayoutTargets: mapLayoutTargets,
  resetButtonLayout: resetButtonLayout, applySavedLayout: applySavedLayout, layoutTargets: layoutTargets,
  get editMode() { return editMode; }, savedLayout: function () { return savedLayout; }
};

})();
