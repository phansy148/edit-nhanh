import { FFmpeg } from './lib/index.js';

/* ============ tiện ích ============ */
const $ = (s) => document.querySelector(s);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
const fmt1 = (s) => (Math.round(s * 10) / 10).toFixed(1) + 's';
let uid = 1;
let toastT;
function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms); }

/* ============ dữ liệu ============ */
const RATIOS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9] };
const FILTERS = {
  none: { n: 'Gốc', ff: '', css: '', gl: [0, 1, 1, 0, 0, 0, 0] },
  bright: { n: 'Sáng rực', ff: 'eq=brightness=0.05:contrast=1.1:saturation=1.3', gl: [0.05, 1.1, 1.3, 0, 0, 0, 0] },
  warm: { n: 'Phim ấm', ff: 'colorbalance=rs=.08:gs=.02:bs=-.08:rm=.05:bm=-.05,eq=contrast=1.05:saturation=1.1', gl: [0, 1.05, 1.1, 0.05, 0.015, -0.05, 0] },
  cool: { n: 'Lạnh', ff: 'colorbalance=rs=-.06:bs=.1:bm=.05,eq=contrast=1.05:saturation=1.05', gl: [0, 1.05, 1.05, -0.04, 0, 0.07, 0] },
  bw: { n: 'Đen trắng', ff: 'hue=s=0,eq=contrast=1.15', gl: [0, 1.15, 0, 0, 0, 0, 0] },
  retro: { n: 'Cổ điển', ff: 'eq=contrast=0.95:saturation=0.8:brightness=0.03,colorbalance=rm=.06:bm=-.06,vignette=PI/5', gl: [0.03, 0.95, 0.8, 0.04, 0, -0.04, 0.45] },
  cine: { n: 'Điện ảnh', ff: 'eq=contrast=1.15:saturation=0.9,colorbalance=bs=.05:rh=.03', gl: [0, 1.15, 0.9, 0.02, 0, 0.04, 0] },
  vivid: { n: 'Rực rỡ', ff: 'eq=saturation=1.6:contrast=1.08', gl: [0, 1.08, 1.6, 0, 0, 0, 0] },
};
const LUTS = [
  ['luts/l6.cube', 'Flycam D-Log M · DJI Air 3/3S → Rec709'],
  ['luts/l1.cube', 'Chân dung 1 · Kodak Portra 160'],
  ['luts/l2.cube', 'Chân dung hoa lá 2 · Fuji Astia 100F'],
  ['luts/l3.cube', 'Cưới hỏi 1 · Kodak Portra 400 (da ấm)'],
  ['luts/l4.cube', 'Cưới hỏi 2 · Fuji Pro 400H (pastel)'],
  ['luts/l5.cube', 'Cưới hỏi 3 · Sedona (ấm điện ảnh)'],
  ['luts/l7.cube', 'Phong cảnh 3 · Fuji Velvia 50'],
  ['luts/l8.cube', 'Sản phẩm 1 · Fuji Provia 100F'],
  ['luts/l9.cube', 'Sản phẩm 2 · Kodak Ektar 100'],
  ['luts/l10.cube', 'Sản phẩm 3 · Aspen (tương phản mạnh)'],
];
// id (số) trùng với trId trong shader; ff = tên của bộ lọc xfade
const TRANS = {
  none: { n: 'Không', id: 0, ff: '' },
  fade: { n: 'Mờ dần', id: 1, ff: 'fade' },
  fadeblack: { n: 'Qua đen', id: 2, ff: 'fadeblack' },
  fadewhite: { n: 'Qua trắng', id: 3, ff: 'fadewhite' },
  wipeleft: { n: 'Quét trái', id: 4, ff: 'wipeleft' },
  wiperight: { n: 'Quét phải', id: 5, ff: 'wiperight' },
  slideleft: { n: 'Trượt trái', id: 6, ff: 'slideleft' },
  slideup: { n: 'Trượt lên', id: 7, ff: 'slideup' },
  circleopen: { n: 'Vòng tròn', id: 8, ff: 'circleopen' },
  pixelize: { n: 'Khối vuông', id: 9, ff: 'pixelize' },
};
const MIXSET = ['fade', 'slideleft', 'circleopen', 'wipeleft', 'slideup', 'fadeblack', 'pixelize', 'wiperight'];
const EMOJI = '😀😂😍😎🥳😭🔥✨❤️💯👍👏🙌💪🎉🎬📸🌟⭐🌈☀️🌙⛰️🏍️🚗✈️🌊🌸🍀🍜☕🍻🎵🎶📍🏁⚡💥💫🎈🎁👑🐶🐱🦋🌴🏕️🌅🚩'.match(/\p{Extended_Pictographic}(️)?(‍\p{Extended_Pictographic}(️)?)*/gu) || [];
const SFX_DEF = [['whoosh', 'Vút'], ['pop', 'Bốp'], ['ting', 'Ting'], ['boom', 'Bùm'], ['click', 'Tách'], ['shutter', 'Chụp ảnh'], ['riser', 'Lên dần'], ['coin', 'Xu'], ['kick', 'Trống']];
const KFP = {
  off: ['Tắt', null],
  in: ['Zoom vào', { z0: 1, x0: 0, y0: 0, z1: 1.4, x1: 0, y1: 0 }],
  out: ['Zoom ra', { z0: 1.4, x0: 0, y0: 0, z1: 1, x1: 0, y1: 0 }],
  left: ['Lia trái', { z0: 1.25, x0: 8, y0: 0, z1: 1.25, x1: -8, y1: 0 }],
  right: ['Lia phải', { z0: 1.25, x0: -8, y0: 0, z1: 1.25, x1: 8, y1: 0 }],
  up: ['Lia lên', { z0: 1.25, x0: 0, y0: 8, z1: 1.25, x1: 0, y1: -8 }],
};

const S = {
  clips: [], pool: [], texts: [], stickers: [], sfx: [], music: null,
  filter: 'none', lut: null, ratio: '9:16', quality: '720', fit: 'fill',
  sel: -1, selText: -1, selSt: -1, tab: 'clip',
  T: 0, playing: false, stopAt: null, out: null, ac: null, auto: null, log: '',
};
const undoStack = [];
const copyClip = (c) => ({ ...c, tr: c.tr ? { ...c.tr } : null, kf: c.kf ? { ...c.kf } : null });
function snap() { undoStack.push({ clips: S.clips.map(copyClip), texts: S.texts.map((t) => ({ ...t })), stickers: S.stickers.map((t) => ({ ...t })), sfx: S.sfx.map((t) => ({ ...t })), sel: S.sel }); if (undoStack.length > 40) undoStack.shift(); }
function undo() {
  const s = undoStack.pop(); if (!s) return toast('Không còn gì để hoàn tác');
  S.clips = s.clips; S.texts = s.texts; S.stickers = s.stickers; S.sfx = s.sfx; S.selText = -1; S.selSt = -1;
  selectClip(Math.min(s.sel, S.clips.length - 1), false); toast('Đã hoàn tác');
}
const clipLen = (c) => (c.out - c.in) / c.speed;
// Bố cục timeline: clip i bắt đầu ở start, kéo dài len, chuyển cảnh sang clip kế dài d (hai clip chồng lên nhau d giây)
function layout() {
  const out = []; let st = 0; const n = S.clips.length;
  for (let i = 0; i < n; i++) {
    const c = S.clips[i]; const len = clipLen(c); const nx = S.clips[i + 1];
    const d = c.tr && nx ? Math.max(0, Math.min(c.tr.dur, len * 0.5, clipLen(nx) * 0.5)) : 0;
    out.push({ start: st, len, d }); st += len - d;
  }
  return out;
}
const totalOf = (lay) => (lay.length ? lay[lay.length - 1].start + lay[lay.length - 1].len : 0);
const total = () => totalOf(layout());
const dims = () => {
  const [a, b] = RATIOS[S.ratio]; const base = S.quality === '1080' ? 1080 : S.quality === '480' ? 480 : 720;
  let W, H;
  if (a >= b) { H = base; W = Math.round((H * a) / b); } else { W = base; H = Math.round((W * b) / a); }
  return { W: W - (W % 2), H: H - (H % 2) };
};
function stateAt(lay, T) {
  const n = lay.length; if (!n) return null;
  T = clamp(T, 0, Math.max(0, totalOf(lay) - 0.001));
  let k = 0; for (let i = 0; i < n; i++) if (lay[i].start <= T + 1e-6) k = i;
  let a = k, b = -1, p = 0;
  if (k > 0) { const pv = lay[k - 1]; if (pv.d > 0 && T < pv.start + pv.len) { a = k - 1; b = k; p = clamp((T - lay[k].start) / pv.d, 0, 1); } }
  return { k, a, b, p, T };
}

/* ============ nhập video ============ */
const V = [$('#vA'), $('#vB')];
const stage = $('#stage'); const tv = $('#tv'); const gv = $('#gv');
function loadMeta(url) {
  return new Promise((res, rej) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url;
    v.onloadedmetadata = () => {
      const out = { dur: v.duration, w: v.videoWidth, h: v.videoHeight };
      let tries = 0;
      const draw = () => {
        try {
          const c = document.createElement('canvas'); const k = 160 / Math.max(1, v.videoWidth); c.width = 160; c.height = Math.max(1, Math.round(v.videoHeight * k));
          const g = c.getContext('2d'); g.drawImage(v, 0, 0, c.width, c.height);
          const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 64) { s += d[i] + d[i + 1] + d[i + 2]; n++; }
          if (s / n < 12 && tries < 3) { tries++; try { v.currentTime = Math.min((v.duration || 1) * 0.9, 0.4 + tries * 1.1); return; } catch (_) {} } // khung đen: thử lại ở thời điểm khác
          out.thumb = c.toDataURL('image/jpeg', 0.6);
        } catch (_) { out.thumb = ''; }
        res(out);
      };
      v.onseeked = () => setTimeout(draw, 200); v.onerror = () => res(out);
      try { v.currentTime = Math.min(0.2, (v.duration || 1) / 4); } catch (_) { draw(); }
    };
    v.onerror = () => rej(new Error('Không đọc được video'));
  });
}
async function addFiles(files) {
  const list = [...files].filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));
  if (!list.length) return toast('Chưa chọn video nào');
  snap(); let ok = 0;
  for (const f of list) {
    try {
      if (f.size > 700 * 1024 * 1024) toast('File ' + f.name + ' rất lớn, có thể hết bộ nhớ khi xuất', 4000);
      const url = URL.createObjectURL(f); const m = await loadMeta(url);
      if (!isFinite(m.dur) || m.dur <= 0) throw new Error('lỗi');
      const src = { id: uid++, file: f, url, name: f.name, dur: m.dur, w: m.w || 1920, h: m.h || 1080, thumb: m.thumb || '' };
      S.pool.push(src);
      S.clips.push({ id: uid++, src, in: 0, out: m.dur, speed: 1, vol: 1, tr: null, kf: null }); ok++;
    } catch (e) { toast('Không mở được ' + f.name); }
  }
  if (ok) { selectClip(S.clips.length - 1, true); toast('Đã thêm ' + ok + ' video'); }
}

