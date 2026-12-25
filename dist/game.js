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
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.type = T.PCFShadowMap;

var scene = new T.Scene();
scene.background = makeSkyTexture();
scene.fog = new T.FogExp2(0x0b1028, 0.0024);

var camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 9, 30);

function makeSkyTexture() {
  var c = document.createElement('canvas'); c.width = 32; c.height = 256;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.0, '#040612');
  gr.addColorStop(0.42, '#0b1030');
  gr.addColorStop(0.72, '#1d1240');
  gr.addColorStop(0.88, '#3a1748');
  gr.addColorStop(1.0, '#0d1024');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
  var tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  return tex;
}

/* ---------------- 灯光 ---------------- */
var hemi = new T.HemisphereLight(0x9fb4ff, 0x1a0f24, 0.85);
scene.add(hemi);
var sun = new T.DirectionalLight(0xffb3cf, 1.05);
sun.position.set(70, 130, 50);
sun.castShadow = false;
sun.shadow.camera.left = -110; sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110; sun.shadow.camera.bottom = -110;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 380;
sun.shadow.bias = -0.0006;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
var rim = new T.DirectionalLight(0x00e0ff, 0.45);
rim.position.set(-80, 40, -60);
scene.add(rim);
var plazaLight = new T.PointLight(0x00e5ff, 1.4, 60, 1.8);
plazaLight.position.set(0, 8, 0);
scene.add(plazaLight);
var plazaLight2 = new T.PointLight(0xff2d95, 1.1, 55, 1.8);
plazaLight2.position.set(26, 7, -26);
scene.add(plazaLight2);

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
})();

var waterMat = new T.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: [
    'uniform float uTime; varying vec2 vUv;',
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

var groundMat = new T.MeshLambertMaterial({ color: 0x0c0f18 });
var roadPlane = new T.Mesh(new T.PlaneGeometry(430, 430), new T.MeshLambertMaterial({ color: 0x0a0c14 }));
roadPlane.rotation.x = -Math.PI / 2;
roadPlane.position.y = 0.02;
roadPlane.receiveShadow = true;
scene.add(roadPlane);
shootables.push(roadPlane);

var slabGeo = new T.BoxGeometry(38, 0.12, 38);
var slabMat = new T.MeshLambertMaterial({ color: 0x171c2c });
var curbMat = new T.MeshBasicMaterial({ color: 0x2a3350 });

function makeWindowTexture(seed) {
  var c = document.createElement('canvas'); c.width = 128; c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#0d1322'; g.fillRect(0, 0, 128, 256);
  var rng = mulberry32(seed);
  var cols = 8, rows = 16, cw = 128 / cols, ch = 256 / rows;
  var pal = ['#ffd98a', '#8fe9ff', '#ff8ad8', '#9affc8', '#ffb37a', '#a9c4ff'];
  for (var r = 0; r < rows; r++) {
    for (var cc = 0; cc < cols; cc++) {
      if (rng() < 0.44) {
        g.globalAlpha = 0.55 + rng() * 0.45;
        g.fillStyle = pal[Math.floor(rng() * pal.length)];
      } else {
        g.globalAlpha = 0.9; g.fillStyle = '#080c18';
      }
      g.fillRect(cc * cw + 2, r * ch + 2, cw - 4, ch - 5);
    }
  }
  g.globalAlpha = 1;
  var tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}
var baseWindowTex = [makeWindowTexture(11), makeWindowTexture(29), makeWindowTexture(53), makeWindowTexture(77)];
var baseBuildingMat = baseWindowTex.map(function (tex) {
  return new T.MeshLambertMaterial({ map: tex, emissive: 0x555577, emissiveMap: tex, emissiveIntensity: 0.7 });
});
var unitBox = new T.BoxGeometry(1, 1, 1);

function addBuilding(cx, cz, w, h, d, colorIdx) {
  var base = baseWindowTex[colorIdx % baseWindowTex.length];
  var tex = base.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 4.2)));
  var mat = new T.MeshLambertMaterial({ map: tex, emissive: 0x555577, emissiveMap: tex, emissiveIntensity: 0.7 });
  var mesh = new T.Mesh(unitBox, mat);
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

