// Tasman Bridge, Hobart, 5 Jan 1975. Timed to words.json (222 words, 64.639 s).
export const FPS = 30;
export const TOTAL = 1940;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 21.417; // ship strikes pier 19 (kick)
export const PATCH = 36.265; // Luckily
export const KETTLE = 43.605; // plank analogy
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 126, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 126, b: 301, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 301, b: 457, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 457, b: 583, light: "golden", crowd: "none", tau: (t) => t },
  { id: 5, a: 583, b: 704, light: "golden", crowd: "none", tau: (t) => t },
  { id: 6, a: 704, b: 850, light: "golden", crowd: "none", tau: (t) => t },
  { id: 7, a: 850, b: 968, light: "golden", crowd: "none", tau: (t) => t },
  { id: 8, a: 968, b: 1088, light: "golden", crowd: "none", tau: (t) => t },
  { id: 9, a: 1088, b: 1281, light: "golden", crowd: "none", tau: (t) => t },
  { id: 10, a: 1281, b: 1433, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1433, b: 1601, light: "day", crowd: "none", tau: (t) => t },
  { id: 12, a: 1601, b: 1728, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1728, b: 1828, light: "golden", crowd: "none", tau: (t) => t },
  { id: 14, a: 1828, b: 1940, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 10: 8, 11: 8, 13: 8, 14: 8 };
export const FLASH_AT = 126;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera (bridge grammar: glides 18-40 f, creeping holds, rolls) ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });


const S1a=(f:number)=>dolly([40,27,72],[0,7,2],pushK(f,0,0.0018),{fov:47});
const S1b=(f:number)=>dolly([32,23,64],[0,7,2],pushK(f,64,0.0018),{fov:44,roll:0.035});
const S2a=(f:number)=>dolly([-34,22,64],[0,9,0],pushK(f,126,0.0018),{fov:46});
const S2b=(f:number)=>dolly([30,19,58],[2,9,0],pushK(f,220,0.0018),{fov:44,roll:0.035});
const S3a=(f:number)=>dolly([44,19,52],[4,5,24],pushK(f,301,0.0018),{fov:45});
const S3b=(f:number)=>dolly([-38,17,52],[4,5,18],pushK(f,385,0.0018),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([32,20,60],[4,8,4],pushK(f,457,0.0018),{fov:45});
const S4b=(f:number)=>dolly([22,16,50],[5,8,0],pushK(f,525,0.0018),{fov:43,roll:0.035});
const S5a=(f:number)=>dolly([26,17,54],[6,8,0],pushK(f,583,0.0018),{fov:45});
const S5b=(f:number)=>dolly([18,14,46],[6,7,0],pushK(f,650,0.0018),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([-38,24,68],[2,6,4],pushK(f,704,0.0018),{fov:46});
const S6b=(f:number)=>dolly([36,22,64],[2,6,4],pushK(f,782,0.0018),{fov:44,roll:0.035});
const S7a=(f:number)=>dolly([28,15,56],[6,4,8],pushK(f,850,0.0018),{fov:45});
const S7b=(f:number)=>dolly([-24,13,50],[4,4,6],pushK(f,912,0.0018),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([-24,19,42],[-13,12,0],pushK(f,968,0.0018),{fov:44});
const S8b=(f:number)=>dolly([26,19,44],[18,12,0],pushK(f,1032,0.0018),{fov:44,roll:0.035});
const S9a=(f:number)=>dolly([-22,18,36],[-14,13,1],pushK(f,1088,0.0016),{fov:43});
const S9b=(f:number)=>dolly([-6,17,34],[-14,12.5,0],pushK(f,1190,0.0016),{fov:42,roll:-0.035});
const S10a=(f:number)=>dolly([POND_AT[0]-10,8.5,POND_AT[2]-16],[POND_AT[0],2.4,POND_AT[2]+4],pushK(f,1281,0.0016),{fov:44});
const S10b=(f:number)=>dolly([POND_AT[0]+10,8.5,POND_AT[2]-16],[POND_AT[0],2.4,POND_AT[2]+4],pushK(f,1360,0.0016),{fov:44,roll:0.035});
const S11a=(f:number)=>dolly([30,18,62],[0,7,4],pushK(f,1433,0.0018),{fov:46});
const S11b=(f:number)=>dolly([-28,16,58],[0,7,4],pushK(f,1520,0.0018),{fov:44,roll:0.035});
const S12a=(f:number)=>dolly([-32,21,62],[0,9,0],pushK(f,1601,0.0018),{fov:46});
const S12b=(f:number)=>dolly([28,19,56],[2,9,0],pushK(f,1670,0.0018),{fov:44,roll:0.035});
const S13a=(f:number)=>dolly([15,9,26],[0,3.5,-13],pushK(f,1728,0.0016),{fov:44});
const S13b=(f:number)=>dolly([-12,7.5,23],[0,3.5,-13],pushK(f,1785,0.0016),{fov:42,roll:0.035});
const S14a=(f:number)=>zoom([30,20,60],[2,8,0],46,pushK(f,1828,0.0016));
const S14b=(f:number)=>dolly([22,17,52],[2,8,0],pushK(f,1890,0.0016),{fov:43,roll:-0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:64,dur:26,s:S1b}],
 2:[{f:126,s:S2a},{f:220,dur:26,s:S2b}],
 3:[{f:301,s:S3a},{f:385,dur:26,s:S3b}],
 4:[{f:457,s:S4a},{f:525,dur:26,s:S4b}],
 5:[{f:583,s:S5a},{f:650,dur:26,s:S5b}],
 6:[{f:704,s:S6a},{f:782,dur:26,s:S6b}],
 7:[{f:850,s:S7a},{f:912,dur:26,s:S7b}],
 8:[{f:968,s:S8a},{f:1032,dur:26,s:S8b}],
 9:[{f:1088,s:S9a},{f:1190,dur:26,s:S9b}],
 10:[{f:1281,s:S10a},{f:1360,dur:26,s:S10b}],
 11:[{f:1433,s:S11a},{f:1520,dur:26,s:S11b}],
 12:[{f:1601,s:S12a},{f:1670,dur:26,s:S12b}],
 13:[{f:1728,s:S13a},{f:1785,dur:26,s:S13b}],
 14:[{f:1828,s:S14a},{f:1890,dur:26,s:S14b}],
};

const KICKS: [number, number][] = [[EXPLODE, 1.0]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
 {f:0,cInf:0},{f:126,cInf:0},{f:301,cInf:4,focus:()=>[6,6,10]},{f:457,cInf:0},
 {f:583,cInf:5,focus:()=>[6,8,0]},{f:704,cInf:0},{f:850,cInf:4,focus:()=>[6,4,6]},
 {f:968,cInf:6,focus:()=>[-13,12,0]},{f:1088,cInf:9,focus:()=>[-14,13,1]},
 {f:1281,cInf:10,focus:()=>[POND_AT[0],1.8,POND_AT[2]+4]},
 {f:1433,cInf:0},{f:1601,cInf:0},{f:1728,cInf:7,focus:()=>[0,4,-12]},{f:1828,cInf:0},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