/* ============ WebGL: xem trước LUT, bộ lọc, chuyển cảnh, keyframe ============ */
const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D tA,tB,tL;
uniform vec2 fA,fB;
uniform vec4 kA,kB;
uniform float fitMode,prog,trId,hasB,lutOn;
uniform vec4 lutP,fp;
uniform vec3 dmin,dmax,lift;
vec3 sv(sampler2D t,vec2 uv,vec2 f,vec4 k){
  vec2 q1=(uv-.5)/k.x+k.yz;
  vec2 q=(q1-.5)*f+.5;
  vec3 c=texture2D(t,clamp(q,0.,1.)).rgb;
  if(fitMode>.5&&(q.x<0.||q.x>1.||q.y<0.||q.y>1.))c=vec3(0.);
  return c;
}
vec3 A(vec2 uv){return sv(tA,uv,fA,kA);}
vec3 B(vec2 uv){return sv(tB,uv,fB,kB);}
vec3 trans(vec2 uv){
  float p=prog;
  if(trId<1.5)return mix(A(uv),B(uv),p);
  if(trId<2.5){return p<.5?A(uv)*(1.-2.*p):B(uv)*(2.*p-1.);}
  if(trId<3.5){return p<.5?mix(A(uv),vec3(1.),2.*p):mix(vec3(1.),B(uv),2.*p-1.);}
  if(trId<4.5){return uv.x>1.-p?B(uv):A(uv);}
  if(trId<5.5){return uv.x<p?B(uv):A(uv);}
  if(trId<6.5){return (uv.x+p<1.)?A(uv+vec2(p,0.)):B(uv+vec2(p-1.,0.));}
  if(trId<7.5){return (uv.y+p<1.)?A(uv+vec2(0.,p)):B(uv+vec2(0.,p-1.));}
  if(trId<8.5){float d=length(uv-.5)/.7071;return d<p?B(uv):A(uv);}
  float d=min(p,1.-p);float n=mix(1000.,10.,clamp(d*2.,0.,1.));
  vec2 u=floor(uv*n)/n+.5/n;
  return mix(A(u),B(u),p);
}
vec3 lut(vec3 c){
  c=clamp((c-dmin)/(dmax-dmin),0.,1.);
  float N=lutP.x;float tx=lutP.y;vec2 tex=lutP.zw;
  float b=c.b*(N-1.);float b0=floor(b);float b1=min(b0+1.,N-1.);float f=b-b0;
  vec2 rg=c.rg*(N-1.)+.5;
  vec2 o0=vec2(mod(b0,tx),floor(b0/tx))*N+rg;
  vec2 o1=vec2(mod(b1,tx),floor(b1/tx))*N+rg;
  return mix(texture2D(tL,o0/tex).rgb,texture2D(tL,o1/tex).rgb,f);
}
void main(){
  vec2 uv=vUv;
  vec3 col=hasB<.5?A(uv):trans(uv);
  if(lutOn>.5)col=lut(col);
  col=(col-.5)*fp.y+.5+fp.x;
  float g=dot(col,vec3(.299,.587,.114));
  col=mix(vec3(g),col,fp.z)+lift;
  col*=1.-fp.w*smoothstep(.35,.95,length(uv-.5)*1.5);
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
let gl = null, g2d = null; const glU = {}; const texV = [null, null]; let texL = null; let lutShown = null; const upKey = ['', '']; const upC = [null, null];
function initGL() {
  try { gl = gv.getContext('webgl', { antialias: false, alpha: false }) || gv.getContext('experimental-webgl'); } catch (_) { gl = null; }
  if (!gl) { g2d = gv.getContext('2d'); return; }
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['tA', 'tB', 'tL', 'fA', 'fB', 'kA', 'kB', 'fitMode', 'prog', 'trId', 'hasB', 'lutOn', 'lutP', 'fp', 'dmin', 'dmax', 'lift']) glU[n] = gl.getUniformLocation(pr, n);
    const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return t; };
    for (let e = 0; e < 2; e++) { gl.activeTexture(gl.TEXTURE0 + e); texV[e] = mk(); }
    gl.activeTexture(gl.TEXTURE2); texL = mk();
    gl.uniform1i(glU.tL, 2);
  } catch (e) { console.warn('WebGL lỗi, dùng canvas 2D', e); gl = null; g2d = null; try { const c2 = document.createElement('canvas'); gv.replaceWith(c2); c2.id = 'gv'; g2d = c2.getContext('2d'); } catch (_) {} }
}
function parseCube(txt) {
  let N = 0, dmin = [0, 0, 0], dmax = [1, 1, 1]; const vals = [];
  for (const raw of txt.split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l[0] === '#') continue; const u = l.toUpperCase();
    if (u.startsWith('LUT_3D_SIZE')) N = parseInt(l.split(/\s+/)[1], 10);
    else if (u.startsWith('LUT_1D_SIZE')) return null;
    else if (u.startsWith('DOMAIN_MIN')) dmin = l.split(/\s+/).slice(1, 4).map(Number);
    else if (u.startsWith('DOMAIN_MAX')) dmax = l.split(/\s+/).slice(1, 4).map(Number);
    else if (/^[-+0-9.]/.test(l)) { const p = l.split(/\s+/); vals.push(+p[0], +p[1], +p[2]); }
  }
  if (!N || vals.length < N * N * N * 3) return null;
  const tilesX = Math.ceil(Math.sqrt(N)); const rows = Math.ceil(N / tilesX); const w = tilesX * N, h = rows * N; const data = new Uint8Array(w * h * 4);
  for (let b = 0; b < N; b++) {
    const tx = b % tilesX, ty = Math.floor(b / tilesX);
    for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      const si = ((b * N + g) * N + r) * 3; const di = ((ty * N + g) * w + tx * N + r) * 4;
      data[di] = Math.round(clamp(vals[si], 0, 1) * 255); data[di + 1] = Math.round(clamp(vals[si + 1], 0, 1) * 255); data[di + 2] = Math.round(clamp(vals[si + 2], 0, 1) * 255); data[di + 3] = 255;
    }
  }
  return { N, tilesX, w, h, data, dmin, dmax };
}
function fitVec(src, sa, fit) {
  const va = src.w / src.h;
  if (!fit) return va > sa ? [sa / va, 1] : [1, va / sa];
  return va > sa ? [1, va / sa] : [sa / va, 1];
}
function kfAt(c, p) {
  if (!c || !c.kf) return [1, 0.5, 0.5, 0];
  const k = c.kf; const z = lerp(k.z0, k.z1, p);
  const cx = clamp(0.5 + lerp(k.x0, k.x1, p) / 100, 0.5 / z, 1 - 0.5 / z), cy = clamp(0.5 + lerp(k.y0, k.y1, p) / 100, 0.5 / z, 1 - 0.5 / z);
  return [z, cx, cy, 0];
}
function drawFrame(st, lay) {
  const cw = gv.width, ch = gv.height; if (!cw || !ch) return;
  if (!gl) { draw2d(st, lay); return; }
  gl.viewport(0, 0, cw, ch);
  if (!st) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  for (let e = 0; e < 2; e++) {
    const v = V[e]; if (!v._cid || v.readyState < 2 || v.seeking) continue;
    const key = v._sid + '|' + v.currentTime;
    if (upKey[e] === key) continue;
    gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(gl.TEXTURE_2D, texV[e]);
    try {
      // thu nhỏ khung 4K về tối đa 720px rồi mới đẩy vào GPU: nhẹ hơn nhiều trên điện thoại
      const vw = v.videoWidth || 1, vh = v.videoHeight || 1, k = Math.min(1, 720 / Math.max(vw, vh));
      const w = Math.max(2, Math.round(vw * k)), h = Math.max(2, Math.round(vh * k));
      const c = upC[e] || (upC[e] = document.createElement('canvas'));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      c.getContext('2d').drawImage(v, 0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); upKey[e] = key;
    } catch (_) {}
  }
  if (S.lut) {
    if (!S.lut.gl) S.lut.gl = parseCube(S.lut.text) || { bad: true };
    if (lutShown !== S.lut && !S.lut.gl.bad) {
      const L = S.lut.gl; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texL);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, L.w, L.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, L.data); lutShown = S.lut;
    }
  }
  const ca = S.clips[st.a], cb = st.b >= 0 ? S.clips[st.b] : null; const sa = cw / ch;
  const pa = clamp((st.T - lay[st.a].start) / Math.max(0.01, lay[st.a].len), 0, 1);
  const pb = cb ? clamp((st.T - lay[st.b].start) / Math.max(0.01, lay[st.b].len), 0, 1) : 0;
  const fit = S.fit === 'fit';
  gl.uniform1i(glU.tA, st.a % 2); gl.uniform1i(glU.tB, cb ? st.b % 2 : (st.a + 1) % 2);
  gl.uniform2fv(glU.fA, fitVec(ca.src, sa, fit)); gl.uniform2fv(glU.fB, fitVec((cb || ca).src, sa, fit));
  gl.uniform4fv(glU.kA, kfAt(ca, pa)); gl.uniform4fv(glU.kB, kfAt(cb, pb));
  gl.uniform1f(glU.fitMode, fit ? 1 : 0); gl.uniform1f(glU.prog, st.p); gl.uniform1f(glU.hasB, cb ? 1 : 0);
  gl.uniform1f(glU.trId, cb ? (TRANS[ca.tr ? ca.tr.type : 'fade'] || TRANS.fade).id : 0);
  const L = S.lut && S.lut.gl && !S.lut.gl.bad ? S.lut.gl : null;
  gl.uniform1f(glU.lutOn, L && lutShown === S.lut ? 1 : 0);
  if (L) { gl.uniform4f(glU.lutP, L.N, L.tilesX, L.w, L.h); gl.uniform3fv(glU.dmin, L.dmin); gl.uniform3fv(glU.dmax, L.dmax); } else { gl.uniform4f(glU.lutP, 2, 2, 4, 4); gl.uniform3f(glU.dmin, 0, 0, 0); gl.uniform3f(glU.dmax, 1, 1, 1); }
  const g = (FILTERS[S.filter] || FILTERS.none).gl;
  gl.uniform4f(glU.fp, g[0], g[1], g[2], g[6]); gl.uniform3f(glU.lift, g[3], g[4], g[5]);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function draw2d(st, lay) {
  const g = g2d || gv.getContext('2d'); if (!g) return; const cw = gv.width, ch = gv.height;
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); if (!st) return;
  const one = (e, idx, alpha) => {
    const v = V[e]; if (!v._cid || v.readyState < 2) return; const src = S.clips[idx].src; const va = src.w / src.h, sa = cw / ch; let w, h;
    if ((va > sa) !== (S.fit === 'fit')) { h = ch; w = ch * va; } else { w = cw; h = cw / va; }
    g.globalAlpha = alpha; try { g.drawImage(v, (cw - w) / 2, (ch - h) / 2, w, h); } catch (_) {}
  };
  one(st.a % 2, st.a, 1); if (st.b >= 0) one(st.b % 2, st.b, st.p); g.globalAlpha = 1;
}

