// Tasman Bridge, Hobart, 5 Jan 1975: concrete girder bridge over the
// River Derwent, bulk carrier Lake Illawarra striking piers 18/19,
// three spans falling (structure only, no falling people/cars shown),
// cars stopping at the edge, plank-on-stools analogy, ferries,
// rebuilt bridge, Rosny memorial with twelve lights.
// update(id, f, camera) poses everything for shot `id` at frame f (pure).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit, kitClone } from "./build";
import { beam, rep, ctex, planksHD, grassHD, cloudHD, facadeHD, roofHD, water } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import {
  FPS, D0, SHOTS, POND_AT, camAt, smooth, clamp01,
  FOREGROUND, ShotDef, EXPLODE, clamp01 as clamp01b,
} from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: -55, el: 10 }, 2: { az: 150 }, 3: { az: 155 }, 4: { az: -50, el: 9 },
  5: { az: -50, el: 9 }, 6: { az: -55, el: 11 }, 7: { az: -55, el: 10 }, 8: { az: -50, el: 9 },
  9: { az: -50, el: 9 }, 10: { az: 145 }, 11: { az: 150 }, 12: { az: 150 },
  13: { az: -55, el: 10 }, 14: { az: -55, el: 10 },
};

function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private fighter = new THREE.Group();
  private boats: THREE.Group[] = [];
  private blimp = new THREE.Group();
  private sea: THREE.Mesh;
  private uwBack: THREE.Mesh;
  private siltBed: THREE.Group = new THREE.Group();
  private bomber = new THREE.Group();
  private bomb = new THREE.Group();
  private bayDoors: THREE.Mesh[] = [];
  private warnLight: THREE.Mesh;
  private moon=new THREE.Group(); private earth=new THREE.Group(); private capsule=new THREE.Group();
  private rocket=new THREE.Group(); private flame:THREE.Mesh|null=null; private torts:THREE.Group[]=[];
  private bowl=new THREE.Group(); private ball:THREE.Mesh|null=null; private chute=new THREE.Group();
  private stars=new THREE.Group(); private lettuce=new THREE.Group();
  private boat=new THREE.Group(); private wheels:THREE.Group[]=[]; private fire=new THREE.Group();
  private steamPuffs:THREE.Mesh[]=[]; private boiler=new THREE.Group(); private kettle=new THREE.Group();
  private kettleLid:THREE.Mesh|null=null; private kettleSteam:THREE.Mesh[]=[]; private memorial=new THREE.Group();
  private inquiry=new THREE.Group(); private rig=new THREE.Group(); private wave=new THREE.Group(); private panel=new THREE.Group(); private tub=new THREE.Group(); private toy=new THREE.Group(); private pillars=new THREE.Group(); private lifeboat=new THREE.Group(); private panelLights:THREE.Mesh[]=[]; private mountains=new THREE.Group(); private shore=new THREE.Group(); private reef=new THREE.Group(); private iceberg=new THREE.Group(); private lifebuoy=new THREE.Group(); private eggbox=new THREE.Group(); private church=new THREE.Group(); private coastHouses=new THREE.Group(); private dog=new THREE.Group(); private light2=new THREE.Group(); private heli=new THREE.Group(); private rotor:THREE.Mesh|null=null; private smoke:THREE.Mesh[]=[]; private cargo=new THREE.Group(); private goldBars:THREE.Mesh[]=[]; private cottonRain:THREE.Mesh[]=[];
  private bridgeG=new THREE.Group(); private midDeck=new THREE.Group(); private pierFull:THREE.Group[]=[];
  private rubble=new THREE.Group(); private ship=new THREE.Group(); private cars:THREE.Group[]=[];
  private ferry=new THREE.Group(); private analogy=new THREE.Group(); private plank:THREE.Mesh|null=null;
  private stools:THREE.Group[]=[]; private mem12=new THREE.Group(); private crane=new THREE.Group();
  private streaks:THREE.Mesh[]=[]; private hillsG=new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (same rig/look as the template) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const dirt = lam("dirtRoad", () => ({ color: "#b08a5e" }));
    const soil = lam("gardenSoil", () => ({ color: "#7a5638" }));
    const wood = lam("wood", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const cream = lam("farmCream", () => ({ color: "#f2e3c2" }));
    const white = lam("paintWhite", () => ({ color: "#f7f2e4" }));
    const roofM = lam("farmRoof", () => ({ map: rep(roofHD("#a34a3a"), 3, 2) }));
    const facade = lam("farmFacade", () => ({ map: facadeHD("farm", 11, 4.6, { wall: "#f2e3c2", shutter: "#3e7d86", door: true }) }));
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#aeb6bd", specular: "#d8dde2", shininess: 45 }), 0.15);
    const steelDark = twoTone(new THREE.MeshPhongMaterial({ color: "#6e767e", specular: "#a8b0b8", shininess: 40 }), 0.15);
    const olive = lam("bombOlive", () => ({ color: "#75824f" }));
    const yellow = lam("bombBand", () => ({ color: "#e8b93a" }));
    const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#7fb6c9", specular: "#ffffff", shininess: 80 }), 0.1);
    const craterM = lam("craterSoil", () => ({ color: "#6e4e30" }));
    const craterIn = lam("craterInner", () => ({ color: "#4e3620" }));

    // ---- ground: sand beach, sea, town, lighthouse, pond lawn ----
    const sand = lam("beachSand", () => ({ color: "#2e6b8a" }));
    const sandWet = lam("wetSand", () => ({ color: "#3a7d9c" }));
    const marsh = lam("marshGrass", () => ({ color: "#2a6484" }));
    const b = new Batch();
    b.add(quadUp(-900, 900, -900, 900, 450, 450, -0.6), lam("deepSea", () => ({ color: "#2a6484" })));
    b.add(quadUp(-220, 220, -18, -12, 60, 2, 0.0), sand);                    // mud bank
    b.add(quadUp(-220, 220, -13, -11.5, 60, 1, 0.02), sandWet);                  // wet band
    b.add(quadUp(-220, 220, -70, -14, 60, 10, 0.01), lam("townGrass", () => ({ color: "#35748f" })));
    b.add(quadUp(-220, 220, 58, 120, 60, 8, -0.1), marsh);                    // far marsh shore
    b.add(quadUp(POND_AT[0] - 30, POND_AT[0] + 30, POND_AT[2] - 30, POND_AT[2] + 30, 15, 15, 0.01), lam("parkGrass", () => ({ color: "#86b364" })));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", POND_AT[0] + Math.cos(a) * 17, 0, POND_AT[2] + Math.sin(a) * 15, 7 + (i % 4));
    }
    for (const dx of [-8, -4.5, 5.5, 9]) prop(b, kit, "hedge", POND_AT[0] + dx, 0, POND_AT[2] + 11.5, 1.5);
    for (let i = 0; i < 16; i++)
      prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], POND_AT[0] - 7 + (i % 8) * 2, 0, POND_AT[2] + 8.6 + Math.floor(i / 8) * 1.4, 0.55);
    b.build(R);
    // sea (Wassaw Sound): translucent so the sinking bomb reads in cutaway shots
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 260),
      new THREE.MeshLambertMaterial({ color: "#2f7fa3", transparent: false, opacity: 1 }));
    this.sea.rotation.x = -Math.PI / 2;
    this.sea.position.set(0, -0.25, 30);
    this.sea.receiveShadow = true;
    R.add(this.sea);
    // silt bed under the sound + mud mounds (bomb sleeps here)
    {
      const S = this.siltBed;
      const bed = mesh(new THREE.PlaneGeometry(120, 60), lam("silt", () => ({ color: "#6e6248" })), 0, -10.5, 42);
      bed.rotation.x = -Math.PI / 2; S.add(bed);
      for (let i = 0; i < 26; i++) {
        const x = -40 + ((i * 67) % 800) / 10, z = 20 + ((i * 43) % 380) / 10;
        if (false) continue;
        const mound = mesh(new THREE.SphereGeometry(1.2 + ((i * 29) % 40) / 22, 10, 7), lam("siltDark", () => ({ color: "#6e5a3e" })), x, -10.6, z);
        mound.scale.y = 0.38; S.add(mound);
      }
      // seaweed tufts
      for (let i = 0; i < 20; i++) {
        const x = -34 + ((i * 53) % 720) / 10, z = 22 + ((i * 31) % 340) / 10;
        const weed = mesh(new THREE.ConeGeometry(0.28, 2.8, 6), lam("seaweed", () => ({ color: "#2e6b4a" })), x, -9.2, z);
        weed.rotation.z = ((i * 17) % 40) / 100 - 0.2; S.add(weed);
      }
      // underwater backdrop so cutaway shots read as below the surface, not sky
      const back = new THREE.Mesh(new THREE.PlaneGeometry(220, 30),
        new THREE.MeshBasicMaterial({ color: "#2e6b7a", fog: false }));
      back.position.set(0, 0, 58); this.uwBack = back; back.rotation.y = Math.PI;
      back.layers.set(NOINK);
      S.add(back);
      R.add(S);
    }
    // lighthouse (Tybee light: black/white bands)
    {
      const L = this.light2; L.position.set(-36, 0, -44); L.scale.setScalar(0.85);
      for (let i = 0; i < 5; i++) {
        const seg = mesh(new THREE.CylinderGeometry(2.5 - i * 0.22, 2.72 - i * 0.22, 3.6, 18),
          i % 2 ? lam("lhBlack", () => ({ color: "#2c2c34" })) : white, 0, 1.8 + i * 3.6, 0);
        L.add(seg);
      }
      L.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 14), glass, 0, 19.4, 0));
      const cap = mesh(new THREE.ConeGeometry(2.1, 1.8, 14), lam("lhCap", () => ({ color: "#2c2c34" })), 0, 21.2, 0);
      L.add(cap);
      L.add(mesh(boxGeo(V(-2.6, 0, -2.2), V(2.6, 3.2, 2.2), 0), cream, 4.6, 0, 0));
      L.visible=true; R.add(L);
    }
    // beach umbrellas + towels
    for (const [x, z, col] of [[-10, 4, "#e2453c"], [8, 2, "#3e7d86"], [16, 9, "#e8b93a"], [-18, 9, "#7b5ac9"]] as const) {
      const U = new THREE.Group(); U.position.set(x, 0, z); U.rotation.z = 0.14; U.visible=false;
      U.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), wood, 0, 1.3, 0));
      U.add(mesh(new THREE.ConeGeometry(1.9, 0.7, 12), lam("umb" + col, () => ({ color: col })), 0, 2.7, 0));
      R.add(U);
      const towel = mesh(boxGeo(V(-0.8, 0, -1.6), V(0.8, 0.05, 1.6), 0), lam("towel" + col, () => ({ color: col })), x + 1.8, 0.03, z + 0.6);
      towel.rotation.y = 0.4; towel.visible=false; R.add(towel);
    }
    // analogy pond: murky disc + muddy rim + reeds
    {
      const pondM = mesh(new THREE.CircleGeometry(3.9, 30), lam("pondWater", () => ({ color: "#7fb069" })), POND_AT[0], 0.3, POND_AT[2]);
      pondM.rotation.x = -Math.PI / 2; pondM.visible=false; R.add(pondM);
      const rim = mesh(new THREE.TorusGeometry(3.9, 0.45, 8, 32), lam("pondMud", () => ({ color: "#7a5c38" })), POND_AT[0], 0.22, POND_AT[2]);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 0.5); rim.visible=false; R.add(rim);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const reed = mesh(new THREE.ConeGeometry(0.16, 1.5, 6), lam("reed", () => ({ color: "#5e8c46" })),
          POND_AT[0] + Math.cos(a) * 4.4, 0.75, POND_AT[2] + Math.sin(a) * 4.4);
        reed.rotation.z = Math.cos(a) * 0.16; reed.visible=false; R.add(reed);
      }
    }
    // search boats (two) with cabin + mast
    for (const [x, z, yaw] of [[-8, 30, 0.35], [20, 40, -0.3]] as const) {
      const Bt = new THREE.Group(); Bt.position.set(x, 0, z); Bt.rotation.y = yaw;
      const hull = mesh(boxGeo(V(-4.4, -0.7, -1.5), V(4.4, 0.8, 1.5), 0), lam("hullGrey", () => ({ color: "#7e8894" })));
      const bow = mesh(new THREE.ConeGeometry(1.5, 3, 4), lam("hullGrey", () => ({ color: "#7e8894" })), 5.6, 0.05, 0);
      bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.55);
      const cabin = mesh(boxGeo(V(-2.6, 0.8, -1.15), V(0.4, 2.5, 1.15), 0), white);
      const win = mesh(boxGeo(V(-2.45, 1.7, -1.2), V(0.25, 2.3, 1.2), 0), glass);
      const mast = mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 6), wood, 1.8, 3, 0);
      Bt.add(hull, bow, cabin, win, mast);
      Bt.visible = false;
      this.boats.push(Bt); R.add(Bt);
    }
    // search blimp
    {
      const Bl = this.blimp;
      const env = mesh(new THREE.CapsuleGeometry(2.6, 8, 8, 18), lam("blimpSilver", () => ({ color: "#c8ccd2" })));
      env.rotation.z = Math.PI / 2; Bl.add(env);
      const stripe = mesh(new THREE.CylinderGeometry(2.66, 2.66, 1.2, 18, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -1.5, 0, 0);
      stripe.rotation.z = Math.PI / 2; Bl.add(stripe);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.4, 0, -0.08), V(0.8, 2.0, 0.08), 0), lam("blimpSilver", () => ({ color: "#c8ccd2" })), -6.4, 0.5, 0);
        fin.rotation.x = (i * Math.PI) / 2; Bl.add(fin);
      }
      Bl.add(mesh(boxGeo(V(-1.8, -3.6, -0.9), V(1.8, -2.5, 0.9), 0), steelDark));
      Bl.position.set(-14, 24, 44);
      Bl.visible = false;
      R.add(Bl);
    }
    // ---- B-47 Stratojet ----
    {
      const B = this.bomber;
      const fus = mesh(new THREE.CylinderGeometry(1.55, 1.25, 26, 20), steel);
      fus.rotation.z = Math.PI / 2; B.add(fus);
      const nose = mesh(new THREE.SphereGeometry(1.55, 20, 14), steel, 13, 0, 0); nose.scale.set(1.5, 1, 1); B.add(nose);
      const canopy = mesh(new THREE.SphereGeometry(1.05, 18, 12), glass, 11.4, 1.05, 0); canopy.scale.set(1.9, 0.8, 0.95); B.add(canopy);
      const tailCone = mesh(new THREE.CylinderGeometry(1.25, 0.35, 6, 16), steel, -15.5, 0.35, 0);
      tailCone.rotation.z = Math.PI / 2 - 0.12; B.add(tailCone);
      const wing = mesh(boxGeo(V(-3.4, -0.16, -11), V(3.4, 0.16, 11), 0), steel, 0.5, 1.15, 0);
      B.add(wing);
      for (const sgn of [-1, 1]) {
        const tip = mesh(boxGeo(V(-2.2, -0.13, 0), V(2.2, 0.13, 5), 0), steel, -2.6, 1.3, sgn * 12.5);
        tip.rotation.y = sgn * 0.5; B.add(tip);
        for (const [pz, px] of [[4, 2.6], [7.5, 0.6], [10.5, -1.6]] as const) {
          const pod = mesh(new THREE.CylinderGeometry(0.62, 0.55, 4.6, 14), steelDark, px, 0.1, sgn * pz);
          pod.rotation.z = Math.PI / 2; B.add(pod);
          const intake = mesh(new THREE.CircleGeometry(0.5, 14), lam("intake", () => ({ color: "#22262c" })), px + 2.32, 0.1, sgn * pz);
          intake.rotation.y = Math.PI / 2; B.add(intake);
        }
      }
      const fin = mesh(boxGeo(V(-3.2, 0, -0.16), V(1.6, 4.6, 0.16), 0), steel, -16.5, 1.2, 0);
      fin.rotation.z = 0.35; B.add(fin);
      const stab = mesh(boxGeo(V(-1.5, -0.12, -5.5), V(1.5, 0.12, 5.5), 0), steel, -17.5, 3.4, 0);
      B.add(stab);
      const stripe = mesh(new THREE.CylinderGeometry(1.58, 1.58, 1.1, 20, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -8, 0, 0);
      stripe.rotation.z = Math.PI / 2; B.add(stripe);
      for (const sgn of [-1, 1]) {
        const door = mesh(boxGeo(V(-3.6, -0.08, 0), V(3.6, 0.08, 1.5), 0), steelDark, 1, -1.5, sgn * 0.75);
        B.add(door); this.bayDoors.push(door);
      }
      this.warnLight = mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshBasicMaterial({ color: "#ff3b30" }), 9.2, 1.9, -1.2);
      this.warnLight.visible = false;
      B.add(this.warnLight);
      B.position.set(-26, 30, 0);
      R.add(B);
    }
    // ---- F-86 Sabre fighter ----
    {
      const F = this.fighter;
      const fus = mesh(new THREE.CylinderGeometry(0.95, 0.7, 11, 16), steel);
      fus.rotation.z = Math.PI / 2; F.add(fus);
      const nose = mesh(new THREE.SphereGeometry(0.95, 16, 12), steel, 5.5, 0, 0); nose.scale.set(1.2, 1, 1); F.add(nose);
      const intake = mesh(new THREE.CircleGeometry(0.62, 16), lam("intake", () => ({ color: "#22262c" })), 6.55, 0, 0);
      intake.rotation.y = Math.PI / 2; F.add(intake);
      const canopy = mesh(new THREE.SphereGeometry(0.72, 16, 12), glass, 3.4, 0.75, 0); canopy.scale.set(1.8, 0.8, 0.9); F.add(canopy);
      const wing = mesh(boxGeo(V(-2.0, -0.12, -5.6), V(2.0, 0.12, 5.6), 0), steel, -0.4, -0.25, 0);
      F.add(wing);
      const fin = mesh(boxGeo(V(-2.0, 0, -0.12), V(0.9, 2.7, 0.12), 0), lam("sabreRed", () => ({ color: "#c0353a" })), -5.2, 0.6, 0);
      fin.rotation.z = 0.4; F.add(fin);
      const stab = mesh(boxGeo(V(-1.0, -0.1, -3.2), V(1.0, 0.1, 3.2), 0), steel, -5.6, 1.6, 0);
      F.add(stab);
      F.visible = false;
      R.add(F);
    }
    // ---- Mark 15 bomb ----
    {
      const M = this.bomb;
      const body = mesh(new THREE.CapsuleGeometry(1.05, 3.4, 8, 18), olive);
      body.rotation.z = Math.PI / 2; M.add(body);
      const band = mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.7, 18, 1, true), yellow, 1.4, 0, 0);
      band.rotation.z = Math.PI / 2; M.add(band);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.1, 0, -0.07), V(0.5, 1.5, 0.07), 0), olive, -2.9, 0.4, 0);
        fin.rotation.x = (i * Math.PI) / 2; M.add(fin);
      }
      R.add(M);
    }

    // ---- Zond 5 props ----
    {
      const moonM=new THREE.MeshBasicMaterial({color:"#e9e4d8"}); const craterM2=new THREE.MeshBasicMaterial({color:"#c9c2b2"});
      const mm=mesh(new THREE.SphereGeometry(11,28,20),moonM); this.moon.add(mm);
      for(const [x,y,r] of [[-4,3,2.2],[3,5,1.6],[5,-2,2.6],[-2,-5,1.8],[0,0,1.2]] as const){
        const c=mesh(new THREE.CircleGeometry(r,18),craterM2,x,y,10.4); this.moon.add(c);
      }
      R.add(this.moon);
      const em=mesh(new THREE.SphereGeometry(6,24,18),new THREE.MeshBasicMaterial({color:"#3e7fd2"})); this.earth.add(em);
      for(const [x,y,r] of [[-2,1.5,2],[2.5,-1,1.7],[0.5,3,1.3]] as const){
        const c=mesh(new THREE.CircleGeometry(r,16),new THREE.MeshBasicMaterial({color:"#5e9b4a"}),x,y,5.7); this.earth.add(c);
      }
      R.add(this.earth);
      // capsule: sphere + cone + antenna + window
      const capBody=mesh(new THREE.SphereGeometry(2.6,24,18),steel); this.capsule.add(capBody);
      const capTop=mesh(new THREE.CylinderGeometry(1.1,2.0,2.2,18),steelDark,0,2.8,0); this.capsule.add(capTop);
      const win2=mesh(new THREE.CircleGeometry(0.75,18),glass,0,0.7,2.55); this.capsule.add(win2);
      const ant=mesh(new THREE.CylinderGeometry(0.06,0.06,3.4,6),steelDark,1.8,3.6,0); ant.rotation.z=-0.5; this.capsule.add(ant);
      const dish=mesh(new THREE.ConeGeometry(1.1,0.7,16),white,2.7,5.1,0); dish.rotation.z=-0.9; this.capsule.add(dish);
      const band2=mesh(new THREE.CylinderGeometry(2.64,2.64,0.8,24,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,-1.2,0); this.capsule.add(band2);
      R.add(this.capsule);
      // parachute
      const canopy2=mesh(new THREE.SphereGeometry(4.2,20,10,0,Math.PI*2,0,Math.PI/2),lam("chuteOrange",()=>({color:"#e8732c"})),0,5.5,0);
      canopy2.scale.y=0.55; this.chute.add(canopy2);
      for(const a of [0,1.57,3.14,4.71]){const line=mesh(new THREE.CylinderGeometry(0.04,0.04,5.6,4),steelDark,Math.cos(a)*2,2.8,Math.sin(a)*2);line.rotation.z=Math.cos(a)*0.65;line.rotation.x=-Math.sin(a)*0.65;this.chute.add(line);}
      this.chute.visible=false; R.add(this.chute);
      // Proton rocket
      const core=mesh(new THREE.CylinderGeometry(1.7,1.9,26,18),white,0,13,0); this.rocket.add(core);
      const nose2=mesh(new THREE.ConeGeometry(1.7,5,18),lam("sovRed",()=>({color:"#c0353a"})),0,28.5,0); this.rocket.add(nose2);
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const bst=mesh(new THREE.CylinderGeometry(0.85,1.0,13,12),steel,Math.cos(a)*2.6,6.5,Math.sin(a)*2.6);this.rocket.add(bst);
        const tip=mesh(new THREE.ConeGeometry(0.85,2.4,12),steelDark,Math.cos(a)*2.6,14.2,Math.sin(a)*2.6);this.rocket.add(tip);}
      const stripe2=mesh(new THREE.CylinderGeometry(1.74,1.74,2.2,18,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,20,0); this.rocket.add(stripe2);
      this.flame=mesh(new THREE.ConeGeometry(2.4,9,16),new THREE.MeshBasicMaterial({color:"#ffb03a"}),0,-4.5,0);
      this.flame.rotation.x=Math.PI; this.flame.visible=false; this.rocket.add(this.flame);
      // launch tower
      const tower=mesh(boxGeo(V(-0.4,0,-0.4),V(0.4,24,0.4),0),steelDark,5.5,12,0); this.rocket.add(tower);
      for(let i=0;i<5;i++){const arm=mesh(boxGeo(V(0,-0.18,-0.18),V(4.2,0.18,0.18),0),steelDark,1.2,4+i*5,0);this.rocket.add(arm);}
      R.add(this.rocket);
      // tortoises x2
      for(let k=0;k<2;k++){
        const T=new THREE.Group();
        const shell=mesh(new THREE.SphereGeometry(1.35,20,14),lam("shell"+k,()=>({color:k?"#7d8c46":"#8c9a52"})),0,0.75,0);
        shell.scale.set(1.25,0.62,1); T.add(shell);
        const rim2=mesh(new THREE.TorusGeometry(1.32,0.22,8,22),lam("shellRim",()=>({color:"#c9b078"})),0,0.55,0);
        rim2.rotation.x=Math.PI/2; rim2.scale.set(1.25,1,0.6); T.add(rim2);
        for(const [x,z,r] of [[-0.6,0,0.5],[0.5,0.4,0.42],[0.4,-0.5,0.42]] as const){
          const spot=mesh(new THREE.CircleGeometry(r,12),lam("shellSpot",()=>({color:"#5e6b34"})),x,1.52,z); spot.rotation.x=-Math.PI/2; T.add(spot);
        }
        const head=mesh(new THREE.SphereGeometry(0.48,14,10),lam("tortSkin",()=>({color:"#a8b878"})),1.85,0.65,0); T.add(head);
        for(const dz of [-0.22,0.22]){const eye=mesh(new THREE.SphereGeometry(0.09,8,8),lam("eyeBlk",()=>({color:"#1c1c22"})),2.22,0.85,dz);T.add(eye);}
        for(const [x,z] of [[-1.1,-0.95],[-1.1,0.95],[1.05,-0.95],[1.05,0.95]] as const){
          const leg=mesh(new THREE.CylinderGeometry(0.3,0.36,0.7,10),lam("tortSkin",()=>({color:"#a8b878"})),x,0.35,z); T.add(leg);
        }
        this.torts.push(T); R.add(T);
      }
      // lettuce pile
      for(let i=0;i<7;i++){const leaf=mesh(new THREE.SphereGeometry(0.55,10,8),lam("lettuce",()=>({color:"#7fc24e"})),((i*37)%10)/5-1,0.3,((i*53)%10)/5-1);leaf.scale.y=0.45;this.lettuce.add(leaf);}
      this.lettuce.visible=false; R.add(this.lettuce);
      // bowl analogy at PARK
      this.bowl.position.set(POND_AT[0],0,POND_AT[2]+7);
      const bowlM=mesh(new THREE.CylinderGeometry(3.6,1.6,1.7,26,1,true),lam("bowlBlue",()=>({color:"#dfeaf4"})),0,1.15,0);
      (bowlM.material as THREE.Material).side=THREE.DoubleSide; this.bowl.add(bowlM);
      const bowlIn=mesh(new THREE.CircleGeometry(3.55,26),lam("bowlIn",()=>({color:"#bfe3f2"})),0,1.95,0); bowlIn.rotation.x=-Math.PI/2; this.bowl.add(bowlIn);
      const base=mesh(new THREE.CylinderGeometry(1.7,1.9,0.4,20),lam("bowlBlue",()=>({color:"#dfeaf4"})),0,0.2,0); this.bowl.add(base);
      this.ball=mesh(new THREE.SphereGeometry(0.62,16,12),lam("ballRed",()=>({color:"#ffffff"})),0,2.4,0); this.bowl.add(this.ball);
      this.bowl.visible=false; R.add(this.bowl);
      // stars
      for(let i=0;i<90;i++){
        const a=(i*137.5)%360*Math.PI/180, y=18+((i*53)%70), d=260+((i*31)%120);
        const st=mesh(new THREE.SphereGeometry(0.7,6,6),new THREE.MeshBasicMaterial({color:"#ffffff"}),Math.cos(a)*d,y,Math.sin(a)*d);
        st.castShadow=false; this.stars.add(st);
      }
      R.add(this.stars);
    }

    // ---- Eastland steamboat ----
    {
      const B=this.boat;
      const hullM=lam("sophiaHull",()=>({color:"#23262e"}));
      const whiteM=lam("eastWhite",()=>({color:"#f2ead8"}));
      const trimM=lam("sophiaTrim",()=>({color:"#b03a34"}));
      const deckM=lam("eastDeck",()=>({map:planksHD()}));
      const darkM=lam("eastDark",()=>({color:"#2c2c34"}));
      const hull=mesh(boxGeo(V(-21,-1.2,-4.2),V(17,2.6,4.2),0),hullM); B.add(hull);
      const bow=mesh(new THREE.ConeGeometry(4.2,9,4),hullM,21.5,0.7,0);
      bow.rotation.z=-Math.PI/2; bow.rotation.y=Math.PI/4; bow.scale.set(1,1,0.62); B.add(bow);
      const stern=mesh(boxGeo(V(-23,-0.6,-3.6),V(-21,2.6,3.6),0),hullM); B.add(stern);
      // decks + cabins
      const deck1=mesh(boxGeo(V(-20,2.6,-4.6),V(18,3.05,4.6),0),deckM); B.add(deck1);
      const cab1=mesh(boxGeo(V(-18,3.05,-3.4),V(14,5.5,3.4),0),whiteM); B.add(cab1);
      const win1=mesh(boxGeo(V(-17.6,4.15,3.4),V(13.6,5.05,3.52),0),glass); B.add(win1);
      const win1b=mesh(boxGeo(V(-17.6,4.15,-3.52),V(13.6,5.05,-3.4),0),glass); B.add(win1b);
      const deck2=mesh(boxGeo(V(-19,5.5,-4.3),V(16,5.9,4.3),0),deckM); B.add(deck2);
      const cab2=mesh(boxGeo(V(-16,5.9,-2.9),V(11,8.1,2.9),0),whiteM); B.add(cab2);
      const win2=mesh(boxGeo(V(-15.6,6.9,2.9),V(10.6,7.7,3.02),0),glass); B.add(win2);
      const deck3=mesh(boxGeo(V(-17.5,8.1,-3.9),V(14,8.45,3.9),0),deckM); B.add(deck3);
      const pilot=mesh(boxGeo(V(8,8.45,-2),V(13,11,2),0),whiteM); B.add(pilot);
      const pilotWin=mesh(boxGeo(V(8.4,9.7,2),V(12.6,10.6,2.12),0),glass); B.add(pilotWin);
      const pilotRoof=mesh(boxGeo(V(7.6,11,-2.4),V(13.4,11.35,2.4),0),trimM); B.add(pilotRoof);
      // single funnel with Danish-red band
      {
        const stack=mesh(new THREE.CylinderGeometry(1.25,1.45,10.5,18),darkM,2.5,12.5,0); B.add(stack);
        const crown=mesh(new THREE.CylinderGeometry(1.55,1.3,1.2,18,1,true),darkM,2.5,18.0,0); B.add(crown);
        const band=mesh(new THREE.CylinderGeometry(1.34,1.34,1.1,18,1,true),lam("funnelBuff",()=>({color:"#c8102e"})),2.5,15.9,0); B.add(band);
        // foremast + mainmast with yards (foremast is the callback image)
        for(const mx of [15.5,-15]){
          B.add(mesh(new THREE.CylinderGeometry(0.14,0.22,17,8),wood,mx,15,0));
          B.add(mesh(boxGeo(V(-0.09,0,-2.6),V(0.09,0.18,2.6),0),wood,mx,19.5,0));
          B.add(mesh(boxGeo(V(-0.09,0,-1.9),V(0.09,0.18,1.9),0),wood,mx,16.8,0));
        }
        // lit portholes along the black hull (her lights, hook line)
        const portM=new THREE.MeshBasicMaterial({color:"#ffd98a"});
        for(let px=-18;px<=15;px+=2.4){
          const port=mesh(new THREE.CircleGeometry(0.34,12),portM,px,1.35,4.24); port.castShadow=false; B.add(port);
        }
        // white sheer stripe
        B.add(mesh(boxGeo(V(-21,2.25,4.18),V(17,2.6,4.26),0),whiteM));
      }
      // paddle wheels + housings
      for(const dz of [-5.4,5.4]){
        
        const W=new THREE.Group(); W.position.set(-3,3.4,dz+(dz>0?0.85:-0.85));
        const rim=mesh(new THREE.TorusGeometry(3.1,0.28,8,24),trimM); W.add(rim);
        for(let i=0;i<8;i++){const sp=mesh(boxGeo(V(-3.1,-0.22,-0.18),V(3.1,0.22,0.18),0),wood); sp.rotation.z=i*Math.PI/8; W.add(sp);}
        const hub=mesh(new THREE.CylinderGeometry(0.55,0.55,0.7,12),darkM); hub.rotation.x=Math.PI/2; W.add(hub);
        this.wheels.push(W); B.add(W);
      }
      // rails on hurricane deck
      for(let x=-17;x<=13.5;x+=2.2){
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,3.8));
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,-3.8));
      }
      B.add(mesh(boxGeo(V(-17.5,9.42,3.74),V(14,9.55,3.86),0),darkM));
      B.add(mesh(boxGeo(V(-17.5,9.42,-3.86),V(14,9.55,-3.74),0),darkM));
      // many lifeboats + rafts piled on top deck (1915 Seamen's Act)
      for(const lz of [-2.2,2.2]) for(let li=0;li<5;li++){
        const lb=new THREE.Group(); lb.position.set(-14+li*6.4,9.0,lz);
        lb.add(mesh(boxGeo(V(-2.7,-0.35,-0.9),V(2.7,0.45,0.9),0),whiteM));
        lb.add(mesh(boxGeo(V(-2.7,0.45,-0.9),V(2.7,0.62,0.9),0),trimM));
        const lbBow=mesh(new THREE.ConeGeometry(0.9,1.6,4),whiteM,3.4,0.05,0);
        lbBow.rotation.z=-Math.PI/2; lbBow.rotation.y=Math.PI/4; lbBow.scale.set(1,1,0.55); lb.add(lbBow);
        B.add(lb);
        const raft=mesh(boxGeo(V(-2.2,0,-0.8),V(2.2,0.35,0.8),0),lam("raftWood",()=>({color:"#7a8894"})),-14+li*6.4,10.15,lz);
        B.add(raft);
      }
      // flag staff + plain ensign (no text)
      B.add(mesh(new THREE.CylinderGeometry(0.07,0.07,6,6),wood,-19,11,0));
      const flag=mesh(boxGeo(V(0,-0.75,-0.04),V(2.6,0.75,0.04),0),lam("ensign",()=>({color:"#c8102e"})),-19,13.2,0);
      B.add(flag);
      B.add(mesh(boxGeo(V(0.72,-0.75,0.04),V(1.08,0.75,0.09),0),whiteM,-19,13.2,0));
      B.add(mesh(boxGeo(V(0,-0.18,0.04),V(2.6,0.18,0.09),0),whiteM,-19,13.2,0));
      B.traverse(o=>{o.frustumCulled=false;});
      R.add(B);
      // fire cones + steam/smoke puffs (posed in update)
      for(let i=0;i<19;i++){
        const cone=mesh(new THREE.ConeGeometry(0.85+((i*37)%10)/14,6.5+((i*53)%10)/1.7,9),
          new THREE.MeshBasicMaterial({color:i%3===0?"#ff6a1c":i%2?"#ff8a2c":"#ffc23a"}),-15+i*1.65,11.5,((i*29)%5)-2);
        cone.castShadow=false; this.fire.add(cone);
      }
      this.fire.visible=false; R.add(this.fire);
      for(let i=0;i<14;i++){
        const puff=mesh(new THREE.SphereGeometry(1.6+((i*41)%10)/5,12,10),
          new THREE.MeshBasicMaterial({color:"#f4f1ea",transparent:true,opacity:0.5}),0,14,0);
        puff.castShadow=false; puff.visible=false; puff.layers.set(NOINK); this.steamPuffs.push(puff); R.add(puff);
      }
      for(let i=0;i<10;i++){
        const sm=mesh(new THREE.SphereGeometry(2+((i*31)%10)/4,12,10),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.26}),0,16,0);
        sm.castShadow=false; sm.visible=false; sm.layers.set(NOINK); this.smoke.push(sm); R.add(sm);
      }
    }

    // ---- Richard Montgomery cargo: cotton bales, oil barrels, shell crates, gold crates ----
    {
      const G=this.cargo;
      const cottonM=lam("cottonBale",()=>({color:"#f2ead8"}));
      const strapM=lam("baleStrap",()=>({color:"#8c6a4a"}));
      const oilM=lam("oilBarrel",()=>({color:"#3d5a6b"}));
      const crateM=lam("shellCrate",()=>({color:"#7d8c46"}));
      const goldM=new THREE.MeshBasicMaterial({color:"#f2c14e"});
      for(let i=0;i<14;i++){
        const x=-15+(i%7)*4.6, y=9.0+Math.floor(i/7)*1.5, z=(i%2?2.1:-2.1);
        G.add(mesh(boxGeo(V(-1.9,-0.65,-1.1),V(1.9,0.65,1.1),0),cottonM,x,y,z));
        G.add(mesh(boxGeo(V(-0.18,-0.68,-1.14),V(0.18,0.68,1.14),0),strapM,x,y,z));
      }
      for(let i=0;i<8;i++){
        const x=-13+i*3.8;
        G.add(mesh(new THREE.CylinderGeometry(0.75,0.75,1.9,14),oilM,x,9.0,-3.3));
        G.add(mesh(boxGeo(V(-1.1,-0.7,-0.9),V(1.1,0.7,0.9),0),crateM,x+1.6,9.0,3.3));
      }
      for(let i=0;i<5;i++){
        G.add(mesh(boxGeo(V(-1.0,-0.55,-0.8),V(1.0,0.55,0.8),0),lam("goldCrate",()=>({color:"#a97c50"})),-8+i*4.2,11.2,0));
        G.add(mesh(boxGeo(V(-0.85,0.55,-0.3),V(0.85,0.95,0.3),0),goldM,-8+i*4.2,11.2,0));
      }
      G.traverse(o=>{o.frustumCulled=false;});
      this.boat.add(G);
      // falling gold bars + burning cotton (posed in update, world space)
      for(let i=0;i<26;i++){
        const bar=mesh(boxGeo(V(-0.85,-0.22,-0.32),V(0.85,0.22,0.32),0),goldM,0,20,0);
        bar.castShadow=false; bar.visible=false; this.goldBars.push(bar); R.add(bar);
      }
      for(let i=0;i<20;i++){
        const bale=mesh(boxGeo(V(-1.1,-0.5,-0.7),V(1.1,0.5,0.7),0),
          new THREE.MeshBasicMaterial({color:"#ffffff"}),0,20,0);
        bale.castShadow=false; bale.visible=false; bale.layers.set(NOINK); this.cottonRain.push(bale); R.add(bale);
      }
    }
    // ---- boiler close-up group (shot 4, on dock at z=8) ----
    {
      const G=this.boiler; G.position.set(0,0,8);
      const iron=twoTone(new THREE.MeshPhongMaterial({color:"#6e767e",specular:"#a8b0b8",shininess:40}),0.15);
      const ironD=lam("boilerDark",()=>({color:"#3d444c"}));
      for(const dz of [-2.6,0,2.6]){
        const cyl=mesh(new THREE.CylinderGeometry(1.45,1.45,10,20),iron,0,1.9,dz);
        cyl.rotation.z=Math.PI/2; G.add(cyl);
        const cap=mesh(new THREE.SphereGeometry(1.45,18,12),ironD,5,1.9,dz); cap.scale.x=0.45; G.add(cap);
        for(const bx of [-3.6,-1.2,1.2,3.6]){
          const band=mesh(new THREE.TorusGeometry(1.47,0.09,8,24),ironD,bx,1.9,dz);
          band.rotation.y=Math.PI/2; G.add(band);
        }
      }
      // patch plate + rivets on front boiler
      const patch=mesh(boxGeo(V(-1.7,-1.05,0),V(1.7,1.05,0.16),0),lam("patchPlate",()=>({color:"#9aa2ab"})),0.4,1.95,4.02);
      G.add(patch);
      for(let i=0;i<8;i++){
        const riv=mesh(new THREE.SphereGeometry(0.13,8,8),ironD,-1.1+(i%4)*1.0,1.25+Math.floor(i/4)*1.4,4.2);
        G.add(riv);
      }
      // steam leak jet origin marker pipes + gauge
      const pipe=mesh(new THREE.CylinderGeometry(0.28,0.28,3.2,10),iron,3.8,4.4,0); G.add(pipe);
      const gauge=mesh(new THREE.CylinderGeometry(0.62,0.62,0.22,18),lam("gaugeFace",()=>({color:"#f7f2e4"})),3.8,6.2,0.4);
      gauge.rotation.x=Math.PI/2.4; G.add(gauge);
      const needle=mesh(boxGeo(V(-0.05,0,0),V(0.05,0.5,0.06),0),lam("needleRed",()=>({color:"#c0353a"})),3.8,6.25,0.72);
      needle.rotation.z=-0.9; G.add(needle);
      // brick base
      G.add(mesh(boxGeo(V(-5.6,0,-4.4),V(5.6,0.75,4.4),0),lam("boilerBrick",()=>({color:"#9a5a48"}))));
      G.visible=false; R.add(G);
    }
    // ---- bookcase analogy (park): every book on the TOP shelf, then it tips ----
    {
      const G=this.kettle; G.position.set(POND_AT[0],0,POND_AT[2]+4); G.rotation.y=Math.PI;
      const frameM=lam("caseWood",()=>({map:planksHD()}));
      const darkW=lam("caseDark",()=>({color:"#6e4e30"}));
      // narrow bookcase: sides, back, 4 shelves (pivot at base for tipping)
      for(const sx of [-2.2,2.2]) G.add(mesh(boxGeo(V(sx-0.16,0,-0.75),V(sx+0.16,7.2,0.75),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,0,-0.92),V(2.36,7.2,-0.72),0),darkW));
      G.add(mesh(boxGeo(V(-2.36,7.05,-0.85),V(2.36,7.35,0.85),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,-0.05,-0.85),V(2.36,0.28,0.85),0),frameM));
      const shelfY=[1.9,3.7,5.5];
      for(const y of shelfY) G.add(mesh(boxGeo(V(-2.2,y,-0.72),V(2.2,y+0.18,0.72),0),frameM));
      // books: ALL on top shelf (5.68..), lower shelves empty; a few leaning
      const cols=["#f2ead8","#e8dcc2","#f7f2e4","#e8b93a","#f2ead8","#d9c9a8","#f2ead8","#e8732c"];
      let bx2=-1.95;
      for(let i=0;i<13;i++){
        const w=0.26+((i*37)%10)/38, h=1.05+((i*53)%10)/16;
        const bk=mesh(boxGeo(V(-w/2,0,-0.5),V(w/2,h,0.5),0),new THREE.MeshBasicMaterial({color:cols[i%8]}),bx2+w/2,5.68,0);
        if(i>=11) bk.rotation.z=-0.38;
        G.add(bk); bx2+=w+0.045;
      }
      // second row stacked flat on top of the case
      for(let i=0;i<4;i++){
        const bk=mesh(boxGeo(V(-0.85,0,-0.55),V(0.85,0.3,0.55),0),new THREE.MeshBasicMaterial({color:cols[(i+3)%8]}),-0.9+i*0.55,7.35+i*0.31,0);
        bk.rotation.y=(i-1.5)*0.16; G.add(bk);
      }
      // one lonely book on the bottom shelf for contrast
      G.add(mesh(boxGeo(V(-0.16,0,-0.5),V(0.16,1.1,0.5),0),lam("bookLow",()=>({color:"#8a8494"})),-1.7,0.28,0));
      for(let i=0;i<8;i++){
        const puff=mesh(new THREE.SphereGeometry(0.42,10,8),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.8}),0,8,0);
        puff.castShadow=false; puff.visible=false; this.kettleSteam.push(puff); G.add(puff);
      }
      G.visible=false; R.add(G);
    }
    // ---- memorial wreath + flowers (bank) ----
    {
      const G=this.memorial; G.position.set(0,0,-10);
      const wreath=mesh(new THREE.TorusGeometry(1.35,0.34,10,26),lam("wreathGreen",()=>({color:"#3f6b3a"})),0,1.7,0);
      G.add(wreath);
      const cols=["#e2453c","#f4f1ea","#e8b93a","#c25a7a"];
      for(let i=0;i<16;i++){
        const a=i/16*Math.PI*2;
        G.add(mesh(new THREE.SphereGeometry(0.24,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          Math.cos(a)*1.35,1.7+Math.sin(a)*1.35,0.34));
      }
      G.add(mesh(new THREE.CylinderGeometry(0.09,0.09,1.6,8),wood,0,0.55,-0.2));
      G.add(mesh(boxGeo(V(-9,-0.35,-3.4),V(9,0.05,3.4),0),lam("memDeck",()=>({color:"#6e7a86"})),0,0,0));
      for(let i=0;i<12;i++){
        G.add(mesh(new THREE.SphereGeometry(0.3,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          -3.4+i*0.62,0.32,0.9+((i*29)%3)*0.35));
      }
      G.visible=false; R.add(G);
    }
    // ---- deck platform (shots 5/9: captains / Tabberer rescue) ----
    {
      const G=this.inquiry; G.position.set(0,0,16);
      G.add(mesh(boxGeo(V(-16,-0.5,-3.6),V(16,0.1,3.6),0),lam("deckGrey",()=>({color:"#5a6a76"}))));
      G.add(mesh(boxGeo(V(-16,0.1,3.3),V(16,0.85,3.55),0),lam("deckRail",()=>({color:"#46525e"}))));
      const mast2=mesh(new THREE.CylinderGeometry(0.14,0.2,7,8),wood,11,3.5,-1); mast2.rotation.z=0.5; G.add(mast2);
      G.visible=false; R.add(G);
    }
    // ---- inquiry table (unused) ----
    {
      const G=new THREE.Group(); G.position.set(0,-60,-14);
      G.add(mesh(boxGeo(V(-4.2,1.0,-1.3),V(4.2,1.24,1.3),0),lam("inqTable",()=>({map:planksHD()}))));
      for(const [lx,lz] of [[-3.8,-1],[3.8,-1],[-3.8,1],[3.8,1]] as const)
        G.add(mesh(boxGeo(V(lx-0.14,0,lz-0.14),V(lx+0.14,1.0,lz+0.14),0),wood));
      for(let i=0;i<5;i++){
        const paper=mesh(boxGeo(V(-0.85,0,-0.6),V(0.85,0.05,0.6),0),lam("paperW",()=>({color:"#f7f2e4"})),-2.8+i*1.45,1.3,((i*37)%3-1)*0.3);
        paper.rotation.y=(i-2)*0.22; G.add(paper);
      }
      G.visible=false; R.add(G);
    }
    // ---- rescue helicopter (shot 8 winching) ----
    {
      const G=this.heli;
      const bodyM=lam("heliBody",()=>({color:"#e8b93a"})), darkM2=lam("heliDark",()=>({color:"#2c2c34"}));
      const body=mesh(new THREE.SphereGeometry(2.2,18,14),bodyM,0,0,0); body.scale.set(1.5,0.85,0.9); G.add(body);
      const glassM=mesh(new THREE.SphereGeometry(1.15,14,10),lam("heliGlass",()=>({color:"#7fb6d9"})),2.2,0.25,0); glassM.scale.set(0.8,0.75,0.85); G.add(glassM);
      const tail=mesh(boxGeo(V(-7.5,-0.28,-0.28),V(-2.6,0.28,0.28),0),bodyM); G.add(tail);
      G.add(mesh(boxGeo(V(-7.9,0,-0.12),V(-7.3,1.7,0.12),0),darkM2));
      this.rotor=mesh(boxGeo(V(-6.5,0,-0.32),V(6.5,0.09,0.32),0),darkM2,0,2.15,0); G.add(this.rotor);
      G.add(mesh(new THREE.CylinderGeometry(0.16,0.16,0.8,8),darkM2,0,1.75,0));
      for(const dz of [-1.15,1.15]){ G.add(mesh(boxGeo(V(-2.2,-2.05,dz-0.09),V(2.4,-1.88,dz+0.09),0),darkM2)); }
      const cable=mesh(new THREE.CylinderGeometry(0.045,0.045,13,6),darkM2,0.6,-8.4,0); G.add(cable);
      const hook=mesh(new THREE.SphereGeometry(0.42,10,8),lam("hookOrange",()=>({color:"#e8732c"})),0.6,-15.1,0); G.add(hook);
      G.visible=false; R.add(G);
    }
    // ---- Vanderbilt Reef rocks (snow-capped) + Lynn Canal mountains ----
    {
      const rockM=lam("reefRock",()=>({color:"#b9d9ea"}));
      const snowM=lam("snowCap",()=>({color:"#f4f7fa"}));
      const rocks:[number,number,number,number][]=[[-14,5.5,3.2,2.2],[-6,6.5,4.2,3.0],[3,6.8,4.6,3.4],[11,6.2,3.8,2.8],[18,5.2,2.8,2.0],[-19,4.6,2.4,1.7],[7,-6.4,3.6,2.6],[-9,-6.2,3.0,2.2],[16,-5.6,2.6,1.9]];
      for(const [x,z,r,h] of rocks){
        const rock=mesh(new THREE.ConeGeometry(r,h*2,7),rockM,x,h-1.6,z); rock.rotation.y=x*0.7; this.reef.add(rock);
        const cap=mesh(new THREE.ConeGeometry(r*0.26,h*0.52,7),snowM,x,h*1.74-1.6,z); cap.rotation.y=x*0.7; this.reef.add(cap);
      }
      // foam ring at waterline
      const foam=mesh(new THREE.TorusGeometry(17,0.55,8,40),new THREE.MeshBasicMaterial({color:"#eef6fa",transparent:true,opacity:0.75}),0,-0.1,0);
      foam.rotation.x=Math.PI/2; foam.scale.set(1.25,0.55,0.5); foam.castShadow=false; this.reef.add(foam);
      R.add(this.reef);
      // snow mountains both sides of the canal (background -z and far +z edges)
      const mtnM=lam("mtnBlue",()=>({color:"#2f4d66"}));
      for(const [x,z,h,r] of [[-85,-95,52,46],[-30,-115,64,54],[35,-108,58,50],[92,-92,48,42],[-105,40,44,40],[108,48,46,42]] as const){
        const m=mesh(new THREE.ConeGeometry(r,h*0.78,9),mtnM,x,h*0.39-2,z); m.scale.x=1.7; m.rotation.y=x*0.13; m.castShadow=false; this.mountains.add(m);
        const cap=mesh(new THREE.ConeGeometry(r*0.30,h*0.24,9),snowM,x,h*0.66-2,z); cap.scale.x=1.7; cap.rotation.y=x*0.13; cap.castShadow=false; this.mountains.add(cap);
      }
      // dark pine shore strips
      const pineM=lam("pineDark",()=>({color:"#2e5a44"}));
      for(let i=0;i<26;i++){
        const x=-95+i*7.6+((i*37)%5), z=-62-((i*29)%14);
        const pine=mesh(new THREE.ConeGeometry(2.6,9+((i*41)%6),7),pineM,x,4.5,z); pine.castShadow=false; this.mountains.add(pine);
      }
    }
    R.add(this.mountains);
    // ---- English setter dog (sole survivor callback, memorial deck) ----
    {
      const G=this.dog;
      const fur=lam("dogFur",()=>({color:"#f2ead8"})), spot=lam("dogSpot",()=>({color:"#8a5a3c"}));
      const body=mesh(new THREE.CapsuleGeometry(0.42,0.85,6,12),fur,0,0.72,0); body.rotation.z=Math.PI/2; G.add(body);
      const patch=mesh(new THREE.SphereGeometry(0.4,12,10),spot,-0.25,0.92,0.18); patch.scale.set(1.1,0.55,0.8); G.add(patch);
      const head=mesh(new THREE.SphereGeometry(0.36,14,12),fur,0.85,1.05,0); G.add(head);
      const snout=mesh(new THREE.CapsuleGeometry(0.17,0.3,6,10),fur,1.22,0.95,0); snout.rotation.z=Math.PI/2; G.add(snout);
      G.add(mesh(new THREE.SphereGeometry(0.09,8,8),lam("dogNose",()=>({color:"#2c2c34"})),1.48,0.98,0));
      for(const dz of [-0.3,0.3]){
        const ear=mesh(new THREE.CapsuleGeometry(0.13,0.34,6,10),spot,0.68,0.95,dz); ear.rotation.x=dz>0?0.5:-0.5; G.add(ear);
        G.add(mesh(new THREE.SphereGeometry(0.07,8,8),lam("dogEye",()=>({color:"#1c1c22"})),1.08,1.16,dz*0.62));
      }
      for(const [lx,lz] of [[-0.55,-0.26],[-0.55,0.26],[0.5,-0.26],[0.5,0.26]] as const)
        G.add(mesh(new THREE.CylinderGeometry(0.11,0.13,0.62,8),fur,lx,0.31,lz));
      const tail=mesh(new THREE.CapsuleGeometry(0.1,0.55,6,10),fur,-0.95,0.95,0); tail.rotation.z=0.9; G.add(tail);
      G.position.set(4.6,0.1,-3.5); G.rotation.y=-0.5; G.scale.setScalar(2.3);
      G.visible=false; R.add(G);
    }

    // ---- iceberg + floes (Cape Farewell) ----
    {
      const iceM=lam("iceberg",()=>({color:"#eaf6fc"})); const iceB=lam("iceBlue",()=>({color:"#9fd0e8"}));
      const peaks:[number,number,number,number][]=[[0,0,11,17],[-9,-3,7,11],[9,-2,8,13],[-4,4,6,9],[6,5,5,8]];
      for(const [x,z,r,h] of peaks){
        const pk=mesh(new THREE.ConeGeometry(r,h,7),iceM,x,h/2-2.5,z); pk.rotation.y=x*0.4; pk.scale.z=0.75; this.iceberg.add(pk);
        const sh=mesh(new THREE.ConeGeometry(r*0.55,h*0.55,7),iceB,x+r*0.35,h*0.28-2.5,z+1.5); sh.rotation.y=x; this.iceberg.add(sh);
      }
      const base=mesh(new THREE.CylinderGeometry(15,17,2.4,9),iceB,0,-1.2,0); base.scale.z=0.72; this.iceberg.add(base);
      this.iceberg.position.set(24,0,-23); this.iceberg.scale.setScalar(1.15); this.iceberg.visible=false; R.add(this.iceberg);
    }
    // ---- lifebuoy (hook + Iceland + church callback) ----
    {
      const ring=mesh(new THREE.TorusGeometry(1.25,0.38,12,28),lam("buoyWhite",()=>({color:"#f7f2e4"})));
      this.lifebuoy.add(ring);
      for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;
        const seg=mesh(boxGeo(V(-0.42,-0.42,-0.42),V(0.42,0.42,0.42),0),lam("buoyRed",()=>({color:"#c8102e"})),Math.cos(a)*1.25,Math.sin(a)*1.25,0);
        seg.rotation.z=a; this.lifebuoy.add(seg);}
      this.lifebuoy.visible=false; R.add(this.lifebuoy);
    }
    // ---- egg box in a sink/bowl (compartment analogy) ----
    {
      const trayM=lam("eggTray",()=>({color:"#c9a876"})); const eggM=lam("eggWhite",()=>({color:"#f7ead2"}));
      this.eggbox.add(mesh(boxGeo(V(-3.4,-0.25,-1.7),V(3.4,0.25,1.7),0),trayM,0,0,0));
      for(let i=0;i<6;i++) for(let j=0;j<2;j++){
        const x=-2.75+i*1.1, z=-0.85+j*1.7;
        this.eggbox.add(mesh(new THREE.CylinderGeometry(0.42,0.28,0.55,10),trayM,x,0.35,z));
        const egg=mesh(new THREE.SphereGeometry(0.4,12,10),eggM,x,0.85,z); egg.scale.y=1.25; this.eggbox.add(egg);
      }
      // flooded cup: blue disc over first cups
      const flood=mesh(new THREE.CircleGeometry(1.05,18),lam("eggFlood",()=>({color:"#3a86a8"})),-2.4,0.62,0);
      flood.rotation.x=-Math.PI/2; this.eggbox.add(flood);
      this.eggbox.position.set(POND_AT[0],1.55,POND_AT[2]+7); this.eggbox.visible=false; R.add(this.eggbox);
    }
    // ---- Qaqortoq church + colourful Greenland coast houses ----
    {
      const wall=lam("churchWall",()=>({color:"#f2ead8"})); const roof=lam("churchRoof",()=>({color:"#8a3a34"}));
      this.church.add(mesh(boxGeo(V(-4,0,-3),V(4,5,3),0),wall));
      const rf=mesh(new THREE.ConeGeometry(4.6,3.2,4),roof,0,6.6,0); rf.rotation.y=Math.PI/4; rf.scale.set(1.25,1,0.85); this.church.add(rf);
      this.church.add(mesh(boxGeo(V(-1.1,0,-1.1),V(1.1,9,1.1),0),wall,-5.2,0,0));
      const sp=mesh(new THREE.ConeGeometry(1.7,3.4,4),roof,-5.2,10.7,0); sp.rotation.y=Math.PI/4; this.church.add(sp);
      for(const wx of [-2.4,0,2.4]) this.church.add(mesh(boxGeo(V(wx-0.55,2.2,3),V(wx+0.55,4.1,3.12),0),glass));
      this.church.position.set(-15,0,-24); this.church.visible=false; R.add(this.church);
      const cols=["#c94f42","#e8b93a","#3e7d86","#e8732c","#5e9b4a","#f2ead8","#7b5ac9","#d96a8a"];
      for(let i=0;i<9;i++){
        const x=-34+i*8.5, h=3.6+((i*37)%3);
        this.coastHouses.add(mesh(boxGeo(V(-2.6,0,-2),V(2.6,h,2),0),lam("gh"+i,()=>({color:cols[i%8]})),x,0,-36-((i*29)%3)*3));
        const rf2=mesh(new THREE.ConeGeometry(3.4,1.9,4),lam("ghr",()=>({color:"#4a3a34"})),x,h+0.95,-36-((i*29)%3)*3);
        rf2.rotation.y=Math.PI/4; rf2.scale.set(1.15,1,0.85); this.coastHouses.add(rf2);
      }
      this.coastHouses.visible=false; R.add(this.coastHouses);
    }

    // ---- Tasman Bridge semi-submersible rig ----
    {
      const G=this.rig;
      const pontM=lam("pontoonTeal",()=>({color:"#2e7d86"})), colM=lam("columnCream",()=>({color:"#f0e2c4"})),
        deckM2=lam("rigDeck",()=>({color:"#b8553a"})), derrM=lam("derrickYellow",()=>({color:"#e8b93a"})),
        accM=lam("accommWhite",()=>({color:"#f7f2e4"})), darkM3=lam("rigDark",()=>({color:"#2c343c"})),
        orangeM=lam("lifeboatOrange",()=>({color:"#e8732c"})), redM=lam("rigRed",()=>({color:"#c0392b"}));
      // two pontoons (ballast tanks), partly submerged
      for(const pz of [-9,9]){
        const pon=mesh(new THREE.CapsuleGeometry(2.7,33,8,16),pontM,0,-1.05,pz);
        pon.rotation.z=Math.PI/2; G.add(pon);
        G.add(mesh(boxGeo(V(-17,0.45,pz-0.5),V(17,1.05,pz+0.5),0),redM));
      }
      // eight columns + red waterline bands + front cross-braces
      for(const cx of [-16,-5.5,5.5,16]) for(const cz of [-9,9]){
        G.add(mesh(new THREE.CylinderGeometry(1.75,1.95,12.6,16),colM,cx,6.1,cz));
        G.add(mesh(new THREE.CylinderGeometry(1.86,1.86,1.1,16,1,true),redM,cx,1.1,cz));
      }
      for(const [x0,x1] of [[-16,-5.5],[-5.5,5.5],[5.5,16]] as const){
        const brace=mesh(boxGeo(V(-0.32,-0.32,-0.32),V(0.32,0.32,0.32),0),darkM3,(x0+x1)/2,6,9);
        brace.scale.set(1,15.5,1); brace.rotation.z=Math.atan2(x1-x0,11); G.add(brace);
        const brace2=brace.clone(); brace2.rotation.z=-Math.atan2(x1-x0,11); G.add(brace2);
      }
      // main deck + edge stripe + rails
      G.add(mesh(boxGeo(V(-20,12.2,-13),V(20,14.2,13),0),deckM2));
      G.add(mesh(boxGeo(V(-20,13.7,12.9),V(20,14.2,13.25),0),accM));
      for(let x=-19;x<=19;x+=2.4) G.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.0,6),darkM3,x,14.7,12.7));
      G.add(mesh(boxGeo(V(-19.5,15.15,12.62),V(19.5,15.3,12.78),0),darkM3));
      // accommodation block + windows
      G.add(mesh(boxGeo(V(-19,14.2,-8),V(-9,19.2,4),0),accM));
      G.add(mesh(boxGeo(V(-19.4,19.2,-8.4),V(-8.6,19.7,4.4),0),redM));
      for(let i=0;i<4;i++) for(let j=0;j<2;j++)
        G.add(mesh(boxGeo(V(-18+i*2.4,15.6+j*2,4),V(-16.6+i*2.4,16.7+j*2,4.14),0),glass));
      // helipad
      const heli=mesh(new THREE.CylinderGeometry(4.6,4.6,0.35,24),darkM3,-14,14.4,8.2); G.add(heli);
      const hring=mesh(new THREE.TorusGeometry(3.4,0.18,8,28),accM,-14,14.62,8.2); hring.rotation.x=Math.PI/2; G.add(hring);
      // derrick (drilling tower) centre-right
      for(const [lx,lz] of [[-2.6,-2.6],[2.6,-2.6],[-2.6,2.6],[2.6,2.6]] as const){
        const leg=mesh(boxGeo(V(-0.3,0,-0.3),V(0.3,16,0.3),0),derrM,4+lx*0.72,14.2,0+lz*0.72);
        leg.rotation.z=lx>0?0.11:-0.11; leg.rotation.x=lz>0?-0.11:0.11; G.add(leg);
      }
      for(let i=0;i<5;i++){const y=16.5+i*3.1, w=4.6-i*0.55;
        G.add(mesh(boxGeo(V(4-w/2,y,2.35-i*0.28),V(4+w/2,y+0.32,2.65-i*0.28),0),derrM));
        G.add(mesh(boxGeo(V(4-w/2,y,-2.65+i*0.28),V(4+w/2,y+0.32,-2.35+i*0.28),0),derrM));}
      G.add(mesh(boxGeo(V(2.6,30,-1.4),V(5.4,31.2,1.4),0),redM));
      G.add(mesh(new THREE.CylinderGeometry(0.09,0.09,9,6),darkM3,4,25.5,0));
      // crane
      G.add(mesh(new THREE.CylinderGeometry(0.55,0.75,9,10),derrM,16.5,18.5,-8));
      const boom=mesh(boxGeo(V(-0.3,-0.3,-0.3),V(0.3,0.3,0.3),0),derrM,12.5,24.5,-8);
      boom.scale.set(1,13,1); boom.rotation.z=0.85; G.add(boom);
      // deck containers / equipment
      const contCols=["#3e7d86","#e8732c","#5e9b4a","#7b5ac9"];
      for(let i=0;i<4;i++) G.add(mesh(boxGeo(V(-2.6,0,-1.4),V(2.6,2.2,1.4),0),lam("cont"+i,()=>({color:contCols[i]})),-4+i*5.6,14.2,-9.5));
      for(let i=0;i<3;i++) G.add(mesh(new THREE.CylinderGeometry(1.1,1.1,3.2,12),accM,10+i*3.2,15.8,-9));
      // orange lifeboats on davits, front deck edge (empty)
      for(const lx of [-2,8]){
        const lb=mesh(new THREE.CapsuleGeometry(1.05,4.6,8,14),orangeM,lx,12.6,14.6);
        lb.rotation.z=Math.PI/2; G.add(lb);
        G.add(mesh(boxGeo(V(lx-2.6,12.9,13.9),V(lx+2.6,13.7,15.3),0),accM));
        for(const dx of [-2.4,2.4]) G.add(mesh(new THREE.CylinderGeometry(0.09,0.09,3.4,6),darkM3,lx+dx,13.8,13.9));
      }
      // ballast control room on front-right column, portholes facing camera;
      // the right-hand porthole is the broken one (dark, larger)
      G.add(mesh(boxGeo(V(10,4.6,6.4),V(17.4,9.6,11.2),0),accM));
      G.add(mesh(boxGeo(V(9.7,9.6,6.1),V(17.7,10.15,11.5),0),redM));
      for(const [px,broken] of [[11.8,false],[14.2,false],[16.4,true]] as const){
        const rim=mesh(new THREE.TorusGeometry(broken?0.95:0.72,0.16,8,20),darkM3,px,7.4,11.28); G.add(rim);
        const gl=mesh(new THREE.CircleGeometry(broken?0.92:0.68,20),
          broken?lam("brokenGlass",()=>({color:"#141a20"})):glass,px,7.4,11.26); G.add(gl);
      }
      // anchor chains into the sea
      for(const [cx,cz] of [[-16,9],[16,9],[-16,-9],[16,-9]] as const){
        const ch=mesh(new THREE.CylinderGeometry(0.14,0.14,17,6),darkM3,cx*1.28,2.2,cz*1.35);
        ch.rotation.z=cx>0?-0.72:0.72; ch.rotation.x=cz>0?0.35:-0.35; G.add(ch);
      }
      G.traverse(o=>{o.frustumCulled=false;});
      R.add(G);
    }
    // ---- storm wave (crest + foam) ----
    {
      const waveM=lam("stormWave",()=>({color:"#2f7fa3"})), foamM=lam("waveFoam",()=>({color:"#eef6fa"}));
      const body=mesh(new THREE.SphereGeometry(9,20,14),waveM,0,0,0);
      body.scale.set(1.25,0.85,0.55); this.wave.add(body);
      const crest=mesh(new THREE.ConeGeometry(5.5,9,10),waveM,-5,6.5,0);
      crest.rotation.z=0.75; crest.scale.z=0.5; this.wave.add(crest);
      for(let i=0;i<12;i++){
        const fm=mesh(new THREE.SphereGeometry(0.55+((i*37)%10)/11,10,8),foamM,-9+i*1.65,6.8+((i*29)%4)*0.55,2.6-((i*17)%3));
        this.wave.add(fm);
      }
      this.wave.visible=false; R.add(this.wave);
    }
    // ---- ballast control panel close-up ----
    {
      const G=this.panel; G.position.set(0,0,8);
      const wallM=lam("panelWall",()=>({color:"#7d94a4"})), panelM=lam("panelDark",()=>({color:"#26313c"}));
      G.add(mesh(boxGeo(V(-7.5,0,-1.6),V(7.5,9.4,-0.9),0),wallM));
      G.add(mesh(boxGeo(V(-5.4,2.2,-0.9),V(5.4,7.6,0.1),0),panelM));
      G.add(mesh(boxGeo(V(-7.5,-0.4,-1.6),V(7.5,0.05,4.6),0),lam("panelFloor",()=>({color:"#4a5a66"}))));
      // mimic-board lights (blink red/green in update: valves opening/closing)
      for(let r2=0;r2<3;r2++) for(let c2=0;c2<8;c2++){
        const li=mesh(new THREE.SphereGeometry(0.3,10,8),
          new THREE.MeshBasicMaterial({color:(r2+c2)%2?"#ff5147":"#51d88a"}),-4.2+c2*1.2,6.7-r2*1.25,0.28);
        li.castShadow=false; this.panelLights.push(li); G.add(li);
      }
      // gauges + valve wheels + pipes
      for(const gx of [-3.4,0,3.4]){
        const gg=mesh(new THREE.CylinderGeometry(0.72,0.72,0.2,18),lam("gaugeFace2",()=>({color:"#f7f2e4"})),gx,3.1,0.25);
        gg.rotation.x=Math.PI/2; G.add(gg);
        const wheel=mesh(new THREE.TorusGeometry(0.85,0.14,8,20),lam("valveRed",()=>({color:"#c0392b"})),gx,1.35,0.75);
        G.add(wheel);
        G.add(mesh(new THREE.CylinderGeometry(0.16,0.16,2.2,8),lam("pipeGrey",()=>({color:"#8a97a3"})),gx,0.6,0.2));
      }
      // seawater pool on the floor
      const pool=mesh(new THREE.CircleGeometry(5.6,24),lam("panelPool",()=>({color:"#3a86a8"})),0,0.1,1.8);
      pool.rotation.x=-Math.PI/2; pool.scale.set(1.25,0.62,1); G.add(pool);
      // broken porthole in the side wall, sea jetting in
      const rim2=mesh(new THREE.TorusGeometry(1.0,0.18,8,20),lam("rigDark2",()=>({color:"#2c343c"})),6.3,7.6,-0.7);
      G.add(rim2);
      G.add(mesh(new THREE.CircleGeometry(0.96,20),lam("brokenGlass2",()=>({color:"#141a20"})),6.3,7.6,-0.78));
      G.visible=false; R.add(G);
    }
    // ---- bathtub + toy rig analogy (park) ----
    {
      const G=this.tub; G.position.set(POND_AT[0],0,POND_AT[2]+4);
      const tubM=lam("tubWhite",()=>({color:"#f7f2e4"})), waterM=lam("tubWater",()=>({color:"#7fc4de"}));
      G.add(mesh(boxGeo(V(-5.2,0.5,-2.7),V(5.2,2.3,2.7),0),tubM));
      G.add(mesh(boxGeo(V(-4.8,2.05,-2.3),V(4.8,2.42,2.3),0),waterM));
      G.add(mesh(boxGeo(V(-5.5,2.3,-3.0),V(5.5,2.62,3.0),0),tubM));
      for(const [fx,fz] of [[-4.4,-2],[4.4,-2],[-4.4,2],[4.4,2]] as const)
        G.add(mesh(new THREE.CylinderGeometry(0.28,0.36,0.55,8),lam("tubFoot",()=>({color:"#8a97a3"})),fx,0.28,fz));
      // faucet
      G.add(mesh(new THREE.CylinderGeometry(0.17,0.17,2.6,8),lam("faucet",()=>({color:"#aeb6bd"})),-5.6,3.4,0));
      const spout=mesh(new THREE.CylinderGeometry(0.15,0.15,1.7,8),lam("faucet",()=>({color:"#aeb6bd"})),-4.85,4.65,0);
      spout.rotation.z=Math.PI/2; G.add(spout);
      for(const dz of [-0.85,0.85]) G.add(mesh(new THREE.SphereGeometry(0.34,10,8),
        lam(dz<0?"tapBlue":"tapRed",()=>({color:dz<0?"#3e7fd2":"#c0392b"})),-5.6,4.15,dz));
      // bubbles
      for(let i=0;i<16;i++){
        const bb=mesh(new THREE.SphereGeometry(0.16+((i*31)%10)/42,8,8),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.75}),
          -4.2+((i*67)%84)/10,2.62,-1.9+((i*43)%38)/10);
        bb.castShadow=false; G.add(bb);
      }
      // toy rig: two floats, columns, deck, tiny derrick (tilts in update)
      const T=this.toy; T.position.set(0,2.45,0);
      for(const fz of [-1.25,1.25]){
        const fl=mesh(new THREE.CapsuleGeometry(0.42,4.6,6,12),
          lam(fz>0?"toyFloatHot":"toyFloat",()=>({color:fz>0?"#e8732c":"#2e7d86"})),0,0,fz);
        fl.rotation.z=Math.PI/2; T.add(fl);
      }
      for(const cx of [-2.2,2.2]) for(const cz of [-1.25,1.25])
        T.add(mesh(new THREE.CylinderGeometry(0.2,0.24,1.5,8),lam("toyCol",()=>({color:"#f0e2c4"})),cx,0.85,cz));
      T.add(mesh(boxGeo(V(-3.1,1.55,-1.9),V(3.1,1.95,1.9),0),lam("toyDeck",()=>({color:"#b8553a"}))));
      T.add(mesh(boxGeo(V(-2.9,1.95,-1.2),V(-1.3,2.9,0.6),0),lam("toyAcc",()=>({color:"#f7f2e4"}))));
      for(const [lx,lz] of [[-0.7,-0.7],[0.7,-0.7],[-0.7,0.7],[0.7,0.7]] as const){
        const leg=mesh(boxGeo(V(-0.09,0,-0.09),V(0.09,2.6,0.09),0),lam("toyDerr",()=>({color:"#e8b93a"})),1.1+lx*0.7,1.95,lz*0.7);
        leg.rotation.z=lx>0?0.14:-0.14; T.add(leg);
      }
      T.add(mesh(boxGeo(V(0.55,4.45,-0.45),V(1.65,4.85,0.45),0),lam("toyTop",()=>({color:"#c0392b"}))));
      G.add(T);
      G.visible=false; R.add(G);
    }
    // ---- Tasman Bridge memorial: two white pillars + plaque (St John's) ----
    {
      const G=this.pillars; G.position.set(0,0,-17);
      const pilM=lam("pillarWhite",()=>({color:"#f2ead8"}));
      for(const px of [-2.6,2.6]){
        const pil=mesh(new THREE.CylinderGeometry(0.85,1.5,13.5,4),pilM,px,6.75,0);
        pil.rotation.y=Math.PI/4; pil.rotation.z=px<0?0.045:-0.045; G.add(pil);
      }
      G.add(mesh(boxGeo(V(-1.9,0.4,-0.35),V(1.9,3.1,0.35),0),lam("plaqueDark",()=>({color:"#33404c"}))));
      for(let i=0;i<5;i++) G.add(mesh(boxGeo(V(-1.55,2.55-i*0.42,0.36),V(1.55,2.72-i*0.42,0.42),0),
        lam("plaqueLine",()=>({color:"#cfd8de"}))));
      G.add(mesh(boxGeo(V(-6.5,-0.35,-3),V(6.5,0.4,3),0),lam("memBase",()=>({color:"#8a97a3"}))));
      G.visible=false; R.add(G);
    }
    // ---- empty orange lifeboat (capsize shot, no people) ----
    {
      const G=this.lifeboat;
      const hull2=mesh(new THREE.CapsuleGeometry(1.25,5.2,8,14),lam("lbOrange",()=>({color:"#e8732c"})),0,0,0);
      hull2.rotation.z=Math.PI/2; G.add(hull2);
      G.add(mesh(boxGeo(V(-3.1,0.55,-1.05),V(3.1,1.45,1.05),0),lam("lbCanopy",()=>({color:"#f7f2e4"}))));
      G.add(mesh(boxGeo(V(-3.1,1.45,-1.05),V(3.1,1.72,1.05),0),lam("lbTop",()=>({color:"#c0392b"}))));
      G.visible=false; R.add(G);
    }

    // ---- St John's shore land (commission + memorial shots) ----
    {
      const land=mesh(boxGeo(V(-52,-0.35,-48),V(52,0.02,-3.5),0),lam("shoreGrass",()=>({color:"#7aa85c"})));
      this.shore.add(land);
      const quay=mesh(boxGeo(V(-52,-0.2,-4.6),V(52,0.22,-3.2),0),lam("quayStone",()=>({color:"#8a97a3"})));
      this.shore.add(quay);
      for(let i=0;i<10;i++){
        const pine2=mesh(new THREE.ConeGeometry(1.7,5.5+((i*37)%3),7),lam("shorePine",()=>({color:"#2e5a44"})),-42+i*9.3,2.7,-30-((i*29)%3)*4);
        this.shore.add(pine2);
      }
      this.shore.visible=false; R.add(this.shore);
    }

    // ---- Tasman Bridge world: bridge, ship, cars, ferry, analogy, memorial ----
    {
      const conc=lam("tbConcrete",()=>({color:"#c9c2b2"})), concD=lam("tbConcreteD",()=>({color:"#a89f8c"})),
        roadM=lam("tbRoad",()=>({color:"#3c434c"})), railM=lam("tbRail",()=>({color:"#7d8894"})),
        lineM=lam("tbLine",()=>({color:"#f4f1ea"})), lampM=new THREE.MeshBasicMaterial({color:"#ffd9a0"});
      const deckSeg=(x0:number,x1:number)=>{
        const G=new THREE.Group(); G.position.set((x0+x1)/2,13,0); const w=x1-x0;
        G.add(mesh(boxGeo(V(-w/2,-1.7,-3.6),V(w/2,-0.25,3.6),0),conc));
        G.add(mesh(boxGeo(V(-w/2,-0.25,-4.1),V(w/2,0.05,4.1),0),roadM));
        for(const rz of [-3.95,3.95]){
          G.add(mesh(boxGeo(V(-w/2,0.55,rz-0.09),V(w/2,0.72,rz+0.09),0),railM));
          for(let x=-w/2+0.6;x<w/2;x+=2.4) G.add(mesh(boxGeo(V(x,0.05,rz-0.07),V(x+0.14,0.6,rz+0.07),0),railM));
        }
        for(let x=-w/2+1;x<w/2-1;x+=3) G.add(mesh(boxGeo(V(x,0.06,-0.14),V(x+1.6,0.1,0.14),0),lineM));
        for(let x=-w/2+3;x<w/2;x+=12){
          G.add(mesh(new THREE.CylinderGeometry(0.09,0.11,3.4,6),railM,x,1.7,3.7));
          const bulb=mesh(new THREE.SphereGeometry(0.34,10,8),lampM,x,3.55,3.7); bulb.castShadow=false; G.add(bulb);
        }
        return G;
      };
      this.bridgeG.add(deckSeg(-54,-12), deckSeg(24,54));
      this.midDeck=deckSeg(-12,24); this.bridgeG.add(this.midDeck);
      const pier=(x:number)=>{
        const G=new THREE.Group(); G.position.set(x,0,0);
        for(const pz of [-2.5,2.5]) G.add(mesh(new THREE.CylinderGeometry(1.05,1.25,11.4,12),conc,0,5.7,pz));
        G.add(mesh(boxGeo(V(-1.7,10.6,-4),V(1.7,11.5,4),0),concD));
        G.add(mesh(boxGeo(V(-2.4,-0.6,-4.4),V(2.4,0.5,4.4),0),concD));
        return G;
      };
      for(const px of [-36,-24,-12,24,36]) this.bridgeG.add(pier(px));
      for(const px of [0,12]){ const pf=pier(px); this.pierFull.push(pf); this.bridgeG.add(pf); }
      // rubble chunks in the river under the gap
      for(let i=0;i<14;i++){
        const r=mesh(boxGeo(V(-1.4,-0.7,-1),V(1.4,0.7,1),0),i%2?conc:concD,-8+i*2.6,0.1,((i*37)%7)-3);
        r.rotation.set(i*0.3,i*0.7,i*0.2); this.rubble.add(r);
      }
      this.bridgeG.add(this.rubble);
      // approach land + green hills (Mount Wellington side, background)
      const landM=lam("tbLand",()=>({color:"#6fa354"})), hillM=lam("tbHill",()=>({color:"#3d6b3a"}));
      for(const sx of [-1,1]){
        const land=mesh(boxGeo(V(-26,-1,-15),V(26,2.2,15),0),landM,sx*82,0,0); this.hillsG.add(land);
        const ramp=mesh(boxGeo(V(-14,-0.8,-4.1),V(14,0.1,4.1),0),roadM,sx*64,8.2,0);
        ramp.rotation.z=sx*0.34; ramp.visible=false; this.hillsG.add(ramp);
      }
      for(const [hx,hz,hr,hh] of [[-95,-165,72,30],[0,-185,90,36],[95,-165,72,28],[-120,150,66,22],[120,150,66,20]] as const){
        const h=mesh(new THREE.SphereGeometry(1,24,14),hillM,hx,-4,hz); h.scale.set(hr,hh,hr*0.62); h.castShadow=false; this.hillsG.add(h);
      }
      R.add(this.bridgeG,this.hillsG);
      // bulk carrier Lake Illawarra (length along z, bow toward -z)
      {
        const G=this.ship;
        const hullM=lam("tbHull",()=>({color:"#5a3a34"})), rustM=lam("tbRust",()=>({color:"#9a4a34"})),
          hatchM=lam("tbHatch",()=>({color:"#7d8894"})), supM=lam("tbSup",()=>({color:"#f2ead8"}));
        G.add(mesh(boxGeo(V(-5,-2.2,-19),V(5,2.2,19),0),hullM));
        G.add(mesh(boxGeo(V(-5.15,1.5,-19),V(5.15,2.3,19),0),rustM));
        const bow=mesh(new THREE.ConeGeometry(5,9,4),hullM,0,0,-23); bow.rotation.x=-Math.PI/2; bow.rotation.y=Math.PI/4; bow.scale.set(1,1,0.62); G.add(bow);
        for(let i=0;i<4;i++) G.add(mesh(boxGeo(V(-4.2,2.3,-15+i*8.4),V(4.2,3.6,-8.6+i*8.4),0),hatchM));
        G.add(mesh(boxGeo(V(-4.4,2.3,14.5),V(4.4,8.6,19),0),supM));
        for(let i=0;i<4;i++) G.add(mesh(boxGeo(V(-3.6+i*1.9,6.9,14.35),V(-2.3+i*1.9,8,14.5),0),glass));
        const fun=mesh(new THREE.CylinderGeometry(1.5,1.7,4.6,14),rustM,0,10.6,17.4); G.add(fun);
        G.add(mesh(new THREE.CylinderGeometry(0.12,0.16,9,6),railM,0,6.5,-17.5));
        G.add(mesh(new THREE.CylinderGeometry(0.12,0.16,7,6),railM,0,5.5,11));
        R.add(G);
      }
      // cars (1970s sedans, model along +x)
      const carCols=["#e8e2d2","#c94f42","#3e7d86","#e8b93a","#7b5ac9","#5e9b4a"];
      for(let i=0;i<6;i++){
        const C=new THREE.Group(); const cm=lam("tbCar"+i,()=>({color:carCols[i]}));
        C.add(mesh(boxGeo(V(-2.2,0.35,-0.95),V(2.2,1.05,0.95),0),cm));
        C.add(mesh(boxGeo(V(-1.25,1.05,-0.85),V(0.95,1.72,0.85),0),cm));
        C.add(mesh(boxGeo(V(-1.1,1.18,-0.88),V(0.8,1.62,0.88),0),glass));
        for(const [wx,wz] of [[-1.45,-0.95],[-1.45,0.95],[1.45,-0.95],[1.45,0.95]] as const){
          const wh=mesh(new THREE.CylinderGeometry(0.42,0.42,0.28,14),lam("tbTyre",()=>({color:"#22262c"})),wx,0.42,wz);
          wh.rotation.x=Math.PI/2; C.add(wh);
        }
        for(const hz of [-0.6,0.6]){ const hl=mesh(new THREE.SphereGeometry(0.17,8,8),lampM,2.24,0.78,hz); hl.castShadow=false; C.add(hl); }
        this.cars.push(C); R.add(C);
      }
      // ferry (white catamaran-ish, crosses along x)
      {
        const G=this.ferry; const wm=lam("tbFerry",()=>({color:"#f7f2e4"})), tm=lam("tbFerryTrim",()=>({color:"#c0392b"}));
        for(const fz of [-1.9,1.9]) G.add(mesh(boxGeo(V(-7,-0.7,fz-0.8),V(7,0.7,fz+0.8),0),tm));
        G.add(mesh(boxGeo(V(-6.6,0.7,-3),V(6.6,1.15,3),0),wm));
        G.add(mesh(boxGeo(V(-5.6,1.15,-2.6),V(5.6,3.5,2.6),0),wm));
        G.add(mesh(boxGeo(V(-5.6,2.2,2.55),V(5.6,3.15,2.68),0),glass));
        G.add(mesh(boxGeo(V(-6,3.5,-2.9),V(6,3.95,2.9),0),tm));
        G.visible=false; R.add(G);
      }
      // plank-on-two-stools analogy (park)
      {
        const G=this.analogy; G.position.set(POND_AT[0],0,POND_AT[2]+4);
        this.plank=mesh(boxGeo(V(-5.2,-0.22,-1.15),V(5.2,0.22,1.15),0),lam("tbPlank",()=>({color:"#c98d4e"})),0,2.55,0);
        G.add(this.plank);
        for(const sx of [-3.4,3.4]){
          const S=new THREE.Group(); S.position.set(sx,0,0.95);
          S.add(mesh(new THREE.CylinderGeometry(1.25,1.25,0.32,16),lam("tbStool",()=>({color:"#3e7d86"})),0,2.18,0));
          for(const [lx,lz] of [[-0.85,-0.85],[-0.85,0.85],[0.85,-0.85],[0.85,0.85]] as const)
            S.add(mesh(new THREE.CylinderGeometry(0.13,0.16,2.1,8),wood,lx,1.05,lz));
          this.stools.push(S); G.add(S);
        }
        // toy car resting on the plank
        const tc=mesh(boxGeo(V(-1.1,0,-0.55),V(1.1,0.62,0.55),0),lam("tbToyCar",()=>({color:"#c94f42"})),0,3.1,0);
        tc.name="toyCar"; G.add(tc);
        G.visible=false; R.add(G);
      }
      // memorial: plaque + twelve lights in an arc (Rosny Esplanade)
      {
        const G=this.mem12; G.position.set(0,0,-14);
        G.add(mesh(boxGeo(V(-2.4,0,-0.4),V(2.4,3.4,0.4),0),lam("tbPlaque",()=>({color:"#8a97a3"}))));
        for(let i=0;i<4;i++) G.add(mesh(boxGeo(V(-1.8,2.6-i*0.55,0.42),V(1.8,2.78-i*0.55,0.5),0),lam("tbPlaqueLine",()=>({color:"#e8e2d2"}))));
        for(let i=0;i<12;i++){
          const a=(i/11-0.5)*1.9, lx=Math.sin(a)*7.5, lz=2.6-Math.cos(a)*1.6;
          G.add(mesh(new THREE.CylinderGeometry(0.09,0.11,1.15,6),railM,lx,0.58,lz));
          const orb=mesh(new THREE.SphereGeometry(0.34,12,10),lampM,lx,1.42,lz); orb.castShadow=false; G.add(orb);
        }
        G.visible=false; R.add(G);
      }
      // rebuild crane on a barge
      {
        const G=this.crane;
        G.add(mesh(boxGeo(V(-9,-0.8,-4),V(9,0.8,4),0),lam("tbBarge",()=>({color:"#5a6a76"}))));
        G.add(mesh(new THREE.CylinderGeometry(0.7,0.95,17,10),lam("tbCrane",()=>({color:"#e8b93a"})),-5,8.5,0));
        const jib=mesh(boxGeo(V(-0.35,-0.35,-0.35),V(0.35,0.35,0.35),0),lam("tbCrane",()=>({color:"#e8b93a"})),2.5,19.5,0);
        jib.scale.set(1,19,1); jib.rotation.z=1.12; G.add(jib);
        G.add(mesh(new THREE.CylinderGeometry(0.05,0.05,9,5),railM,10.5,15,0));
        G.position.set(-4,0,24); G.scale.setScalar(0.8); G.visible=false; R.add(G);
      }
      // tidal current streaks
      for(let i=0;i<10;i++){
        const st=mesh(boxGeo(V(-2.6,-0.06,-0.28),V(2.6,0.06,0.28),0),
          new THREE.MeshBasicMaterial({color:"#dff2fa",transparent:true,opacity:0.65}),0,0.12,0);
        st.castShadow=false; st.visible=false; this.streaks.push(st); R.add(st);
      }
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- story state ----
    this.bomber.visible=false; this.fighter.visible=false; this.bomb.visible=false; this.blimp.visible=false;
    this.siltBed.visible=false; this.uwBack.visible=false;
    this.moon.visible=false; this.earth.visible=false; this.capsule.visible=false;
    this.rocket.visible=false; this.chute.visible=false;
    this.lettuce.visible=false; this.stars.visible=false;
    this.torts.forEach(T=>T.visible=false);
    const bx=0;
    // Tasman Bridge: hide every legacy group, pose bridge/ship/cars/ferry.
    this.boat.visible=false; this.cargo.visible=false;
    for(const W of this.wheels) W.visible=false;
    this.fire.visible=false; this.heli.visible=false; this.dog.visible=false;
    this.iceberg.visible=false; this.reef.visible=false; this.church.visible=false;
    this.eggbox.visible=false; this.bowl.visible=false; this.kettle.visible=false; this.boiler.visible=false;
    this.rig.visible=false; this.wave.visible=false; this.panel.visible=false;
    this.tub.visible=false; this.pillars.visible=false; this.lifeboat.visible=false;
    this.inquiry.visible=false; this.lifebuoy.visible=false;
    this.smoke.forEach(sm=>sm.visible=false);
    this.cottonRain.forEach(b=>b.visible=false);
    this.steamPuffs.forEach(p=>p.visible=false);
    this.goldBars.forEach(b=>b.visible=false);
    // collapse amount: 0 intact, 1 spans down
    let fall=0;
    if(id===1||[7,8,9,11].includes(id)) fall=1;
    else if(id===5) fall=0.38*smooth((tau-21.8)/2.2);
    else if(id===6) fall=0.38+0.62*smooth((tau-23.482)/2.0);
    else if(id===12) fall=1-smooth((tau-53.358)/2.6);
    this.bridgeG.visible=id!==10&&id!==13;
    this.hillsG.visible=id!==10&&id!==13;
    this.midDeck.position.set(6+2.2*fall,13-11.2*fall,-3*fall);
    this.midDeck.rotation.set(0.05*fall,0.04*fall,-0.16*fall);
    this.pierFull.forEach((pf,i)=>{ pf.scale.y=1-0.7*fall; pf.rotation.z=(i? -0.1:0.12)*fall; });
    this.rubble.visible=fall>0.35&&id!==12;
    // ship pose
    const shipOn=[1,3,4,5,6,7,8,9].includes(id);
    this.ship.visible=shipOn;
    if(shipOn){
      let sx=6,sz=20,sy=0.4+Math.sin(t*0.8)*0.12,roll=Math.sin(t*0.8)*0.015,yaw=0.03;
      if(id===1){sz=17;sy=-3.4;roll=0.34;yaw=0.1;}
      else if(id===3){const u=smooth((tau-10.026)/5.2);sz=64-20*u;sx=1+4*u;yaw=0.1-0.06*u;}
      else if(id===4){const u=smooth((tau-15.245)/4.2);sz=44-13*u;sx=5+1.2*u;yaw=0.04+0.07*u;}
      else if(id===5){const u=smooth((tau-19.446)/1.97),v=smooth((tau-21.417)/2.06);
        sz=31-9*u-4*v;sx=6.2;yaw=0.11-0.05*v;roll=Math.sin(t*0.9)*0.02+v*0.1;sy-=v*0.7;}
      else if(id===6){const u=smooth((tau-23.482)/4.8);sz=20-2*u;sy=0.2-2.4*u;roll=0.1+0.18*u;yaw=0.08;}
      else if(id===7){const u=smooth((tau-28.316)/4);sz=18;sy=-2.2-1.7*u;roll=0.28+0.08*u;yaw=0.09;}
      else {sz=18;sy=-4.1;roll=0.37;yaw=0.09;}
      this.ship.scale.setScalar(1.12); this.ship.position.set(sx,sy,sz); this.ship.rotation.set(roll,yaw+0.48,roll*0.35);
    }
    // tidal streaks while she drifts off course
    this.streaks.forEach((st,i)=>{
      st.visible=id===4;
      if(st.visible){const u=((t*0.16+i/10)%1);st.position.set(-16+((i*29)%34),0.14,46-u*44);st.rotation.y=1.35;}
    });
    // cars
    const stopped:[number,number,number][]=[[-13.9,1.9,0],[-19.6,1.9,0],[-25.4,1.9,0],[26.2,-1.9,Math.PI],[32,-1.9,Math.PI],[-31.2,1.9,0]];
    this.cars.forEach((C,i)=>{
      C.visible=id!==10&&id!==13;
      if(!C.visible) return;
      if([2,12,14].includes(id)){
        const dir=i%2? -1:1, lane=dir>0?1.9:-1.9;
        const span=96, x=((i*17+ (id===2? (tau-4.2)*7 : t*7))%span+span)%span-48;
        C.position.set(dir>0?x:-x,13.08,lane); C.rotation.set(0,dir>0?0:Math.PI,0);
      } else if(id===3||id===4){
        const x=-38+i*13+((tau*5)%13);
        C.position.set(x>44?x-78:x,13.08,i%2?-1.9:1.9); C.rotation.set(0,i%2?Math.PI:0,0);
      } else {
        const [cx,cz,ry]=stopped[i];
        C.position.set(cx,13.08,cz); C.rotation.set(0,ry,i===0?-0.055:0);
      }
    });
    // rescue boats near the sinking ship (empty, distant)
    this.boats.forEach((bt,i)=>{
      bt.visible=id===7;
      if(bt.visible){bt.scale.setScalar(1.15);bt.position.set(i?22:-13,Math.sin(t*0.9+i*2)*0.25,26-i*7);
        bt.rotation.set(Math.sin(t*0.9+i)*0.05,i?-0.7:0.8,0);}
    });
    // spray at the strike
    this.steamPuffs.forEach((puff,i)=>{
      const hit=id===5&&tau>21.35&&tau<24.2;
      puff.visible=hit;
      if(hit){const u=((t*0.55+i/14)%1);
        puff.position.set(2+((i*37)%9),3+u*7,4+u*4);
        const sc=0.28+u*0.55;puff.scale.set(sc,sc*0.72,sc);
        (puff.material as THREE.MeshBasicMaterial).opacity=0.3*(1-u);}
    });
    // plank analogy: stools knocked away, plank settles to the lawn
    this.analogy.visible=id===10;
    if(id===10){
      const k=smooth((tau-45.095)/1.5);
      this.stools[0].position.x=-3.4-4.6*k; this.stools[0].rotation.z=0.7*k;
      this.stools[1].position.x=3.4+4.6*k; this.stools[1].rotation.z=-0.7*k;
      if(this.plank){this.plank.position.y=2.55-2.25*k;this.plank.rotation.z=0.06*Math.sin(k*Math.PI);}
      const tc=this.analogy.getObjectByName("toyCar");
      if(tc){tc.position.y=3.1-2.25*k;tc.rotation.z=0.06*Math.sin(k*Math.PI);}
    }
    // ferry + shore queue / rebuilt crane / memorial
    this.ferry.visible=id===11||id===14;
    if(this.ferry.visible){
      const u=id===11? smooth((tau-47.781)/5.4) : smooth((tau-60.934)/3.6);
      this.ferry.scale.setScalar(0.85); this.ferry.position.set(-30+58*u,Math.sin(t*0.9)*0.22,17);
      this.ferry.rotation.set(Math.sin(t*0.9)*0.02,0,Math.sin(t*0.7)*0.015);
    }
    this.crane.visible=id===12;
    this.coastHouses.visible=[11,13].includes(id);
    this.shore.visible=[11,13].includes(id);
    this.mountains.visible=false;
    this.light2.visible=false;
    this.memorial.visible=id===13; this.memorial.scale.setScalar(1.35);
    this.mem12.visible=id===13;
    (this.sea.material as THREE.MeshLambertMaterial).color.set([1,4,5,6,7,8,9,13,14].includes(id)?"#3a7d9c":"#35748f");

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, bx);
    splashFx(tau, st); sparkFx(tau, st, bx);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