function makeTree(x, z) {
  var g = new T.Group();
  var trunk = new T.Mesh(new T.CylinderGeometry(0.16, 0.24, 1.8, 6), new T.MeshLambertMaterial({ color: 0x3a2a22 }));
  trunk.position.y = 0.9 + GROUND_Y;
  var top = new T.Mesh(new T.ConeGeometry(1.25, 2.9, 7), new T.MeshLambertMaterial({ color: 0x14563e, emissive: 0x032015 }));
  top.position.y = 3.1 + GROUND_Y;
  g.add(trunk, top);
  g.position.set(x, 0, z);
  scene.add(g);
}
function makeLamp(x, z) {
  var g = new T.Group();
  var pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 5.2, 6), new T.MeshLambertMaterial({ color: 0x242c42 }));
  pole.position.y = 2.6;
  var bulb = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshBasicMaterial({ color: 0x9ff4ff }));
  bulb.position.y = 5.3;
  g.add(pole, bulb);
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
    var dashMat = new T.MeshBasicMaterial({ color: 0x8fa4c4, transparent: true, opacity: 0.45 });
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
function makeHuman(opt) {
  opt = opt || {};
  var g = new T.Group();
  var topC = opt.top !== undefined ? opt.top : 0x2e6fff;
  var skinC = opt.skin !== undefined ? opt.skin : 0xd8a37c;
  var topMat = new T.MeshLambertMaterial({ color: topC, emissive: new T.Color(topC).multiplyScalar(0.12) });
  var pantsMat = new T.MeshLambertMaterial({ color: opt.pants !== undefined ? opt.pants : 0x161c2c });
  var skinMat = new T.MeshLambertMaterial({ color: skinC });
  var legGeo = new T.BoxGeometry(0.2, 0.8, 0.24);
  var armGeo = new T.BoxGeometry(0.16, 0.64, 0.2);
  function limb(x, y, geo, mat) {
    var p = new T.Group(); p.position.set(x, y, 0);
    var m = new T.Mesh(geo, mat); m.position.y = -geo.parameters.height / 2; m.castShadow = true;
    p.add(m); g.add(p); return p;
  }
  var legL = limb(-0.14, 0.8, legGeo, pantsMat);
  var legR = limb(0.14, 0.8, legGeo, pantsMat);
  var torso = new T.Mesh(new T.BoxGeometry(0.58, 0.7, 0.34), topMat);
  torso.position.y = 1.12; torso.castShadow = true; g.add(torso);
  var head = new T.Mesh(new T.BoxGeometry(0.36, 0.36, 0.36), skinMat);
  head.position.y = 1.66; head.castShadow = true; g.add(head);
  var visor = new T.Mesh(new T.BoxGeometry(0.38, 0.1, 0.06), new T.MeshBasicMaterial({ color: opt.visor !== undefined ? opt.visor : 0x00f0ff }));
  visor.position.set(0, 1.71, 0.19); g.add(visor);
  var armL = limb(-0.4, 1.4, armGeo, topMat);
  var armR = limb(0.4, 1.4, armGeo, topMat);
  return { group: g, legL: legL, legR: legR, armL: armL, armR: armR, torso: torso, head: head, phase: 0 };
}
function animHuman(h, moving, dt, speed) {
  if (!moving) { h.legL.rotation.x *= 0.85; h.legR.rotation.x *= 0.85; h.armL.rotation.x *= 0.85; if (h.armR.userData && h.armR.userData.aim) return; h.armR.rotation.x *= 0.85; return; }
  h.phase += dt * (speed || 8) * 1.1;
  var sw = Math.sin(h.phase) * 0.62;
  h.legL.rotation.x = sw; h.legR.rotation.x = -sw;
  h.armL.rotation.x = -sw * 0.75;
  if (!(h.armR.userData && h.armR.userData.aim)) h.armR.rotation.x = sw * 0.75;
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
var playerObj = makeHuman({ top: 0x00d9ff, pants: 0x10131f, visor: 0xff2d95 });
playerObj.group.userData.entity = { kind: 'player', ref: player };
scene.add(playerObj.group);

var camYaw = 0, camPitch = 0.28;

/* ---------------- 车辆 ---------------- */
var cars = [];
var carNames = ['霓虹 GT', '夜行者', '港口出租', '电光轿跑', '午夜魅影', '蓝焰 RS'];
var carColors = [0x00e5ff, 0xff2d95, 0xffd23f, 0x8b5cff, 0xff7a2f, 0xe8eef8, 0x2c3348, 0x36e08a];
var glassMat = new T.MeshLambertMaterial({ color: 0x0c1626, emissive: 0x0a2233, transparent: true, opacity: 0.92 });
var wheelMat = new T.MeshLambertMaterial({ color: 0x0a0c12 });
var wheelGeo = new T.CylinderGeometry(0.38, 0.38, 0.28, 10);
var lightMat = new T.MeshBasicMaterial({ color: 0xfff2b0 });
var tailMat = new T.MeshBasicMaterial({ color: 0xff2d55 });

function buildCarMesh(colorHex) {
  var g = new T.Group();
  var bodyMat = new T.MeshLambertMaterial({ color: colorHex, emissive: new T.Color(colorHex).multiplyScalar(0.14) });
  var body = new T.Mesh(new T.BoxGeometry(4.2, 0.72, 1.95), bodyMat);
  body.position.y = 0.72; body.castShadow = true; g.add(body);
  var lower = new T.Mesh(new T.BoxGeometry(4.35, 0.3, 2.0), new T.MeshLambertMaterial({ color: 0x0b0e16 }));
  lower.position.y = 0.36; g.add(lower);
  var cabin = new T.Mesh(new T.BoxGeometry(2.0, 0.58, 1.68), glassMat);
  cabin.position.set(-0.25, 1.34, 0); cabin.castShadow = true; g.add(cabin);
  var roof = new T.Mesh(new T.BoxGeometry(1.7, 0.1, 1.5), bodyMat);
  roof.position.set(-0.25, 1.65, 0); g.add(roof);
  for (var i = 0; i < 4; i++) {
    var side = i < 2 ? 1 : -1, front = (i % 2 === 0) ? 1 : -1;
    var w = new T.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(front * 1.38, 0.4, side * 0.95);
    g.add(w);
  }
  for (var l = -1; l <= 1; l += 2) {
    var hl = new T.Mesh(new T.BoxGeometry(0.08, 0.18, 0.42), lightMat);
    hl.position.set(2.12, 0.78, l * 0.62); g.add(hl);
    var tl = new T.Mesh(new T.BoxGeometry(0.08, 0.16, 0.5), tailMat);
    tl.position.set(-2.12, 0.8, l * 0.6); g.add(tl);
  }
  var glow = new T.Mesh(new T.PlaneGeometry(4.6, 2.3), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; g.add(glow);
  return { group: g, body: body, cabin: cabin, bodyMat: bodyMat, glow: glow };
}

function createCar(x, z, yaw, colorHex, name, mode) {
  var m = buildCarMesh(colorHex);
  var c = {
    group: m.group, body: m.body, bodyMat: m.bodyMat, glow: m.glow,
    name: name, color: colorHex, x: x, z: z, yaw: yaw, speed: 0,
    health: 100, mode: mode || 'parked', ai: null, hitCd: 0
  };
  var ent = { kind: 'car', ref: c };
  m.body.userData.entity = ent; m.cabin.userData.entity = ent;
  m.group.position.set(x, 0, z);
  m.group.rotation.y = yaw;
  scene.add(m.group);
  shootables.push(m.group);
  cars.push(c);
  return c;
}

/* 初始车辆：任务车 + 停放车 + 车流 */
var missionCar = createCar(22, 9, 0, 0xffe14a, '霓虹 GT', 'parked');
missionCar.health = 9999;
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
function killPed(p, byCar) {
  if (p.dead) return;
  p.dead = true; p.deadT = 0;
  p.group.rotation.z = Math.PI / 2;
  p.group.position.y = GROUND_Y + 0.35;
  var idx = shootables.indexOf(p.group); if (idx >= 0) shootables.splice(idx, 1);
  addWanted(byCar ? 1 : 2, true);
  toast(byCar ? '撞倒行人！通缉上升' : '民众目击凶案！通缉上升', 1500);
}
function updatePeds(dt, playing) {
  for (var i = peds.length - 1; i >= 0; i--) {
    var p = peds[i];
    if (p.dead) {
      p.deadT += dt;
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
    if (playing && player.inCar && Math.abs(player.inCar.speed) > 4.5) {
      var dx = p.pos.x - player.inCar.x, dz = p.pos.z - player.inCar.z;
      if (dx * dx + dz * dz < 3.2) killPed(p, true);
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
  var h = makeHuman({ top: 0xff3b5c, pants: 0x14101a, skin: 0xc99870, visor: 0xff2d95 });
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
  var h = makeHuman({ top: 0x2f6bff, pants: 0x0c1424, skin: 0xd8a37c, visor: 0xbfe8ff });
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
  e.group.rotation.z = Math.PI / 2;
  e.group.position.y = GROUND_Y + 0.35;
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
    e.group.position.set(e.pos.x, GROUND_Y, e.pos.z);
    e.group.rotation.y = e.yaw;
    if (e.human.armR.userData.aim) { if (moving) { e.human.phase += dt * 11; var s2 = Math.sin(e.human.phase) * 0.5; e.human.legL.rotation.x = s2; e.human.legR.rotation.x = -s2; } }
    else animHuman(e.human, moving, dt, 10);
    // 被玩家车撞
    if (playing && player.inCar && Math.abs(player.inCar.speed) > 4) {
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
  lookId: null, lookX: 0, lookY: 0
};
var state = 'menu';
var clock = new T.Clock();
var gameMinutes = 22 * 60;
var wanted = 0, wantedTimer = 0, crimeCd = 0, hurtT = 0, shakeT = 0;
var allDone = false, missionIndex = 0, missionGap = 0.8, curMission = null;
var markerOn = false, markerPos = { x: 0, z: 0 }, markerGroup = null, markerMats = [];
var rockets = [], explosions = [];
var tracers = [], hitmarkerT = 0;
var quality = 'high';

/* HUD 缓存 */
var ui = {};
['money', 'stars', 'health-fill', 'health-num', 'armor-fill', 'armor-num', 'minimap', 'area', 'clock', 'fps',
 'mission-title', 'mission-obj', 'mission-prog', 'mission-reward', 'weapon-icon', 'weapon-name', 'ammo',
 'ammo-reserve', 'speed-num', 'car-name', 'car-health-fill', 'crosshair', 'hitmarker', 'prompt', 'toast',
 'weapon-bar', 'btn-mute', 'btn-radio', 'btn-pause', 'btn-enter', 'btn-jump', 'btn-fire', 'btn-aim', 'btn-sprint',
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
function showHitmarker() {
  hitmarkerT = 0.14;
  ui.hitmarker.classList.add('show');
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
    damageCar(ent.ref, dmg * 0.55);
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
        if ((car.x - r.pos.x) * (car.x - r.pos.x) + (car.z - r.pos.z) * (car.z - r.pos.z) < 6.5 && r.pos.y < 2.4) { hit = true; break; }
      }
    }
    if (hit) {
      explode(r.pos.clone());
      scene.remove(r.mesh);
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
  c.mode = 'player'; c.speed = 0;
  playerObj.group.visible = false;
  player.vx = player.vz = 0;
  input.joy.x = 0; input.joy.y = 0; input.firing = false;
  sfxEnter();
  toast('已上车 · ' + c.name, 1200);
  syncBody();
  updateHud();
}
function exitCar() {
  var c = player.inCar;
  if (!c) return;
  c.mode = 'parked'; c.speed = 0;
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
  if (c.mode === 'wreck') return;
  c.health -= dmg;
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
  c.bodyMat.color.setHex(0x1a1a1e);
  c.bodyMat.emissive = new T.Color(0x000000);
  c.glow.material.opacity = 0.06;
  explode(new T.Vector3(c.x, 1.2, c.z));
  var idx = shootables.indexOf(c.group); if (idx >= 0) shootables.splice(idx, 1);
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
  // 车流
  for (var i = 0; i < cars.length; i++) {
    var c = cars[i];
    if (c.mode !== 'traffic') continue;
    var spd = c.ai.speed;
    var px = player.inCar ? player.inCar.x : player.pos.x;
    var pz = player.inCar ? player.inCar.z : player.pos.z;
    if (Math.hypot(px - c.x, pz - c.z) < 9) spd *= 0.1;
    if (c.ai.axis === 'z') {
      c.z += c.ai.dir * spd * dt;
      if (c.z > WORLD_LIM + 8) c.z = -WORLD_LIM - 8;
      if (c.z < -WORLD_LIM - 8) c.z = WORLD_LIM + 8;
    } else {
      c.x += c.ai.dir * spd * dt;
      if (c.x > WORLD_LIM + 8) c.x = -WORLD_LIM - 8;
      if (c.x < -WORLD_LIM - 8) c.x = WORLD_LIM + 8;
    }
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = c.yaw;
    // 撞到步行玩家
    if (playing && !player.inCar) {
      var dx = c.x - player.pos.x, dz = c.z - player.pos.z;
      c.hitCd = Math.max(0, (c.hitCd || 0) - dt);
      if (dx * dx + dz * dz < 3.2 && spd > 3 && c.hitCd <= 0) {
        c.hitCd = 1.2;
        damagePlayer(12);
      }
    }
  }
  // 速度表 / 车体状态
  if (player.inCar) {
    var pc = player.inCar;
    pc.group.position.set(pc.x, 0, pc.z);
    pc.group.rotation.y = pc.yaw;
  }
}
function updateDriving(dt) {
  var c = player.inCar;
  if (!c) return;
  var throttle = clamp(input.moveY, -1, 1);
  var steer = clamp(input.moveX, -1, 1);
  if (throttle > 0.05) c.speed += 17 * throttle * dt;
  else if (throttle < -0.05) {
    if (c.speed > 0.4) c.speed -= 36 * dt;
    else c.speed -= 10 * dt;
  } else c.speed *= Math.max(0, 1 - 1.3 * dt);
  if (input.handbrake) c.speed *= Math.max(0, 1 - 3.2 * dt);
  c.speed = clamp(c.speed, -11, 32);
  c.speed *= Math.max(0, 1 - 0.16 * dt);
  var steerK = steer * 2.2 * dt * clamp(Math.abs(c.speed) / 9, 0, 1);
  if (c.speed < 0) steerK = -steerK;
  c.yaw -= steerK;
  var fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  var nx = c.x + fx * c.speed * dt;
  var nz = c.z + fz * c.speed * dt;
  var blocked = circleBlocked(nx + fx * 1.35, nz + fz * 1.35, 1.05) || circleBlocked(nx - fx * 1.35, nz - fz * 1.35, 1.05);
  if (Math.abs(nx) > WORLD_LIM - 1.5 || Math.abs(nz) > WORLD_LIM - 1.5) blocked = true;
  if (blocked) {
    var impact = Math.abs(c.speed);
    if (impact > 5) {
      damageCar(c, impact * 0.9);
      shakeT = Math.max(shakeT, Math.min(0.35, impact * 0.012));
      sfxNoise(0.12, Math.min(0.35, impact * 0.012), 500);
    }
    c.speed = -c.speed * 0.22;
  } else {
    c.x = nx; c.z = nz;
  }
  // 撞人 / 撞敌人
  var abss = Math.abs(c.speed);
  if (abss > 4) {
    for (var p = 0; p < peds.length; p++) {
      var pd = peds[p];
      if (pd.dead) continue;
      var ddx = pd.pos.x - c.x, ddz = pd.pos.z - c.z;
      if (ddx * ddx + ddz * ddz < 3.4) { killPed(pd, true); c.speed *= 0.86; }
    }
    for (var e = 0; e < enemies.length; e++) {
      var en = enemies[e];
      if (en.dead) continue;
      var edx = en.pos.x - c.x, edz = en.pos.z - c.z;
      if (edx * edx + edz * edz < 3.6) { damageEnemy(en, abss * 3.0); c.speed *= 0.9; }
    }
  }
  c.group.position.set(c.x, 0, c.z);
  c.group.rotation.y = c.yaw;
  // 通缉状态下警车？无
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
  player.animT += dt * (run * 1.75 + 0.01);
  var amp = clamp(run / 7, 0, 1) * 0.72;
  var sw = Math.sin(player.animT) * amp;
  playerObj.legL.rotation.x = sw; playerObj.legR.rotation.x = -sw;
  playerObj.armL.rotation.x = -sw * 0.75;
  if (input.aiming || input.firing) { playerObj.armR.userData.aim = true; playerObj.armR.rotation.x = -1.35; }
  else { playerObj.armR.userData.aim = false; playerObj.armR.rotation.x = sw * 0.75; }
  playerObj.group.position.copy(player.pos);
  playerObj.group.rotation.y = player.yaw;
}
function updateCamera(dt, menuMode) {
  if (menuMode) return;
  var target = tv1;
  var dist;
  if (player.inCar) {
    var c = player.inCar;
    target.set(c.x, 1.55, c.z);
    camYaw = angLerp(camYaw, c.yaw + Math.PI, 1 - Math.exp(-3.4 * dt));
    camPitch = lerp(camPitch, 0.24, 1 - Math.exp(-3 * dt));
    dist = 9.4;
  } else {
    target.set(player.pos.x, player.pos.y + 1.45, player.pos.z);
    dist = input.aiming ? 3.7 : 6.4;
  }
  var cp = Math.cos(camPitch);
  var px = target.x + Math.sin(camYaw) * cp * dist;
  var pz = target.z + Math.cos(camYaw) * cp * dist;
  var py = target.y + Math.sin(camPitch) * dist + 0.5;
  if (py < 0.6) py = 0.6;
  var k = 1 - Math.exp(-14 * dt);
  camera.position.x = lerp(camera.position.x, px, k);
  camera.position.y = lerp(camera.position.y, py, k);
  camera.position.z = lerp(camera.position.z, pz, k);
  camera.lookAt(target.x, target.y + 0.25, target.z);
  if (shakeT > 0) {
    shakeT -= dt;
    camera.position.x += rand(-1, 1) * shakeT * 0.6;
    camera.position.y += rand(-1, 1) * shakeT * 0.6;
  }
  var wantFov = input.aiming ? 48 : 62;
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
  ultra: { pr: 2, shadows: true, shadowSize: 2048, fog: 0.0018, rain: true },
  high: { pr: 1.5, shadows: true, shadowSize: 1024, fog: 0.0024, rain: true },
  medium: { pr: 1.15, shadows: false, shadowSize: 512, fog: 0.0031, rain: false },
  low: { pr: 0.85, shadows: false, shadowSize: 512, fog: 0.0042, rain: false }
};
function loadQuality() {
  try {
    var q = localStorage.getItem('neonharbor_quality');
    if (q && QUALITY[q]) return q;
  } catch (e) {}
  return IS_TOUCH ? 'medium' : 'ultra';
}
quality = loadQuality();
function applyQuality() {
  var q = QUALITY[quality] || QUALITY.high;
  renderer.setPixelRatio(Math.min(q.pr, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = q.shadows;
  sun.castShadow = q.shadows;
  if (sun.shadow.mapSize.width !== q.shadowSize) {
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  scene.fog.density = q.fog;
  if (rain) rain.visible = q.rain;
  document.querySelectorAll('.qbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.q === quality); });
  try { localStorage.setItem('neonharbor_quality', quality); } catch (e) {}
  onResize();
}
function onResize() {
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  updateRotateTip();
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
  input.joy.x = 0; input.joy.y = 0;
  input.firing = false; input.fireEdge = false;
  input.aimMouse = false; input.aimTouch = false; input.sprintTouch = false;
  input.jumpEdge = false; input.handbrake = false;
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
$('skip-btn').addEventListener('click', function () { if (state === 'paused') { skipMission(); $('pause').classList.remove('show'); state = 'playing'; requestLock(); syncBody(); } });
$('restart-btn').addEventListener('click', function () { location.reload(); });
$('respawn-btn').addEventListener('click', function () { initAudio(); respawn(); });
document.querySelectorAll('.qbtn').forEach(function (b) {
  b.addEventListener('click', function () { quality = b.dataset.q; applyQuality(); });
});

/* 指针锁定 */
function requestLockSafe() { requestLock(); }
document.addEventListener('pointerlockchange', function () {
  var locked = document.pointerLockElement === canvas;
  if (!locked && state === 'playing' && !IS_TOUCH) pauseGame();
});
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state === 'playing') pauseGame();
});

/* ---------------- 键盘 ---------------- */
window.addEventListener('keydown', function (e) {
  var k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
  if (e.repeat) { return; }
  input.keys[k] = true;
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
  if (state !== 'playing') return;
  if (document.pointerLockElement === canvas || !IS_TOUCH) {
    if (e.deltaY > 0) switchWeapon((player.weapon + 1) % WEAPONS.length);
    else switchWeapon((player.weapon - 1 + WEAPONS.length) % WEAPONS.length);
  }
}, { passive: true });

/* ---------------- 触控：视角 / 摇杆 / 按钮 ---------------- */
canvas.addEventListener('pointerdown', function (e) {
  if (state !== 'playing') return;
  if (e.pointerType === 'mouse') return;
  if (input.lookId !== null) return;
  input.lookId = e.pointerId;
  input.lookX = e.clientX; input.lookY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
}, { passive: true });
canvas.addEventListener('pointermove', function (e) {
  if (e.pointerId === input.lookId && state === 'playing') {
    var dx = e.clientX - input.lookX, dy = e.clientY - input.lookY;
    input.lookX = e.clientX; input.lookY = e.clientY;
    var sens = input.aiming ? 0.0028 : 0.0044;
    camYaw -= dx * sens;
    camPitch = clamp(camPitch + dy * sens * 0.78, -0.25, 0.85);
  }
}, { passive: true });
function endLook(e) { if (e.pointerId === input.lookId) input.lookId = null; }
canvas.addEventListener('pointerup', endLook);
canvas.addEventListener('pointercancel', endLook);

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
bindHold($('btn-aim'), function () { input.aimTouch = true; }, function () { input.aimTouch = false; });
bindHold($('btn-sprint'), function () { input.sprintTouch = true; }, function () { input.sprintTouch = false; });
bindTap($('btn-reload'), function () { if (state === 'playing') startReload(); });
bindTap($('btn-switch'), function () { if (state === 'playing') cycleWeapon(); });
bindTap($('btn-enter'), function () { if (state === 'playing') toggleEnterCar(); });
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
  var mx = clamp(kx + input.joy.x, -1, 1);
  var my = clamp(ky + input.joy.y, -1, 1);
  if (Math.hypot(mx, my) < 0.08) { mx = 0; my = 0; }
  input.moveX = mx; input.moveY = my;
  input.sprint = !!(k['shift'] || input.sprintTouch);
  input.aiming = !player.inCar && !!(input.aimMouse || input.aimTouch || k['c']);
  if (player.inCar) input.jumpEdge = false;
}
function updateAmbient(dt, playing) {
  waterMat.uniforms.uTime.value += dt;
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
  updateCamera(dt, false);
  updateAmbient(dt, true);
  updateMission(dt);
  updateWanted(dt);
  // 受伤暗角
  hurtT = Math.max(0, hurtT - dt);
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
  damageEnemy: damageEnemy, killEnemy: killEnemy, respawn: respawn, die: die, pauseGame: pauseGame, resumeGame: resumeGame,
  get wstates() { return wstates; }, get weapons() { return WEAPONS; }, get camYaw() { return camYaw; }, get camPitch() { return camPitch; },
  scene: scene, camera: camera, renderer: renderer, T: T, water: water, H: { hemi: hemi, sun: sun, rim: rim, plazaLight: plazaLight, plazaLight2: plazaLight2 }
};

})();