/* ============ sticker + chữ (dùng cho cả xem trước và xuất) ============ */
function drawText(ctx, t, W, H) {
  const fs = Math.max(8, Math.round((W * t.size) / 100));
  ctx.font = '800 ' + fs + 'px "Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
  const maxW = W * 0.88; const lines = [];
  for (const para of String(t.text).split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/)) { const tr = cur ? cur + ' ' + w : w; if (ctx.measureText(tr).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tr; }
    lines.push(cur);
  }
  const lh = fs * 1.25; const th = lines.length * lh;
  const y0 = t.pos === 'top' ? H * 0.1 : t.pos === 'mid' ? (H - th) / 2 : H * 0.9 - th;
  ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = fs * 0.16; ctx.fillStyle = t.color;
  lines.forEach((ln, i) => { const y = y0 + i * lh; ctx.strokeText(ln, W / 2, y); ctx.fillText(ln, W / 2, y); });
}
function drawSticker(ctx, s, W, H, sel) {
  const px = (W * s.size) / 100; ctx.save(); ctx.translate((W * s.x) / 100, (H * s.y) / 100); ctx.rotate((s.rot * Math.PI) / 180);
  let hh = px;
  if (s.kind === 'emoji') { ctx.font = Math.round(px * 0.9) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.ch, 0, 0); }
  else if (s.img) { const r = (s.img.naturalHeight / s.img.naturalWidth) || 1; hh = px * r; ctx.drawImage(s.img, -px / 2, -hh / 2, px, hh); }
  if (sel) { ctx.strokeStyle = '#22d3ee'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeRect(-px / 2, -hh / 2, px, hh); }
  ctx.restore();
}
function drawOverlay(T) {
  const ctx = tv.getContext('2d'); ctx.clearRect(0, 0, tv.width, tv.height); if (!S.clips.length) return;
  for (const s of S.stickers) { const sel = S.tab === 'sticker' && S.stickers[S.selSt] === s; if ((T >= s.start && T <= s.end) || sel) drawSticker(ctx, s, tv.width, tv.height, sel); }
  for (const t of S.texts) if (T >= t.start && T <= t.end) drawText(ctx, t, tv.width, tv.height);
}
async function canvasPng(W, H, fn) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; fn(cv.getContext('2d'));
  const b = await new Promise((r) => cv.toBlob(r, 'image/png')); return new Uint8Array(await b.arrayBuffer());
}

/* ============ hiệu ứng âm thanh tự tạo ============ */
const SR = 44100;
function synth(key) {
  const rnd = () => Math.random() * 2 - 1; const mk = (d, fn) => { const n = Math.floor(d * SR); const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = fn(i / SR, i / n); return a; };
  let a; let ph = 0, y = 0;
  switch (key) {
    case 'whoosh': a = mk(0.8, (t, u) => { const e = Math.pow(Math.sin(Math.PI * u), 1.6); y += (0.02 + 0.55 * e) * (rnd() - y); return y * e * 3; }); break;
    case 'pop': a = mk(0.18, (t) => { ph += (2 * Math.PI * (110 + 320 * Math.exp(-t * 45))) / SR; return Math.sin(ph) * Math.exp(-t * 22); }); break;
    case 'ting': a = mk(0.9, (t) => (Math.sin(2 * Math.PI * 1760 * t) + 0.5 * Math.sin(2 * Math.PI * 2637 * t) + 0.25 * Math.sin(2 * Math.PI * 3520 * t)) * Math.exp(-t * 6)); break;
    case 'boom': a = mk(1.2, (t) => { ph += (2 * Math.PI * (35 + 70 * Math.exp(-t * 6))) / SR; y += 0.05 * (rnd() - y); return (Math.sin(ph) * 1.0 + y * 1.5 * Math.exp(-t * 9)) * Math.exp(-t * 3); }); break;
    case 'click': a = mk(0.06, (t) => rnd() * Math.exp(-t * 90)); break;
    case 'shutter': a = mk(0.22, (t) => { const e = Math.exp(-((t % 0.1) * 70)) * (t < 0.2 ? 1 : 0); y += 0.5 * (rnd() - y); return (rnd() - y * 0.5) * e; }); break;
    case 'riser': a = mk(1.5, (t, u) => { ph += (2 * Math.PI * (200 + 1000 * u * u)) / SR; y += (0.05 + 0.4 * u) * (rnd() - y); return (Math.sin(ph) * 0.5 + y) * u * u; }); break;
    case 'coin': a = mk(0.55, (t) => { const f = t < 0.08 ? 988 : 1319; return Math.sin(2 * Math.PI * f * t) * Math.exp(-(t < 0.08 ? 0 : t - 0.08) * 9) * (t < 0.01 ? t / 0.01 : 1); }); break;
    default: a = mk(0.4, (t) => { ph += (2 * Math.PI * (45 + 120 * Math.exp(-t * 28))) / SR; return Math.sin(ph) * Math.exp(-t * 9); }); break;
  }
  let pk = 0; for (let i = 0; i < a.length; i++) pk = Math.max(pk, Math.abs(a[i])); const k = pk ? 0.9 / pk : 1; for (let i = 0; i < a.length; i++) a[i] *= k;
  const f = Math.min(a.length, 200); for (let i = 0; i < f; i++) a[a.length - 1 - i] *= i / f; // tránh tiếng tạch ở cuối
  return a;
}
function wavBytes(f32) {
  const n = f32.length; const b = new ArrayBuffer(44 + n * 2); const d = new DataView(b); const w = (o, s) => { for (let i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, SR, true); d.setUint32(28, SR * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.round(clamp(f32[i], -1, 1) * 32767), true);
  return new Uint8Array(b);
}
const sfxCache = {};
function sfxBuffer(it) {
  if (it.buf) return it.buf; if (!S.ac) return null;
  if (!it.key) return null;
  if (!sfxCache[it.key]) { const f = synth(it.key); const ab = S.ac.createBuffer(1, f.length, SR); ab.copyToChannel(f, 0); sfxCache[it.key] = ab; }
  return sfxCache[it.key];
}
function playSfx(it) {
  if (!S.ac) return; const b = sfxBuffer(it); if (!b) return;
  const src = S.ac.createBufferSource(); src.buffer = b; const g = S.ac.createGain(); g.gain.value = it.vol; src.connect(g); g.connect(S.ac.destination); src.start();
}
function silentWav() { return URL.createObjectURL(new Blob([wavBytes(new Float32Array(2000))], { type: 'audio/wav' })); }
let unlocked = false;
function unlock() {
  if (!S.ac) { try { S.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  if (S.ac && S.ac.state === 'suspended') S.ac.resume().catch(() => {});
  if (unlocked) return; unlocked = true;
  const w = silentWav();
  for (const v of V) { if (!v.getAttribute('src')) { v.src = w; v._sid = -1; } v.play().then(() => { if (!S.playing) v.pause(); }).catch(() => {}); }
}
document.addEventListener('pointerdown', unlock, { passive: true });

/* ============ trình phát (đồng hồ chung S.T, hai video luân phiên) ============ */
let aud = null; let lastT = 0; let lastTs = 0; let stallMs = 0; let uiMs = 0;
function curClip() { return S.clips[S.sel]; }
function setupEl(v, idx, lay, T, audible) {
  const c = S.clips[idx], L = lay[idx]; v._act = performance.now();
  const tgt = c.in + clamp((T - L.start) * c.speed, 0, Math.max(0, c.out - c.in - 0.001));
  if (v._cid !== c.id) {
    if (v._sid !== c.src.id) { v.src = c.src.url; v._sid = c.src.id; }
    v._cid = c.id; v._sk = tgt; v._skAt = performance.now();
    try { v.currentTime = tgt; } catch (_) {}
  }
  if (v.playbackRate !== c.speed) v.playbackRate = c.speed;
  v.muted = !audible || c.vol <= 0; v.volume = Math.min(1, c.vol);
  if (S.playing) {
    if (Math.abs(v.currentTime - tgt) > 0.5 && performance.now() - v._skAt > 500) { v._skAt = performance.now(); try { v.currentTime = tgt; } catch (_) {} }
    if (v.paused && !v.ended) v.play().catch(() => {});
  } else {
    if (!v.paused) v.pause();
    if (Math.abs((v._sk ?? -1) - tgt) > 0.03) { v._sk = tgt; try { v.currentTime = tgt; } catch (_) {} }
  }
}
function syncElements(st, lay) {
  if (!st) { V.forEach((v) => { if (!v.paused) v.pause(); }); return []; }
  const want = st.b >= 0 ? [st.a, st.b] : [st.a]; const act = [];
  const audIdx = st.b >= 0 && st.p >= 0.5 ? st.b : st.a;
  for (const idx of want) { const v = V[idx % 2]; setupEl(v, idx, lay, st.T, idx === audIdx); act.push(v); }
  if (st.b < 0) {
    const nx = st.a + 1; const v = V[nx % 2];
    if (nx < S.clips.length && lay[nx].start - st.T < 4) { // nạp trước clip kế để chuyển cảnh không bị khựng
      const c = S.clips[nx];
      if (v._cid !== c.id) { if (v._sid !== c.src.id) { v.src = c.src.url; v._sid = c.src.id; } v._cid = c.id; v._sk = c.in; v._skAt = performance.now(); try { v.currentTime = c.in; } catch (_) {} }
      const priming = v._pr === c.id && performance.now() - v._prAt < 500;
      if (!v.paused && !priming) v.pause(); v.muted = true;
      if (S.playing && v._pr !== c.id && lay[nx].start - st.T < 2.5 && v.readyState >= 1) { // "làm nóng" clip kế: chạy nhẹ 0,25s rồi tua lại, để lúc chuyển không bị đứng hình
        const t0 = performance.now(); v._pr = c.id; v._prAt = t0;
        v.play().then(() => setTimeout(() => { if (v._cid === c.id && (v._act || 0) < t0) { v.pause(); v._sk = c.in; try { v.currentTime = c.in; } catch (_) {} } }, 250)).catch(() => {});
      }
    } else if (!v.paused) v.pause();
  }
  return act;
}
function syncMusic(playing) {
  const m = S.music;
  if (!m) { if (aud) { aud.pause(); aud = null; } return; }
  if (!aud || aud._m !== m) { if (aud) aud.pause(); aud = new Audio(); aud.src = m.url; aud.loop = true; aud._m = m; }
  aud.volume = clamp(m.vol, 0, 1);
  if (playing) {
    const want = (m.offset + S.T) % Math.max(1, m.dur || 1e6);
    if (aud.paused) { try { aud.currentTime = want; } catch (_) {} aud.play().catch(() => {}); }
    else if (Math.abs(aud.currentTime - want) > 0.4 && Math.abs(aud.currentTime - want) < (m.dur || 1e6) - 0.4) { try { aud.currentTime = want; } catch (_) {} }
  } else if (!aud.paused) aud.pause();
}
function startPlay() {
  if (!S.clips.length) return; unlock(); const tot = total();
  if (S.T >= tot - 0.05 && S.stopAt == null) S.T = 0;
  S.playing = true; lastT = S.T; stallMs = 0; $('#bPlay').textContent = '❚❚';
  const lay = layout(); syncElements(stateAt(lay, S.T), lay); syncMusic(true);
}
function stopPlay() {
  S.playing = false; S.stopAt = null; $('#bPlay').textContent = '▶';
  V.forEach((v) => { v._sk = -1; if (!v.paused) v.pause(); }); syncMusic(false);
  if (['clip', 'trans', 'kf'].includes(S.tab)) render();
}
function togglePlay() { if (S.playing) stopPlay(); else startPlay(); }
function updateSel(st) {
  if (!st) return; const k = st.k;
  if (k !== S.sel) { S.sel = k; if (!S.playing && ['clip', 'trans', 'kf'].includes(S.tab)) render(); else renderStrip(); } // đang phát thì chỉ vẽ lại dải clip, không dựng lại cả bảng
}
function setSeekUI() {
  const lay = layout(); const tot = totalOf(lay);
  $('#tcode').textContent = fmt(S.T) + ' / ' + fmt(tot);
  if (document.activeElement !== $('#seek')) $('#seek').value = String(tot ? Math.round((S.T / tot) * 1000) : 0);
}
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, Math.max(0, (now - (lastTs || now)) / 1000)); lastTs = now;
  const lay = layout(); const tot = totalOf(lay);
  if (S.T > tot) S.T = tot;
  let st = stateAt(lay, S.T);
  if (S.playing && st) {
    const act = syncElements(st, lay);
    const stalled = act.some((v) => v.seeking || v.readyState < 2);
    if (stalled) stallMs += dt * 1000; else stallMs = 0;
    if (!stalled || stallMs > 4000) {
      S.T += dt;
      const end = S.stopAt != null ? Math.min(S.stopAt, tot) : tot;
      if (S.T >= end) { S.T = end; stopPlay(); }
      for (const it of S.sfx) if (it.at > lastT && it.at <= S.T && S.T - lastT < 0.5) playSfx(it);
    }
    lastT = S.T; st = stateAt(lay, S.T); syncMusic(S.playing);
  } else { syncElements(st, lay); }
  updateSel(st);
  drawFrame(st, lay); drawOverlay(S.T);
  if (now - uiMs > 100) { uiMs = now; setSeekUI(); }
}

/* ============ bố cục khung xem ============ */
function layoutStage() {
  const [a, b] = RATIOS[S.ratio]; const big = document.body.classList.contains('big');
  const maxH = big ? window.innerHeight - 120 : Math.round(window.innerHeight * 0.3); const maxW = big ? window.innerWidth : Math.round(window.innerWidth * 0.5);
  let h = maxH, w = (h * a) / b; if (w > maxW) { w = maxW; h = (w * b) / a; }
  stage.style.width = Math.round(w) + 'px'; stage.style.height = Math.round(h) + 'px';
  const dpr = Math.min(2, window.devicePixelRatio || 1); const cw = Math.round(w * dpr), chh = Math.round(h * dpr);
  const g = $('#gv'); g.width = cw; g.height = chh; tv.width = cw; tv.height = chh;
  $('#bBig').textContent = big ? '⤡ Thu nhỏ' : '⤢ Phóng to';
}
function selectClip(i, jump) {
  S.sel = S.clips.length ? clamp(i, 0, S.clips.length - 1) : -1; $('#empty').hidden = !!S.clips.length;
  if (S.sel >= 0 && jump) { const lay = layout(); S.T = Math.min(lay[S.sel].start + (S.sel > 0 ? lay[S.sel - 1].d : 0) + 0.02, Math.max(0, totalOf(lay) - 0.001)); }
  else S.T = Math.min(S.T, total());
  if (!S.clips.length) S.T = 0;
  V.forEach((v) => (v._sk = -1)); render();
}

/* ============ giao diện ============ */
const TABS = [['clip', '✂', 'Clip'], ['trans', '⇄', 'Chuyển cảnh'], ['text', 'T', 'Chữ'], ['sticker', '☺', 'Sticker'], ['music', '♪', 'Nhạc'], ['sfx', '🔊', 'Âm thanh'], ['look', '◐', 'Màu & LUT'], ['kf', '◆', 'Keyframe'], ['auto', '✨', 'Dựng nhanh'], ['out', '⬇', 'Xuất']];
const TAB_GROUPS = [['Dựng', ['clip', 'trans', 'kf']], ['Trang trí', ['text', 'sticker']], ['Âm thanh', ['music', 'sfx']], ['Màu', ['look']], ['Nhanh', ['auto', 'out']]];
function renderTabs() {
  const nav = $('#tabs'); nav.innerHTML = '';
  for (const [gn, keys] of TAB_GROUPS) {
    const g = el('div', 'tg'); g.append(el('i', '', gn)); const row = el('div'); g.append(row);
    for (const k of keys) { const [, ic, n] = TABS.find((t) => t[0] === k); const b = el('button', S.tab === k ? 'on' : ''); b.append(el('b', '', ic), document.createTextNode(n)); b.onclick = () => { S.tab = k; render(); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }; row.append(b); }
    nav.append(g);
  }
}
function renderRatios() {
  const r = $('#ratios'); r.innerHTML = '';
  for (const k of Object.keys(RATIOS)) { const b = el('button', S.ratio === k ? 'on' : '', k); b.onclick = () => { S.ratio = k; layoutStage(); render(); }; r.append(b); }
  const f = el('button', S.fit === 'fit' ? 'on' : '', S.fit === 'fit' ? 'Vừa khung' : 'Lấp đầy'); f.onclick = () => { S.fit = S.fit === 'fit' ? 'fill' : 'fit'; render(); }; r.append(f);
}
function renderStrip() {
  const s = $('#strip'); s.innerHTML = '';
  S.clips.forEach((c, i) => {
    const d = el('div', 'cl' + (i === S.sel ? ' on' : '')); const im = el('img'); im.src = c.src.thumb; d.append(im, el('span', '', fmt1(clipLen(c))));
    if (c.speed !== 1) d.append(el('em', '', c.speed + 'x'));
    if (c.kf) d.append(el('u', '', '◆'));
    if (c.tr && i < S.clips.length - 1) d.append(el('s', '', '⇄'));
    d.onclick = () => { stopPlay(); selectClip(i, true); }; s.append(d);
  });
  const add = el('button', '', '＋'); add.style.cssText = 'flex:0 0 auto;width:56px;height:70px;font-size:24px'; add.onclick = () => $('#fVideo').click(); s.append(add);
  const on = s.querySelector('.cl.on'); if (on) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
function range(label, min, max, step, val, on, show) {
  const row = el('div', 'row'); row.append(el('label', '', label)); const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val;
  const v = el('span', '', show ? show(val) : String(val)); v.style.minWidth = '50px';
  r.oninput = () => { v.textContent = show ? show(Number(r.value)) : r.value; on(Number(r.value)); }; row.append(r, v); return row;
}
function refreshHead() { setSeekUI(); const cl = document.querySelectorAll('#strip .cl span'); S.clips.forEach((c, i) => { if (cl[i]) cl[i].textContent = fmt1(clipLen(c)); }); }
function clipSrcTime(c, lay, i) { return c.in + clamp((S.T - lay[i].start) * c.speed, 0, c.out - c.in); }

function panelClip(p) {
  const c = curClip(); if (!c) { p.append(el('div', 'hint', 'Thêm video để bắt đầu. Có thể chọn nhiều video cùng lúc.')); return; }
  p.append(el('div', 'hint', 'Clip ' + (S.sel + 1) + '/' + S.clips.length + ' · ' + c.src.name + ' · gốc ' + fmt1(c.src.dur) + ' · đang dùng ' + fmt1(clipLen(c))));
  p.append(range('Đầu', 0, c.src.dur, 0.05, c.in, (v) => { c.in = Math.min(v, c.out - 0.2); V.forEach((x) => (x._sk = -1)); refreshHead(); }, fmt1));
  p.append(range('Cuối', 0, c.src.dur, 0.05, c.out, (v) => { c.out = Math.max(v, c.in + 0.2); V.forEach((x) => (x._sk = -1)); refreshHead(); }, fmt1));
  const cut = el('div', 'row');
  const b1 = el('button', '', '⇤ Đầu = vị trí này'); b1.onclick = () => { const lay = layout(); snap(); c.in = clamp(clipSrcTime(c, lay, S.sel), 0, c.out - 0.2); selectClip(S.sel, true); };
  const b2 = el('button', '', 'Cuối = vị trí này ⇥'); b2.onclick = () => { const lay = layout(); snap(); c.out = clamp(clipSrcTime(c, lay, S.sel), c.in + 0.2, c.src.dur); selectClip(S.sel, false); };
  cut.append(b1, b2); p.append(cut);
  p.append(range('Tốc độ', 0.25, 4, 0.05, c.speed, (v) => { c.speed = v; refreshHead(); }, (v) => v.toFixed(2) + 'x'));
  p.append(range('Âm lượng', 0, 2, 0.05, c.vol, (v) => { c.vol = v; }, (v) => Math.round(v * 100) + '%'));
  const ac = el('div', 'row');
  const sp = el('button', '', '✂ Chia tại đây'); sp.onclick = () => {
    const lay = layout(); const t = clipSrcTime(c, lay, S.sel);
    if (t <= c.in + 0.2 || t >= c.out - 0.2) return toast('Đưa thanh tua vào giữa clip rồi chia');
    snap(); const n = { ...copyClip(c), id: uid++, in: t, tr: c.tr ? { ...c.tr } : null, kf: null }; c.out = t; c.tr = null; S.clips.splice(S.sel + 1, 0, n); render(); toast('Đã chia');
  };
  const du = el('button', '', '⧉ Nhân đôi'); du.onclick = () => { snap(); S.clips.splice(S.sel + 1, 0, { ...copyClip(c), id: uid++, tr: null }); selectClip(S.sel + 1, true); };
  const l = el('button', '', '◀'); l.onclick = () => { if (S.sel > 0) { snap(); [S.clips[S.sel - 1], S.clips[S.sel]] = [S.clips[S.sel], S.clips[S.sel - 1]]; S.sel--; selectClip(S.sel, true); } };
  const r = el('button', '', '▶'); r.onclick = () => { if (S.sel < S.clips.length - 1) { snap(); [S.clips[S.sel + 1], S.clips[S.sel]] = [S.clips[S.sel], S.clips[S.sel + 1]]; S.sel++; selectClip(S.sel, true); } };
  const del = el('button', 'dg', '🗑 Xóa'); del.onclick = () => { snap(); S.clips.splice(S.sel, 1); selectClip(Math.min(S.sel, S.clips.length - 1), true); };
  ac.append(sp, du, l, r, del); p.append(ac);
}
function previewTrans() {
  const lay = layout(); const i = S.sel; if (i < 0 || i >= S.clips.length - 1 || lay[i].d <= 0) return toast('Chọn kiểu chuyển cảnh trước');
  const st = lay[i + 1].start; S.T = Math.max(0, st - 0.8); S.stopAt = Math.min(total(), st + lay[i].d + 0.8); V.forEach((v) => (v._sk = -1)); startPlay();
}
function panelTrans(p) {
  const c = curClip(); if (!c) { p.append(el('div', 'hint', 'Thêm video để bắt đầu.')); return; }
  if (S.sel >= S.clips.length - 1) { p.append(el('div', 'hint', 'Chuyển cảnh nằm giữa hai clip. Hãy chọn một clip không phải clip cuối, hoặc thêm clip nữa.')); return; }
  p.append(el('div', 'hint', 'Chuyển cảnh giữa clip ' + (S.sel + 1) + ' và clip ' + (S.sel + 2) + '. Mỗi chỗ nối chọn được một kiểu riêng.'));
  const g = el('div', 'grid');
  for (const [k, t] of Object.entries(TRANS)) { const b = el('button', (c.tr ? c.tr.type : 'none') === k ? 'on' : '', t.n); b.onclick = () => { snap(); c.tr = k === 'none' ? null : { type: k, dur: c.tr ? c.tr.dur : 0.6 }; render(); if (k !== 'none') previewTrans(); }; g.append(b); }
  p.append(g);
  if (c.tr) {
    p.append(range('Thời lượng', 0.2, 1.5, 0.05, c.tr.dur, (v) => { c.tr.dur = v; refreshHead(); }, (v) => v.toFixed(2) + 's'));
    const d = layout()[S.sel].d; if (d < c.tr.dur - 0.01) p.append(el('div', 'hint', 'Thực tế chỉ ' + d.toFixed(2) + 's vì tối đa bằng nửa clip ngắn hơn.'));
  }
  const row = el('div', 'row');
  const pv = el('button', 'pri', '▶ Xem thử'); pv.onclick = previewTrans;
  const all = el('button', '', 'Áp cho mọi chỗ nối'); all.onclick = () => { if (!c.tr) return toast('Chọn một kiểu chuyển cảnh trước'); snap(); S.clips.forEach((x, i) => { if (i < S.clips.length - 1) x.tr = { ...c.tr }; }); render(); toast('Đã áp cho ' + (S.clips.length - 1) + ' chỗ nối'); };
  row.append(pv, all); p.append(row);
}
function panelText(p) {
  const add = el('button', 'pri', '＋ Thêm chữ'); add.onclick = () => { snap(); const T = Math.max(1, total()); S.texts.push({ id: uid++, text: 'Nhập chữ ở đây', start: Math.min(S.T, T - 0.5), end: Math.min(S.T + 3, T), color: '#ffffff', size: 8, pos: 'bottom' }); S.selText = S.texts.length - 1; render(); };
  p.append(add);
  S.texts.forEach((t, i) => { const it = el('div', 'item' + (i === S.selText ? ' on' : '')); it.append(el('div', 't', t.text.split('\n')[0] + ' · ' + fmt1(t.start) + '–' + fmt1(t.end))); it.onclick = () => { S.selText = i; render(); }; p.append(it); });
  const t = S.texts[S.selText]; if (!t) { if (!S.texts.length) p.append(el('div', 'hint', 'Chưa có chữ nào.')); return; }
  const ta = el('textarea'); ta.value = t.text; ta.oninput = () => { t.text = ta.value || ' '; }; p.append(ta);
  const row = el('div', 'row'); row.append(el('label', '', 'Màu')); const col = el('input'); col.type = 'color'; col.value = t.color; col.oninput = () => { t.color = col.value; }; row.append(col);
  for (const [k, n] of [['top', 'Trên'], ['mid', 'Giữa'], ['bottom', 'Dưới']]) { const b = el('button', t.pos === k ? 'on' : '', n); b.onclick = () => { t.pos = k; render(); }; row.append(b); }
  p.append(row);
  const T = Math.max(1, total());
  p.append(range('Cỡ chữ', 3, 16, 0.5, t.size, (v) => { t.size = v; }));
  p.append(range('Hiện từ', 0, T, 0.1, t.start, (v) => { t.start = Math.min(v, t.end - 0.2); S.T = t.start + 0.05; }, fmt1));
  p.append(range('Đến', 0, T, 0.1, t.end, (v) => { t.end = Math.max(v, t.start + 0.2); }, fmt1));
  const del = el('button', 'dg', '🗑 Xóa chữ này'); del.onclick = () => { snap(); S.texts.splice(S.selText, 1); S.selText = -1; render(); }; p.append(del);
}
function panelSticker(p) {
  const T = Math.max(1, total());
  const addSt = (o) => { snap(); S.stickers.push({ id: uid++, x: 50, y: 40, size: 22, rot: 0, start: Math.min(S.T, T - 0.5), end: Math.min(S.T + 3, T), ...o }); S.selSt = S.stickers.length - 1; render(); };
  p.append(el('div', 'hint', 'Bấm một sticker để thêm tại vị trí hiện tại, rồi dùng ngón tay kéo sticker trên khung xem để đặt chỗ.'));
  const g = el('div', 'egrid'); EMOJI.forEach((ch) => { const b = el('button', '', ch); b.onclick = () => addSt({ kind: 'emoji', ch }); g.append(b); }); p.append(g);
  const own = el('button', '', '＋ Nhập ảnh PNG / GIF của bạn'); own.style.marginTop = '8px'; own.onclick = () => $('#fSticker').click(); p.append(own);
  S.stickers.forEach((s, i) => { const it = el('div', 'item' + (i === S.selSt ? ' on' : '')); it.append(el('div', 't', (s.kind === 'emoji' ? s.ch : '🖼 ' + (s.name || 'ảnh')) + ' · ' + fmt1(s.start) + '–' + fmt1(s.end))); it.onclick = () => { S.selSt = i; S.T = clamp(s.start + 0.05, 0, total()); render(); }; p.append(it); });
  const s = S.stickers[S.selSt]; if (!s) return;
  p.append(range('Cỡ', 5, 80, 1, s.size, (v) => { s.size = v; }, (v) => v + '%'));
  p.append(range('Xoay', -180, 180, 1, s.rot, (v) => { s.rot = v; }, (v) => v + '°'));
  p.append(range('Hiện từ', 0, T, 0.1, s.start, (v) => { s.start = Math.min(v, s.end - 0.2); }, fmt1));
  p.append(range('Đến', 0, T, 0.1, s.end, (v) => { s.end = Math.max(v, s.start + 0.2); }, fmt1));
  const del = el('button', 'dg', '🗑 Xóa sticker này'); del.onclick = () => { snap(); S.stickers.splice(S.selSt, 1); S.selSt = -1; render(); }; p.append(del);
}
function panelMusic(p) {
  const pick = el('button', 'pri', S.music ? '♪ Đổi nhạc' : '♪ Chọn nhạc từ máy'); pick.onclick = () => $('#fMusic').click(); p.append(pick);
  if (!S.music) { p.append(el('div', 'hint', 'Chọn file nhạc (mp3, m4a, wav…). Nhạc tự lặp lại nếu ngắn hơn video và mờ dần ở cuối.')); return; }
  const m = S.music; const it = el('div', 'item'); it.append(el('div', 't', m.name + (m.bpm ? ' · ~' + m.bpm + ' BPM' : '')));
  const rm = el('button', 'dg', 'Bỏ'); rm.onclick = () => { S.music = null; render(); }; it.append(rm); p.append(it);
  p.append(range('Âm lượng', 0, 1.5, 0.05, m.vol, (v) => (m.vol = v), (v) => Math.round(v * 100) + '%'));
  p.append(range('Bắt đầu', 0, Math.max(1, m.dur - 1), 0.5, m.offset, (v) => { m.offset = v; if (aud) aud.currentTime = 0; }, fmt1));
  p.append(el('div', 'hint', 'Nhạc phải là bản bạn có quyền dùng, nhất là khi đăng TikTok/Facebook/YouTube.'));
}
function panelSfx(p) {
  p.append(el('div', 'hint', 'Bấm một tiếng để thêm tại vị trí hiện tại trên timeline (nghe thử ngay). Tiếng do app tự tạo, không dính bản quyền.'));
  const g = el('div', 'grid'); for (const [k, n] of SFX_DEF) { const b = el('button', '', '🔊 ' + n); b.onclick = () => { unlock(); snap(); const it = { id: uid++, key: k, name: n, at: S.T, vol: 1 }; S.sfx.push(it); playSfx(it); render(); }; g.append(b); } p.append(g);
  const own = el('button', '', '＋ Nhập file âm thanh của bạn'); own.style.marginTop = '8px'; own.onclick = () => $('#fSfx').click(); p.append(own);
  const T = Math.max(1, total());
  S.sfx.forEach((it, i) => {
    const box = el('div', 'item'); box.style.flexWrap = 'wrap'; box.append(el('div', 't', '🔊 ' + it.name));
    const pl = el('button', '', '▶'); pl.onclick = () => { unlock(); playSfx(it); }; const rm = el('button', 'dg', '🗑'); rm.onclick = () => { snap(); S.sfx.splice(i, 1); render(); }; box.append(pl, rm); p.append(box);
    p.append(range('Tại', 0, T, 0.05, it.at, (v) => { it.at = v; }, fmt1)); p.append(range('Âm lượng', 0, 2, 0.05, it.vol, (v) => { it.vol = v; }, (v) => Math.round(v * 100) + '%'));
  });
}
function panelLook(p) {
  p.append(el('h4', '', 'Bộ lọc nhanh'));
  const g = el('div', 'grid');
  for (const [k, f] of Object.entries(FILTERS)) { const b = el('button', S.filter === k ? 'on' : '', f.n); b.onclick = () => { S.filter = k; render(); }; g.append(b); } p.append(g);
  p.append(el('h4', '', 'LUT màu (D-Log, D-Log M, phim)'));
  const none = el('button', !S.lut ? 'on' : '', 'Không dùng LUT'); none.onclick = () => { S.lut = null; render(); }; p.append(none);
  const lg = el('div'); lg.style.marginTop = '8px';
  for (const [u, n] of LUTS) {
    const it = el('div', 'item' + (S.lut && S.lut.id === u ? ' on' : '')); it.append(el('div', 't', n));
    it.onclick = async () => { try { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw 0; S.lut = { id: u, name: n, text: await r.text() }; render(); } catch (_) { toast('Không tải được LUT'); } };
    lg.append(it);
  }
  p.append(lg);
  const own = el('button', '', '＋ Nạp file .cube của bạn'); own.onclick = () => $('#fLut').click(); p.append(own);
  p.append(el('div', 'hint', 'Xem trước hiện ngay. Video quay D-Log M: chọn LUT "Flycam D-Log M" để về màu chuẩn trước, rồi mới thêm bộ lọc. Bộ lọc và LUT áp cho toàn bộ video.'));
  if (S.lut && S.lut.gl && S.lut.gl.bad) p.append(el('div', 'hint', 'File LUT này không phải dạng 3D .cube nên không xem trước được.'));
}
function panelKf(p) {
  const c = curClip(); if (!c) { p.append(el('div', 'hint', 'Thêm video để bắt đầu.')); return; }
  p.append(el('div', 'hint', 'Keyframe: hình tự phóng to hoặc lia từ trạng thái ĐẦU đến CUỐI clip ' + (S.sel + 1) + '. Chọn mẫu rồi tinh chỉnh.'));
  const g = el('div', 'grid'); const cur = c.kf ? Object.entries(KFP).find(([k, v]) => v[1] && JSON.stringify(v[1]) === JSON.stringify(c.kf)) : null;
  for (const [k, [n, kf]] of Object.entries(KFP)) { const on = kf ? cur && cur[0] === k : !c.kf; const b = el('button', on ? 'on' : '', n); b.onclick = () => { snap(); c.kf = kf ? { ...kf } : null; render(); }; g.append(b); } p.append(g);
  if (!c.kf) return;
  const jump = el('div', 'row'); const a = el('button', '', '⇤ Xem đầu'), z = el('button', '', 'Xem cuối ⇥');
  a.onclick = () => { stopPlay(); selectClip(S.sel, true); }; z.onclick = () => { stopPlay(); const lay = layout(); S.T = lay[S.sel].start + lay[S.sel].len - 0.05; V.forEach((v) => (v._sk = -1)); render(); }; jump.append(a, z); p.append(jump);
  const k = c.kf;
  p.append(el('h4', '', 'Trạng thái đầu'));
  p.append(range('Zoom', 1, 3, 0.05, k.z0, (v) => (k.z0 = v), (v) => v.toFixed(2) + 'x')); p.append(range('Trái / phải', -40, 40, 1, k.x0, (v) => (k.x0 = v))); p.append(range('Lên / xuống', -40, 40, 1, k.y0, (v) => (k.y0 = v)));
  p.append(el('h4', '', 'Trạng thái cuối'));
  p.append(range('Zoom', 1, 3, 0.05, k.z1, (v) => (k.z1 = v), (v) => v.toFixed(2) + 'x')); p.append(range('Trái / phải', -40, 40, 1, k.x1, (v) => (k.x1 = v))); p.append(range('Lên / xuống', -40, 40, 1, k.y1, (v) => (k.y1 = v)));
  const all = el('button', '', 'Áp cho mọi clip'); all.onclick = () => { snap(); S.clips.forEach((x) => (x.kf = { ...k })); render(); toast('Đã áp cho mọi clip'); }; p.append(all);
}
function panelAuto(p) {
  p.append(el('div', 'hint', 'Dựng tự động: sắp video theo tên file (thứ tự quay), lấy lần lượt từng video: xong video 1 mới sang video 2, video 3… (các cảnh rải đều trong video và đúng thứ tự thời gian). Ghép theo nhịp nhạc nếu có chọn nhạc. Sẽ thay timeline hiện tại (có thể hoàn tác).'));
  const o = S.auto || (S.auto = { len: 30, cut: 4, tr: 'fade', title: '', filter: 'none', mute: true });
  const row = (label, opts, key) => { const r = el('div', 'row'); r.append(el('label', '', label)); for (const [v, n] of opts) { const b = el('button', o[key] === v ? 'on' : '', n); b.onclick = () => { o[key] = v; render(); }; r.append(b); } p.append(r); };
  row('Độ dài', [[15, '15s'], [30, '30s'], [45, '45s'], [60, '60s']], 'len');
  row('Mỗi cảnh', [['beat', 'Theo nhạc'], [3, '3s'], [4, '4s'], [6, '6s'], [8, '8s']], 'cut');
  row('Chuyển cảnh', [['none', 'Không'], ['fade', 'Mờ dần'], ['mix', 'Đa dạng']], 'tr');
  row('Tiếng gốc', [[true, 'Tắt'], [false, 'Giữ']], 'mute');
  const f = el('div', 'row'); f.append(el('label', '', 'Bộ lọc')); const sel = el('select'); for (const [k, v] of Object.entries(FILTERS)) { const op = el('option', '', v.n); op.value = k; sel.append(op); } sel.value = o.filter; sel.onchange = () => (o.filter = sel.value); f.append(sel); p.append(f);
  const t = el('div', 'row'); t.append(el('label', '', 'Tiêu đề')); const ti = el('input'); ti.type = 'text'; ti.placeholder = 'Chữ mở đầu (có thể để trống)'; ti.value = o.title; ti.style.flex = '1'; ti.oninput = () => (o.title = ti.value); t.append(ti); p.append(t);
  const go = el('button', 'pri', '✨ Dựng ngay'); go.style.width = '100%'; go.onclick = autoCut; p.append(go);
  p.append(el('div', 'hint', S.pool.length ? 'Đang có ' + S.pool.length + ' video nguồn.' : 'Chưa có video nguồn, hãy bấm ＋ Thêm video trước.'));
}
function panelOut(p) {
  const T = total(); const nt = layout().filter((x) => x.d > 0).length;
  p.append(el('div', 'hint', 'Tổng ' + fmt1(T) + ' · ' + S.clips.length + ' clip · ' + nt + ' chuyển cảnh · khung ' + S.ratio + '. Xuất chạy ngay trong máy: bản 720p video ~30s thường mất vài phút, có chuyển cảnh sẽ lâu hơn. Giữ màn hình sáng và không chuyển app khi đang xuất.'));
  const q = el('div', 'row'); q.append(el('label', '', 'Chất lượng'));
  for (const [v, n] of [['480', '480p (rất nhanh)'], ['720', '720p'], ['1080', '1080p (chậm)']]) { const b = el('button', S.quality === v ? 'on' : '', n); b.onclick = () => { S.quality = v; render(); }; q.append(b); } p.append(q);
  const go = el('button', 'pri', '▶ Bắt đầu xuất MP4'); go.style.width = '100%'; go.onclick = exportVideo; p.append(go);
  if (S.out) {
    p.append(el('h4', '', 'Xuất xong · ' + (S.out.blob.size / 1048576).toFixed(1) + ' MB'));
    const out = S.out;
    const stt = el('div', 'hint', 'Bấm nút xanh bên dưới → chọn "Lưu video" để vào Ảnh (hoặc "Lưu vào Tệp").'); stt.style.color = '#ffd36b';
    const say = (m) => { stt.textContent = m; };
    const big = el('button', 'pri', '💾 LƯU VIDEO VÀO ĐIỆN THOẠI'); big.style.cssText = 'width:100%;padding:16px;font-size:17px;margin:6px 0';
    big.onclick = async () => {
      say('Đang mở bảng lưu…');
      try {
        const file = new File([out.blob], out.name, { type: 'video/mp4' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: out.name }); say('Đã mở bảng chia sẻ. Nếu bạn đã chọn "Lưu video" thì video nằm trong ứng dụng Ảnh.'); return; }
      } catch (e) { if (e && e.name === 'AbortError') { say('Bạn đã đóng bảng chia sẻ. Bấm lại nút xanh để lưu.'); return; } say('Bảng chia sẻ lỗi: ' + (e && e.name) + '. Thử các cách khác bên dưới.'); }
      try {
        const cap = window.claude && (await window.claude.use('downloads'));
        if (cap) { await cap.save({ filename: out.name, data: out.blob }); say('Đã gửi lệnh lưu "' + out.name + '". Hãy kiểm tra Tệp > Tải về. Nếu không thấy, dùng cách khác bên dưới.'); return; }
      } catch (e) { say('Tải xuống bị chặn (' + (e && e.name) + '). Dùng cách khác bên dưới.'); return; }
      say('Máy này không cho lưu từ trang này. Dùng cách khác bên dưới.');
    };
    p.append(big, stt);
    const v = el('video', 'res'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = S.out.url + '#t=0.1'; p.append(v);
    const det = el('details'); det.style.marginTop = '10px'; det.append(el('summary', '', 'Cách khác nếu nút xanh không lưu được'));
    const mkb = (t, fn) => { const b = el('button', '', t); b.style.cssText = 'width:100%;margin-top:8px'; b.onclick = async () => { say('Đang thử…'); try { say(await fn()); } catch (e) { say('Lỗi: ' + (e && e.name || '') + ' ' + (e && e.message || e)); } }; det.append(b); };
    mkb('Mở video ở tab mới (rồi dùng nút chia sẻ của trình duyệt)', async () => { const w = window.open(out.url, '_blank'); return w ? 'Đã mở tab mới. Bấm nút chia sẻ của trình duyệt, chọn Lưu video.' : 'Trình duyệt chặn mở tab mới.'; });
    mkb('Tải bằng liên kết', async () => { const a = document.createElement('a'); a.href = out.url; a.download = out.name; a.target = '_blank'; document.body.append(a); a.click(); a.remove(); return 'Đã gửi lệnh tải. Mở Tệp > Tải về để xem.'; });
    p.append(det);
  }
  if (S.log) { const pre = el('pre'); pre.textContent = S.log.slice(-1800); p.append(pre); }
}
function render() {
  renderTabs(); renderRatios(); renderStrip(); $('#empty').hidden = !!S.clips.length;
  tv.classList.toggle('edit', S.tab === 'sticker' && !!S.stickers[S.selSt]);
  const p = $('#panel'); const keep = p.scrollTop; p.innerHTML = '';
  ({ clip: panelClip, trans: panelTrans, text: panelText, sticker: panelSticker, music: panelMusic, sfx: panelSfx, look: panelLook, kf: panelKf, auto: panelAuto, out: panelOut })[S.tab](p);
  p.scrollTop = keep; setSeekUI();
}

/* ============ dựng nhanh ============ */
async function detectBpm(file) {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(); const buf = await ac.decodeAudioData(await file.arrayBuffer()); ac.close && ac.close();
    const ch = buf.getChannelData(0); const sr = buf.sampleRate; const step = Math.max(1, Math.floor(sr / 11025)); const rate = sr / step;
    const n = Math.min(Math.floor(ch.length / step), Math.floor(rate * 75)); const hop = 512; const frames = Math.floor(n / hop); const en = new Float32Array(frames);
    for (let f = 0; f < frames; f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = ch[(f * hop + i) * step]; s += v * v; } en[f] = Math.sqrt(s / hop); }
    const flux = new Float32Array(frames); for (let f = 1; f < frames; f++) flux[f] = Math.max(0, en[f] - en[f - 1]);
    const fps = rate / hop; let best = 0, bl = 0;
    for (let bpm = 70; bpm <= 170; bpm++) { const lag = Math.round((60 / bpm) * fps); let s = 0; for (let f = lag; f < frames; f++) s += flux[f] * flux[f - lag]; s /= frames - lag; if (s > best) { best = s; bl = lag; } }
    return { bpm: bl ? Math.round((60 * fps) / bl) : 0, dur: buf.duration };
  } catch (_) { return { bpm: 0, dur: 0 }; }
}
function autoCut() {
  if (!S.pool.length) return toast('Hãy thêm video trước');
  const o = S.auto; let L = o.cut === 'beat' ? 4 : Number(o.cut);
  if (o.cut === 'beat') { if (S.music && S.music.bpm) { const beat = 60 / S.music.bpm; let best = beat, bd = 99; for (const m of [1, 2, 4, 8, 16]) { const d = Math.abs(m * beat - 4); if (d < bd) { bd = d; best = m * beat; } } L = best; } else toast('Chưa có nhạc/BPM, dùng cảnh 4s'); }
  L = clamp(L, 0.6, 12);
  const ordered = [...S.pool].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })); // theo tên: IMG_3301 → IMG_3302 → …
  const cands = ordered.map((s) => { const arr = []; let t = Math.min(0.3, s.dur / 5); while (t + L <= s.dur + 0.01) { arr.push([t, Math.min(s.dur, t + L)]); t += L * (s.dur > 60 ? 1.5 : 1.02); } if (!arr.length) arr.push([0, Math.min(s.dur, L)]); return { s, arr }; });
  snap(); const out = []; let eff = 0; const dT = o.tr === 'none' ? 0 : 0.5;
  // 1) chia số cảnh cho từng video (video nào ngắn thì ít cảnh, phần dư dồn cho video dài hơn)
  const need = Math.ceil(o.len / Math.max(0.5, L - dT * 0.5)); const cnt = cands.map(() => 0);
  for (let left = need, prog = true; left > 0 && prog;) { prog = false; for (let i = 0; i < cands.length && left > 0; i++) if (cnt[i] < cands[i].arr.length) { cnt[i]++; left--; prog = true; } }
  // 2) lấy lần lượt từng video: hết video 1 mới sang video 2; trong mỗi video, các cảnh rải đều và đúng thứ tự thời gian
  const picks = [];
  cands.forEach((c, i) => { const n = cnt[i], m = c.arr.length; for (let k = 0; k < n; k++) picks.push({ s: c.s, ab: c.arr[n >= m ? k : Math.floor((k * m) / n)] }); });
  for (const p of picks) {
    if (eff >= o.len - 0.05) break;
    const [a, b] = p.ab; const first = !out.length; const dd = first ? 0 : Math.min(dT, (b - a) * 0.5);
    const len = Math.min(b - a, o.len - eff + dd); if (len < 0.4) break;
    if (!first && dT > 0) out[out.length - 1].tr = { type: o.tr === 'mix' ? MIXSET[(out.length - 1) % MIXSET.length] : 'fade', dur: dT };
    out.push({ id: uid++, src: p.s, in: a, out: a + len, speed: 1, vol: o.mute ? 0 : 1, tr: null, kf: null }); eff += len - dd;
  }
  S.clips = out; S.filter = o.filter; S.stickers = []; S.sfx = [];
  S.texts = o.title.trim() ? [{ id: uid++, text: o.title.trim(), start: 0, end: Math.min(3, eff), color: '#ffffff', size: 9, pos: 'mid' }] : [];
  S.ratio = '9:16'; layoutStage(); S.tab = 'clip'; stopPlay(); selectClip(0, true);
  toast('Đã dựng ' + out.length + ' đoạn, ' + fmt1(eff) + (eff < o.len - 0.5 ? ' (hết cảnh để cắt)' : ''), 4000);
}

/* ============ FFmpeg.wasm ============ */
let ff = null, ffLogs = [], cancelled = false, progCb = null;
async function getFF() {
  if (ff) return ff;
  const f = new FFmpeg();
  f.on('log', ({ message }) => { ffLogs.push(message); if (ffLogs.length > 400) ffLogs.shift(); });
  f.on('progress', ({ progress }) => { if (progCb) progCb(clamp(progress, 0, 1)); });
  setBusy('Đang tải bộ xử lý video lần đầu (~30MB)…', 0.02);
  await f.load({ coreURL: new URL('./core/ffmpeg-core.js', import.meta.url).href, wasmURL: new URL('./core/ffmpeg-core.wasm', import.meta.url).href });
  ff = f; return f;
}
function setBusy(txt, p) { $('#busy').hidden = false; $('#busyTxt').textContent = txt; if (p != null) $('#busyBar').style.width = Math.round(clamp(p, 0, 1) * 100) + '%'; }
function hideBusy() { $('#busy').hidden = true; }
$('#busyCancel').onclick = () => { cancelled = true; try { ff && ff.terminate(); } catch (_) {} ff = null; hideBusy(); toast('Đã dừng'); };
const tempoChain = (s) => { const a = []; while (s > 2) { a.push('atempo=2'); s /= 2; } while (s < 0.5) { a.push('atempo=0.5'); s /= 0.5; } a.push('atempo=' + s.toFixed(4)); return a.join(','); };
const extOf = (n, d) => { const m = /\.([a-z0-9]{2,4})$/i.exec(n); return m ? m[1].toLowerCase() : d; };
const colorChain = () => { const a = []; if (S.lut) a.push('lut3d=file=/lut.cube:interp=tetrahedral'); const f = FILTERS[S.filter]; if (f && f.ff) a.push(f.ff); return a.join(','); };
async function run(args) { const code = await ff.exec(args); if (cancelled) throw new Error('cancel'); return code; }
const rm = async (f) => { try { await ff.deleteFile(f); } catch (_) {} };
const kfFilter = (c, od, W, H) => {
  if (!c.kf) return ''; const k = c.kf; const N = Math.max(1, Math.round(od * 30) - 1); const e = 'min(on/' + N + ',1)';
  return "zoompan=z='" + k.z0 + '+(' + (k.z1 - k.z0) + ')*' + e + "':x='iw/2-iw/zoom/2+(" + k.x0 + '+(' + (k.x1 - k.x0) + ')*' + e + ")/100*iw':y='ih/2-ih/zoom/2+(" + k.y0 + '+(' + (k.y1 - k.y0) + ')*' + e + ")/100*ih':d=1:s=" + W + 'x' + H + ':fps=30,setsar=1,';
};
async function foldGroup(idxs, lay, outName, onStep) {
  let acc = 'seg_' + idxs[0] + '.mp4'; let accLen = lay[idxs[0]].len; let pos = 1, part = 0;
  while (pos < idxs.length) {
    const take = idxs.slice(pos, pos + 3); const ins = [acc, ...take.map((i) => 'seg_' + i + '.mp4')]; const args = []; ins.forEach((f) => args.push('-i', f));
    const fc = [];
    ins.forEach((_, k) => { fc.push('[' + k + ':v]settb=AVTB,fps=30,setsar=1,format=yuv420p[v' + k + ']'); fc.push('[' + k + ':a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[a' + k + ']'); });
    let cv = '[v0]', ca = '[a0]', cum = accLen;
    take.forEach((ci, k) => {
      const prev = idxs[pos + k - 1]; const d = lay[prev].d; const tr = (TRANS[S.clips[prev].tr.type] || TRANS.fade).ff || 'fade'; const ov = '[vx' + k + ']', oa = '[ax' + k + ']';
      fc.push(cv + '[v' + (k + 1) + ']xfade=transition=' + tr + ':duration=' + d.toFixed(3) + ':offset=' + Math.max(0, cum - d).toFixed(3) + ov);
      fc.push(ca + '[a' + (k + 1) + ']acrossfade=d=' + d.toFixed(3) + ':c1=tri:c2=tri' + oa); cv = ov; ca = oa; cum += lay[ci].len - d;
    });
    const last = pos + 3 >= idxs.length; const outf = last ? outName : 'part_' + idxs[0] + '_' + part++ + '.mp4';
    args.push('-filter_complex', fc.join(';'), '-map', cv, '-map', ca, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', outf);
    const code = await run(args); if (code !== 0) throw new Error('Lỗi khi tạo chuyển cảnh');
    for (const f of ins) await rm(f);
    acc = outf; accLen = cum; pos += 3; onStep();
  }
}
async function exportVideo() {
  if (!S.clips.length) return toast('Chưa có clip nào');
  cancelled = false; S.log = ''; if (S.out) { URL.revokeObjectURL(S.out.url); S.out = null; }
  stopPlay();
  try {
    await getFF(); const { W, H } = dims(); const lay = layout(); const n = S.clips.length; const nTr = lay.filter((x) => x.d > 0).length; const steps = n + nTr + 2; let done = 0;
    const t0 = Date.now(); const base = (p) => setBusy('Đang xuất… ' + Math.round(((done + p) / steps) * 100) + '% · đã chạy ' + Math.round((Date.now() - t0) / 1000) + ' giây', (done + p) / steps);
    progCb = (p) => base(p); ffLogs = []; base(0);
    if (S.lut) await ff.writeFile('lut.cube', new TextEncoder().encode(S.lut.text));
    const groups = new Map(); S.clips.forEach((c, i) => { if (!groups.has(c.src)) groups.set(c.src, []); groups.get(c.src).push(i); });
    for (const [src, idxs] of groups) {
      const sname = 'src_' + src.id + '.' + extOf(src.name, 'mp4'); setBusy('Đang mở ' + src.name + '…', done / steps);
      // Đọc thẳng từ file trên máy (WORKERFS), KHÔNG nạp cả file vào RAM: file GoPro/4K vài GB sẽ làm iPhone tự đóng trang.
      let fn = sname, mnt = null;
      try {
        mnt = '/m_' + src.id; try { await ff.createDir(mnt); } catch (_) {}
        await ff.mount('WORKERFS', { files: [new File([src.file], sname, { type: src.file.type })] }, mnt); fn = mnt + '/' + sname;
      } catch (e) {
        mnt = null;
        if (src.file.size > 250 * 1048576) throw new Error('Máy không mở được file lớn ' + src.name + ' (' + Math.round(src.file.size / 1048576) + ' MB)');
        await ff.writeFile(fn, new Uint8Array(await src.file.arrayBuffer()));
      }
      ffLogs = []; await ff.exec(['-hide_banner', '-i', fn]); const hasA = /Stream #\d+:\d+.*Audio:/.test(ffLogs.join('\n')); if (cancelled) throw new Error('cancel');
      for (const i of idxs) {
        const c = S.clips[i]; const dur = c.out - c.in; const od = dur / c.speed; const cc = colorChain(); const col = cc ? cc + ',' : ''; const kz = kfFilter(c, od, W, H);
        const tail = 'setpts=PTS/' + c.speed + ',fps=30,' + kz + col + 'format=yuv420p[v]';
        const vch = S.fit === 'fit'
          ? '[0:v]split[a][b];[a]scale=' + W + ':' + H + ':force_original_aspect_ratio=increase,crop=' + W + ':' + H + ',boxblur=20:2[bg];[b]scale=' + W + ':' + H + ':force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,' + tail
          : '[0:v]scale=' + W + ':' + H + ':force_original_aspect_ratio=increase,crop=' + W + ':' + H + ',' + tail;
        const ach = '[0:a]' + tempoChain(c.speed) + ',volume=' + c.vol.toFixed(2) + ',aresample=44100,aformat=channel_layouts=stereo[a]';
        const args = ['-skip_loop_filter', 'all', '-ss', String(c.in), '-t', String(dur), '-i', fn];
        if (!hasA) args.push('-f', 'lavfi', '-t', String(od), '-i', 'anullsrc=r=44100:cl=stereo');
        args.push('-filter_complex', hasA ? vch + ';' + ach : vch, '-map', '[v]', '-map', hasA ? '[a]' : '1:a', '-t', String(od),
          '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', 'seg_' + i + '.mp4');
        const code = await run(args); if (code !== 0) throw new Error('Lỗi khi xử lý clip ' + (i + 1));
        done++; base(0);
      }
      if (mnt) { try { await ff.unmount(mnt); } catch (_) {} } else await rm(fn);
    }
    // nhóm các clip nối với nhau bằng chuyển cảnh
    const items = []; let i = 0;
    while (i < n) { let j = i; while (j < n - 1 && lay[j].d > 0) j++; const idxs = []; for (let k = i; k <= j; k++) idxs.push(k); if (idxs.length === 1) items.push('seg_' + i + '.mp4'); else { setBusy('Đang ghép chuyển cảnh…', done / steps); await foldGroup(idxs, lay, 'grp_' + i + '.mp4', () => { done += 1; base(0); }); items.push('grp_' + i + '.mp4'); } i = j + 1; }
    setBusy('Đang ghép các đoạn…', done / steps);
    await ff.writeFile('list.txt', new TextEncoder().encode(items.map((f) => "file '" + f + "'").join('\n')));
    let code = await run(['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'joined.mp4']); if (code !== 0) throw new Error('Lỗi khi ghép đoạn');
    for (const f of items) await rm(f); done++; base(0);
    const T = total(); let final = 'joined.mp4';
    if (S.texts.length || S.stickers.length || S.music || S.sfx.length) {
      const args = ['-i', 'joined.mp4']; let k = 1; const vparts = []; let last = '0:v';
      const addOverlay = async (png, s, e) => { await ff.writeFile('o' + k + '.png', png); args.push('-i', 'o' + k + '.png'); const o = 'v' + k; vparts.push('[' + last + '][' + k + ':v]overlay=0:0:enable=\'between(t,' + s.toFixed(2) + ',' + e.toFixed(2) + ')\'[' + o + ']'); last = o; k++; };
      for (const s of S.stickers) await addOverlay(await canvasPng(W, H, (g) => drawSticker(g, s, W, H, false)), s.start, s.end);
      for (const t of S.texts) await addOverlay(await canvasPng(W, H, (g) => drawText(g, t, W, H)), t.start, t.end);
      const alab = ['[0:a]']; const fc = [...vparts];
      if (S.music) {
        const mf = 'music.' + extOf(S.music.name, 'mp3'); await ff.writeFile(mf, new Uint8Array(await S.music.file.arrayBuffer()));
        args.push('-ss', String(S.music.offset), '-stream_loop', '-1', '-i', mf);
        fc.push('[' + k + ':a]volume=' + S.music.vol.toFixed(2) + ',afade=t=in:st=0:d=0.5,afade=t=out:st=' + Math.max(0, T - 1.5).toFixed(2) + ':d=1.5[m]'); alab.push('[m]'); k++;
      }
      let si = 0;
      for (const it of S.sfx) {
        const fname = 'sfx' + si + (it.file ? '.' + extOf(it.name, 'mp3') : '.wav');
        await ff.writeFile(fname, it.file ? new Uint8Array(await it.file.arrayBuffer()) : wavBytes(synth(it.key))); args.push('-i', fname);
        const ms = Math.max(0, Math.round(it.at * 1000));
        fc.push('[' + k + ':a]aformat=sample_rates=44100:channel_layouts=stereo,volume=' + it.vol.toFixed(2) + ',adelay=' + ms + '|' + ms + '[s' + si + ']'); alab.push('[s' + si + ']'); k++; si++;
      }
      let amap = '0:a';
      if (alab.length > 1) { fc.push(alab.join('') + 'amix=inputs=' + alab.length + ':duration=first:normalize=0[aout]'); amap = '[aout]'; }
      if (fc.length) args.push('-filter_complex', fc.join(';'));
      args.push('-map', vparts.length ? '[' + last + ']' : '0:v', '-map', amap, '-t', T.toFixed(2));
      if (vparts.length) args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-pix_fmt', 'yuv420p'); else args.push('-c:v', 'copy');
      args.push('-c:a', 'aac', '-b:a', '160k', 'final.mp4');
      setBusy('Đang thêm chữ, sticker, nhạc, âm thanh…', done / steps); code = await run(args); if (code !== 0) throw new Error('Lỗi khi thêm chữ/nhạc/âm thanh'); final = 'final.mp4';
    }
    const data = await ff.readFile(final); const blob = new Blob([data.buffer], { type: 'video/mp4' });
    for (const f of ['joined.mp4', 'final.mp4', 'list.txt', 'lut.cube']) await rm(f);
    S.out = { blob, url: URL.createObjectURL(blob), name: 'video-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.mp4' };
    hideBusy(); S.tab = 'out'; render(); toast('Xuất xong!');
  } catch (e) {
    hideBusy(); if (String(e.message) === 'cancel' || cancelled) return;
    S.log = ffLogs.join('\n'); S.tab = 'out'; render(); toast('Lỗi: ' + e.message + '. Xem nhật ký ở cuối tab Xuất.', 6000);
    try { ff && ff.terminate(); } catch (_) {} ff = null;
  } finally { progCb = null; }
}
async function saveFile(blob, name) {
  // iPhone/Android: mở bảng chia sẻ của máy → "Lưu video" (vào Ảnh) hoặc "Lưu vào Tệp". Phải gọi ngay khi bấm nút.
  try {
    const file = new File([blob], name, { type: 'video/mp4' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      toast('Đã mở bảng chia sẻ. Chọn "Lưu video" để lưu vào Ảnh', 4000); return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; /* người dùng đóng bảng chia sẻ */ }
  try {
    const cap = window.claude && (await window.claude.use('downloads'));
    if (cap) {
      try { await cap.save({ filename: name, data: blob }); toast('Đã lưu: ' + name + ' (xem trong mục Tải xuống của trình duyệt)', 4000); return; }
      catch (e1) { await cap.save({ filename: name, data: new Uint8Array(await blob.arrayBuffer()) }); toast('Đã lưu: ' + name, 4000); return; }
    }
  } catch (_) { toast('Chưa lưu được, nhấn giữ vào video và chọn Tải xuống'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
}

/* ============ sự kiện ============ */
$('#bAdd').onclick = () => $('#fVideo').click();
$('#bUndo').onclick = undo;
$('#bPlay').onclick = togglePlay;
$('#bBig').onclick = () => { document.body.classList.toggle('big'); layoutStage(); };
$('#seek').oninput = (e) => { const tot = total(); S.T = (Number(e.target.value) / 1000) * tot; S.stopAt = null; $('#tcode').textContent = fmt(S.T) + ' / ' + fmt(tot); };
$('#fVideo').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
$('#fMusic').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  toast('Đang phân tích nhạc…'); const a = await detectBpm(f);
  S.music = { file: f, name: f.name, url: URL.createObjectURL(f), vol: 0.8, offset: 0, bpm: a.bpm, dur: a.dur || 0 }; render(); toast(a.bpm ? 'Nhịp nhạc ~' + a.bpm + ' BPM' : 'Đã thêm nhạc');
};
$('#fLut').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; S.lut = { id: 'own', name: f.name, text: await f.text() }; render(); toast('Đã nạp ' + f.name); };
$('#fSticker').onchange = (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const img = new Image(); img.onload = () => { snap(); const T = Math.max(1, total()); S.stickers.push({ id: uid++, kind: 'img', img, name: f.name, x: 50, y: 40, size: 30, rot: 0, start: Math.min(S.T, T - 0.5), end: Math.min(S.T + 3, T) }); S.selSt = S.stickers.length - 1; render(); };
  img.onerror = () => toast('Không đọc được ảnh này'); img.src = URL.createObjectURL(f);
};
$('#fSfx').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; unlock();
  try { const ab = await f.arrayBuffer(); const buf = S.ac ? await S.ac.decodeAudioData(ab.slice(0)) : null; snap(); S.sfx.push({ id: uid++, key: '', name: f.name, file: f, buf, at: S.T, vol: 1 }); render(); toast('Đã thêm ' + f.name); }
  catch (_) { toast('Không đọc được file âm thanh này'); }
};
let drag = false;
const moveSt = (e) => { const s = S.stickers[S.selSt]; if (!s) return; const r = tv.getBoundingClientRect(); s.x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100); s.y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100); };
tv.addEventListener('pointerdown', (e) => { if (!tv.classList.contains('edit')) return; drag = true; try { tv.setPointerCapture(e.pointerId); } catch (_) {} moveSt(e); });
tv.addEventListener('pointermove', (e) => { if (drag) moveSt(e); });
tv.addEventListener('pointerup', () => (drag = false)); tv.addEventListener('pointercancel', () => (drag = false));
document.addEventListener('visibilitychange', () => { if (document.hidden && S.playing) stopPlay(); });
window.addEventListener('resize', layoutStage);
initGL(); layoutStage(); render(); requestAnimationFrame(tick);
