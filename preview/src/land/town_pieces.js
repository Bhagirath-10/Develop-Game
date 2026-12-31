// New pieces of the box towns (plan 27, 5.6; package M6a): kind -> (T) => geometry of a piece 1 x 1 x 1 m, as PIECES of towns.js, to which they are added.
// T: the tools and colours of towns.js (box, hip, paint, merge, C, THREE and the colours with a surface of their own).  A town's plan (town_plans.js) says which of
// them its houses, walls and towers are drawn with: { look: { flat: 'k_flat' } }, the piece itself stays a `flat` for all who ask what stands there.
// Each under 300 triangles.  Doors and windows are flat leaves a hand before the wall (2 triangles), so that a street has faces and costs little.
const leaf = (T, w, h, x, y, z, col, side = 0) => { const g = new T.THREE.PlaneGeometry(w, h); if (side) g.rotateY(side * Math.PI / 2); return T.paint(g.translate(x, y + h / 2, z), col); };
const lid = (T, w, d, y, col) => T.paint(new T.THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, 0), col);
// a door in its frame and windows with their shutters, on the front (z: the wall's face); [x, y, w, h] of each window
const doorway = (T, z, w, h, x = 0, wood = T.WOOD) => [leaf(T, w * 1.34, h * 1.09, x, 0, z + 0.006, wood), leaf(T, w, h, x, 0, z + 0.014, T.DARK), leaf(T, w * 0.46, h * 0.97, x + w * 0.27, 0, z + 0.02, T.OLD)];
const windows = (T, z, list, wood = T.WOOD) => list.flatMap(([x, y, w, h]) => [leaf(T, w * 1.5, h * 1.16, x, y - h * 0.08, z + 0.006, wood), leaf(T, w, h, x, y, z + 0.014, T.DARK)]);
const sides = (T, list, x = 0.5) => list.flatMap(([z, y, w, h]) => [leaf(T, w, h, x + 0.01, y, z, T.DARK, 1), leaf(T, w, h, -x - 0.01, y, -z, T.DARK, -1)]);
const column = (T, r, h, x, y, z, col, n = 6, r1 = r * 0.82) => T.paint(new T.THREE.CylinderGeometry(r1, r, h, n, 1, true).translate(x, y + h / 2, z), col);
const steps = (T, w, h, d, z, col, n = 3) => Array.from({ length: n }, (_, i) => T.box(w, (h * (i + 1)) / n, d / n, 0, 0, z + d - (d * (i + 0.5)) / n, col));

// a house of one floor with a flat roof of beaten earth: wall, foot (a band of red earth), rim
const flat = (T, wall, foot, rim, wood, dirt) => T.merge([apron(T, dirt), T.box(1, 0.96, 1, 0, 0, 0, wall), leaf(T, 1.004, 0.13, 0, 0, 0.504, foot), T.box(1.05, 0.11, 1.05, 0, 0.94, 0, rim), lid(T, 0.93, 0.93, 1.055, T.EARTH), ...doorway(T, 0.5, 0.17, 0.53, -0.14, wood), ...windows(T, 0.5, [[0.24, 0.42, 0.12, 0.2]], wood), ...sides(T, [[0.14, 0.45, 0.13, 0.18]]),
  T.paint(new T.THREE.PlaneGeometry(0.36, 0.17).rotateX(-1.15).translate(-0.14, 0.66, 0.565), T.CLOTH)]);
// the mud foot of a house: the rain and the feet keep the wall from standing on the ground like a box
const apron = (T, c) => T.hip(1.11, 1.11, 0.032, 0, c || T.C(118, 94, 68), 0.92);
// a house of two floors: the gallery of wood over the street, a hipped roof
const tall = (T, low, up, roof, wood, rail = wood, dirt = null) => T.merge([apron(T, dirt), T.box(1, 0.5, 1, 0, 0, 0, low), T.box(0.985, 0.5, 0.985, 0, 0.5, 0, up), T.box(1.02, 0.035, 1.14, 0, 0.485, 0.06, wood), leaf(T, 0.96, 0.1, 0, 0.52, 0.622, rail),
  ...[-0.46, 0.46].map((x) => T.box(0.03, 0.46, 0.03, x, 0.52, 0.6, wood)), T.hip(1.24, 1.24, 0.34, 1, roof, 0.16), ...doorway(T, 0.5, 0.17, 0.31, 0.1, wood), ...windows(T, 0.5, [[-0.27, 0.2, 0.13, 0.13], [-0.27, 0.62, 0.12, 0.2], [0, 0.62, 0.12, 0.2], [0.27, 0.62, 0.12, 0.2]], wood), ...sides(T, [[0.18, 0.64, 0.12, 0.16], [-0.2, 0.2, 0.12, 0.12]])]);
const thatch = (T, wall, foot, straw, dark, dirt) => T.merge([apron(T, dirt), T.box(1, 0.76, 1, 0, 0, 0, wall), leaf(T, 1.004, 0.12, 0, 0, 0.504, foot), T.hip(1.38, 1.38, 0.07, 0.7, dark, 1.02), T.hip(1.4, 1.4, 0.58, 0.765, straw, 0.24), ...doorway(T, 0.5, 0.18, 0.5, 0.05), ...windows(T, 0.5, [[-0.27, 0.36, 0.1, 0.16]]), ...sides(T, [[0.1, 0.36, 0.12, 0.15]])]);
const wall = (T, stone, cap, earth) => T.merge([T.paint(T.bank(0.62, 0.78, 0.4), earth), T.box(1, 0.6, 0.55, 0, 0.4, 0, stone), T.box(1, 0.08, 0.6, 0, 1, 0, cap)]);
const tower = (T, stone, cap) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.62, 0.72, 1, 4, 1).rotateY(Math.PI / 4).scale(1.41, 1, 1.41).translate(0, 0.5, 0), stone), T.box(1.05, 0.12, 1.05, 0, 1, 0, cap), ...[[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]].map(([x, z]) => T.box(0.16, 0.14, 0.16, x, 1.12, z, stone))]);
const merlons = (T, stone) => T.merge([-0.375, -0.125, 0.125, 0.375].map((x) => T.box(0.14, 1, 1, x, 0, 0, stone)));
const gatehouse = (T, stone, cap, roof, rim) => T.merge([T.box(1, 1, 1, 0, 0, 0, stone), T.box(1.04, 0.08, 1.04, 0, 1, 0, cap), ...[-0.3, -0.1, 0.1, 0.3].flatMap((x) => [leaf(T, 0.06, 0.4, x, 0.38, 0.505, T.DARK), leaf(T, 0.06, 0.4, x, 0.38, -0.505, T.DARK)]), T.hip(1.15, 1.15, 0.3, 1.08, roof, 0.55), T.hip(0.62, 0.62, 0.34, 1.38, rim || roof, 0.1)]);

// a stall with its goods in heaps under a cloth
const stall = (T, cloth) => T.merge([T.paint(new T.THREE.PlaneGeometry(1.06, 0.5).rotateX(-1.36).translate(0, 0.86, 0.22), cloth), T.paint(new T.THREE.PlaneGeometry(1.06, 0.5).rotateX(-1.78).translate(0, 0.86, -0.22), cloth), ...[[0.47, 0.42], [-0.47, 0.42], [0.47, -0.42], [-0.47, -0.42]].map(([x, z]) => T.box(0.04, 0.83, 0.05, x, 0, z, T.WOOD)), T.box(0.92, 0.3, 0.5, 0, 0, 0, T.OLD),
  ...[[-0.34, T.C(206, 156, 66)], [-0.12, T.C(150, 60, 44)], [0.11, T.C(108, 124, 58)], [0.33, T.C(214, 196, 156)]].map(([x, c]) => T.paint(new T.THREE.ConeGeometry(0.11, 0.14, 6, 1, true).scale(1, 1, 1.7).translate(x, 0.37, 0), c))]);

export const TOWN_PIECES = {
  // ---- common to the towns
  // a wall of mud round a yard, with a cap of thatch; a line of washing over a lane; jars beside a door; a heap of cut fodder; a bench of clay
  yard: (T) => T.merge([T.box(1, 0.9, 1, 0, 0, 0, T.MUD), T.hip(1, 1.9, 0.12, 0.88, T.STRAW_D, 0.5)]),
  washing: (T) => T.merge([T.box(1, 0.02, 0.02, 0, 0.98, 0, T.STRAW), ...[[-0.33, 0.16, T.CLOTH], [-0.12, 0.2, T.CLOTH_R], [0.12, 0.17, T.C(196, 152, 72)], [0.31, 0.15, T.C(74, 96, 128)]].map(([x, w, c], i) => leaf(T, w, 0.62 + 0.1 * (i % 2), x, 0.98 - 0.62 - 0.1 * (i % 2), 0, c))]),
  jars: (T) => T.merge([[-0.3, 0.1, 1], [0.05, -0.12, 0.8], [0.34, 0.14, 0.9]].map(([x, z, s]) => T.paint(new T.THREE.LatheGeometry([[0.02, 0], [0.13, 0.08], [0.17, 0.34], [0.08, 0.62], [0.11, 0.74]].map(([r, y]) => new T.THREE.Vector2(r * s, y * s)), 7).translate(x, 0, z), T.POT))),
  hay: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.42, 0.5, 0.45, 8, 1, true).translate(0, 0.22, 0), T.STRAW), T.paint(new T.THREE.ConeGeometry(0.46, 0.55, 8, 1, true).translate(0, 0.72, 0), T.STRAW)]),
  // the terrace of brick round a great tree, to sit on
  treeseat: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1).translate(0, 0.5, 0), T.BRICK)]),

  // ---- Kampilya: brick and clay, the potters' town on the river; roofs of brown tile and grey straw
  k_flat: (T) => flat(T, T.C(168, 122, 86), T.C(134, 78, 56), T.C(128, 94, 68), T.WOOD),
  k_tall: (T) => tall(T, T.RED, T.C(204, 178, 140), T.TILE_B, T.WOOD),
  k_thatch: (T) => thatch(T, T.C(158, 116, 82), T.C(128, 76, 56), T.STRAW, T.STRAW_D),
  k_wall: (T) => wall(T, T.RED, T.C(120, 82, 62), T.EARTH), k_tower: (T) => tower(T, T.RED, T.C(120, 82, 62)), k_merlon: (T) => merlons(T, T.RED), k_stall: (T) => stall(T, T.CLOTH_R), k_gatehouse: (T) => gatehouse(T, T.RED, T.C(120, 82, 62), T.TILE_B),
  // the potters' kiln: a dome of brick, its mouth black, a hole for the smoke
  kiln: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.47, 0.5, 0.36, 10, 1, true).translate(0, 0.18, 0), T.RED), T.paint(new T.THREE.SphereGeometry(0.47, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.2, 1).translate(0, 0.36, 0), T.C(150, 92, 66)), T.paint(new T.THREE.CylinderGeometry(0.1, 0.14, 0.16, 7, 1, true).translate(0, 0.9, 0), T.C(70, 50, 42)), leaf(T, 0.3, 0.34, 0, 0, 0.51, T.DARK), T.box(0.42, 0.08, 0.1, 0, 0.34, 0.47, T.RED)]),
  // Drupada's hall on its mound: 18 m, three roofs one over the other, a porch of columns
  palace_k: (T) => { const R = T.RED, L = T.C(212, 184, 142), B = T.TILE_B; return T.merge([T.hip(1, 1, 0.12, 0, T.EARTH, 0.93), T.box(0.86, 0.05, 0.84, 0, 0.12, 0, T.STONE), ...steps(T, 0.2, 0.17, 0.12, 0.42, T.STONE, 3),
    T.box(0.72, 0.24, 0.56, 0, 0.17, -0.05, R), ...[-0.35, -0.25, -0.15, -0.05, 0.05, 0.15, 0.25, 0.35].map((x) => column(T, 0.013, 0.22, x, 0.17, 0.34, L)), T.box(0.78, 0.025, 0.7, 0, 0.39, 0, T.WOOD), T.hip(0.86, 0.8, 0.13, 0.415, B, 0.62),
    T.box(0.46, 0.17, 0.36, 0, 0.5, -0.03, L), T.hip(0.58, 0.48, 0.11, 0.67, B, 0.56), T.box(0.24, 0.11, 0.2, 0, 0.75, -0.03, L), T.hip(0.33, 0.29, 0.12, 0.86, B, 0.08), T.paint(new T.THREE.ConeGeometry(0.012, 0.07, 6, 1, true).translate(0, 1.0, 0), T.GOLD),
    leaf(T, 0.09, 0.16, 0, 0.17, 0.237, T.DARK), ...[-0.28, -0.17, 0.17, 0.28].map((x) => leaf(T, 0.05, 0.1, x, 0.22, 0.237, T.DARK)), ...[-0.16, -0.05, 0.05, 0.16].map((x) => leaf(T, 0.05, 0.09, x, 0.54, 0.157, T.DARK))]); },

  // ---- Indraprastha: new, white and golden, blue doors, canals and garden beds (the plan of Maya and of the gods' builder, as the epic tells)
  i_flat: (T) => T.merge([apron(T, T.C(178, 166, 142)), T.box(1, 0.95, 1, 0, 0, 0, T.WHITE), leaf(T, 1.004, 0.1, 0, 0, 0.504, T.BLUE), T.box(1.05, 0.12, 1.05, 0, 0.94, 0, T.C(214, 206, 188)), lid(T, 0.92, 0.92, 1.065, T.C(196, 184, 160)), ...doorway(T, 0.5, 0.17, 0.5, 0, T.BLUE), ...windows(T, 0.5, [[-0.3, 0.36, 0.12, 0.26], [0.3, 0.36, 0.12, 0.26]], T.BLUE), ...sides(T, [[0, 0.4, 0.14, 0.24]]), leaf(T, 1.055, 0.025, 0, 0.99, 0.53, T.GOLD)]),
  i_tall: (T) => tall(T, T.C(222, 212, 192), T.WHITE, T.TILE_S, T.BLUE, T.C(206, 170, 92), T.C(178, 166, 142)),
  i_thatch: (T) => flat(T, T.C(224, 214, 194), T.BLUE, T.C(206, 196, 176), T.WOOD),
  i_yard: (T) => T.merge([T.box(1, 0.86, 1, 0, 0, 0, T.WHITE), T.box(1.002, 0.14, 1.5, 0, 0.86, 0, T.C(196, 176, 132))]),
  i_wall: (T) => wall(T, T.MARBLE, T.C(206, 176, 112), T.C(176, 164, 138)), i_tower: (T) => tower(T, T.MARBLE, T.C(206, 176, 112)), i_merlon: (T) => merlons(T, T.WHITE), i_gatehouse: (T) => gatehouse(T, T.MARBLE, T.C(206, 176, 112), T.TILE_S, T.GOLD),
  i_stall: (T) => stall(T, T.C(66, 104, 148)),
  // a length of canal between two rims of stone, along z; a bed of a garden with its hedge, a path across; a pavilion with a golden dome
  canal: (T) => T.merge([T.box(0.16, 1, 1, -0.42, 0, 0, T.MARBLE), T.box(0.16, 1, 1, 0.42, 0, 0, T.MARBLE), T.box(0.7, 0.9, 0.012, 0, 0, 0.494, T.MARBLE), T.box(0.7, 0.9, 0.012, 0, 0, -0.494, T.MARBLE), T.paint(new T.THREE.PlaneGeometry(0.7, 0.98).rotateX(-Math.PI / 2).translate(0, 0.62, 0), T.WATER)]),
  bed: (T) => { const G = T.C(74, 104, 44), D = T.C(48, 78, 36), P = T.C(188, 172, 138); return T.merge([lid(T, 1, 1, 0.1, G), T.paint(new T.THREE.PlaneGeometry(0.09, 1).rotateX(-Math.PI / 2).translate(0, 0.14, 0), P), T.paint(new T.THREE.PlaneGeometry(1, 0.11).rotateX(-Math.PI / 2).translate(0, 0.145, 0), P),
    ...[[-0.27, 0.485], [0.27, 0.485], [-0.27, -0.485], [0.27, -0.485]].map(([x, z]) => T.box(0.42, 0.9, 0.03, x, 0, z, D)), ...[[-0.485, 0.27], [0.485, 0.27], [-0.485, -0.27], [0.485, -0.27]].map(([x, z]) => T.box(0.022, 0.9, 0.4, x, 0, z, D)),
    ...[[-0.26, 0.26, T.C(196, 92, 62)], [0.26, 0.26, T.C(214, 168, 62)], [-0.26, -0.26, T.C(214, 168, 62)], [0.26, -0.26, T.C(190, 120, 150)]].map(([x, z, c]) => T.paint(new T.THREE.PlaneGeometry(0.2, 0.18).rotateX(-Math.PI / 2).translate(x, 0.42, z), c)), ...[[-0.26, 0.26], [0.26, 0.26], [-0.26, -0.26], [0.26, -0.26]].map(([x, z]) => T.box(0.22, 0.4, 0.2, x, 0, z, D))]); },
  kiosk: (T) => T.merge([T.box(1, 0.1, 1, 0, 0, 0, T.MARBLE), ...[[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].map(([x, z]) => column(T, 0.05, 0.5, x, 0.1, z, T.WHITE)), T.box(1.04, 0.06, 1.04, 0, 0.6, 0, T.WHITE), T.paint(new T.THREE.SphereGeometry(0.4, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.66, 0), T.GOLD), T.paint(new T.THREE.ConeGeometry(0.03, 0.14, 5, 1, true).translate(0, 1.0, 0), T.GOLD)]),
  // a pillar of the new city: a white shaft on three steps, a gold capital, a banner of the Pandavas
  stambha: (T) => T.merge([T.box(1, 0.035, 1, 0, 0, 0, T.MARBLE), T.box(0.76, 0.035, 0.76, 0, 0.035, 0, T.WHITE), T.box(0.52, 0.035, 0.52, 0, 0.07, 0, T.MARBLE), column(T, 0.15, 0.66, 0, 0.105, 0, T.WHITE, 10, 0.12), T.paint(new T.THREE.CylinderGeometry(0.24, 0.12, 0.05, 10, 1).translate(0, 0.79, 0), T.GOLD), T.box(0.36, 0.02, 0.36, 0, 0.815, 0, T.GOLD),
    T.paint(new T.THREE.SphereGeometry(0.15, 8, 5).scale(1, 0.36, 1).translate(0, 0.875, 0), T.GOLD), T.paint(new T.THREE.ConeGeometry(0.04, 0.09, 6, 1, true).translate(0, 0.96, 0), T.GOLD), ...[0, 2].map((q) => T.paint(new T.THREE.PlaneGeometry(0.34, 0.2).translate(0, 0.66, 0.17).rotateY(q * Math.PI / 2), T.C(186, 116, 40)))]),
  // the stone serpent of Ahichchhatra: its coils on a worn round step, five hoods spread over a seat
  serpent: (T) => { const G = T.STONE_R, D = T.C(112, 98, 84), g = [T.paint(new T.THREE.CylinderGeometry(0.46, 0.5, 0.1, 12, 1).translate(0, 0.05, 0), T.BRICK), T.paint(new T.THREE.CylinderGeometry(0.36, 0.4, 0.07, 12, 1).translate(0, 0.135, 0), D)];
    for (const [r, y, t] of [[0.25, 0.21, 0.055], [0.2, 0.3, 0.05], [0.15, 0.38, 0.045]]) g.push(T.paint(new T.THREE.TorusGeometry(r, t, 4, 10).rotateX(Math.PI / 2).translate(0, y, 0), G));
    for (let i = -2; i <= 2; i++) { const a = i * 0.36, h = 0.36 - Math.abs(i) * 0.05, x = Math.sin(a) * h, y = 0.46 + Math.cos(a) * h; g.push(T.paint(new T.THREE.CylinderGeometry(0.05, 0.075, h, 5, 1, true).translate(0, h / 2, 0).rotateZ(-a).translate(0, 0.44, -0.1), G), T.paint(new T.THREE.SphereGeometry(0.115, 6, 4).scale(0.95, 1.25, 0.42).rotateZ(-a).translate(x, y, -0.03), D)); } return T.merge(g); },
  // a sheet of water in a rim of stone (the lake of the queen's garden)
  pool: (T) => T.merge([...[[0, 0.49, 1, 0.02], [0, -0.49, 1, 0.02]].map(([x, z, w, d]) => T.box(w, 1, d, x, 0, z, T.MARBLE)), ...[-0.49, 0.49].map((x) => T.box(0.02, 1, 0.96, x, 0, 0, T.MARBLE)), lid(T, 0.98, 0.98, 0.55, T.WATER)]),
  // the golden hall: 26 m, five roofs one over the other on a white terrace, a porch of columns on each side
  palace_i: (T) => { const W = T.MARBLE, G = T.GOLD, w = T.WHITE; return T.merge([T.box(1, 0.05, 1, 0, 0, 0, W), T.box(0.88, 0.05, 0.88, 0, 0.05, 0, W), ...steps(T, 0.22, 0.1, 0.1, 0.44, W, 3), T.box(0.6, 0.2, 0.6, 0, 0.1, 0, w), ...[-0.36, -0.22, -0.08, 0.08, 0.22, 0.36].flatMap((x) => [column(T, 0.015, 0.19, x, 0.1, 0.36, w, 5), column(T, 0.015, 0.19, x, 0.1, -0.36, w, 5)]),
    T.hip(0.86, 0.86, 0.08, 0.29, G, 0.74), T.box(0.46, 0.13, 0.46, 0, 0.36, 0, w), T.hip(0.62, 0.62, 0.075, 0.48, G, 0.7), T.box(0.32, 0.11, 0.32, 0, 0.55, 0, w), T.hip(0.45, 0.45, 0.07, 0.65, G, 0.66), T.box(0.2, 0.09, 0.2, 0, 0.71, 0, w), T.hip(0.3, 0.3, 0.07, 0.79, G, 0.5), T.paint(new T.THREE.SphereGeometry(0.075, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1).translate(0, 0.855, 0), G), T.paint(new T.THREE.ConeGeometry(0.01, 0.07, 5, 1, true).translate(0, 0.965, 0), G),
    leaf(T, 0.1, 0.15, 0, 0.1, 0.306, T.BLUE), ...[-0.2, 0.2].map((x) => leaf(T, 0.06, 0.1, x, 0.14, 0.306, T.BLUE)), ...[-0.13, 0, 0.13].map((x) => leaf(T, 0.05, 0.08, x, 0.375, 0.236, T.BLUE))]); },

  // ---- Mathura: ochre clay and straw, cow lanes, houses on posts by the river side, Kamsa's dark hall
  m_flat: (T) => flat(T, T.C(196, 158, 98), T.C(150, 100, 62), T.C(164, 132, 86), T.WOOD),
  m_tall: (T) => tall(T, T.C(186, 148, 92), T.C(208, 178, 124), T.STRAW, T.WOOD, T.OLD),
  m_thatch: (T) => thatch(T, T.C(192, 152, 94), T.C(150, 100, 62), T.THATCH, T.STRAW_D),
  m_yard: (T) => T.merge([T.box(1, 0.88, 1, 0, 0, 0, T.C(184, 146, 92)), T.hip(1, 1.9, 0.14, 0.86, T.THATCH_D, 0.5)]),
  m_wall: (T) => wall(T, T.OCHRE, T.C(150, 118, 76), T.EARTH), m_tower: (T) => tower(T, T.OCHRE, T.C(150, 118, 76)), m_merlon: (T) => merlons(T, T.OCHRE), m_gatehouse: (T) => gatehouse(T, T.OCHRE, T.C(150, 118, 76), T.THATCH_D),
  m_stall: (T) => stall(T, T.C(216, 196, 150)),
  // a long house of the boatmen on posts as high as a man, a ladder to its door
  posthouse: (T) => T.merge([...[-0.44, -0.15, 0.15, 0.44].flatMap((x) => [-0.42, 0.42].map((z) => T.box(0.028, 0.34, 0.045, x, 0, z, T.WOOD))), T.box(1.02, 0.03, 1.04, 0, 0.33, 0, T.OLD), T.box(0.92, 0.32, 0.74, 0, 0.36, -0.08, T.C(170, 138, 92)), T.hip(1.1, 1.24, 0.34, 0.66, T.THATCH, 0.36), ...doorway(T, 0.29, 0.1, 0.25, 0.1).map((g) => g.translate(0, 0.36, 0)), leaf(T, 0.07, 0.14, -0.22, 0.44, 0.3, T.DARK), T.box(0.92, 0.012, 0.02, 0, 0.5, 0.5, T.WOOD), T.paint(new T.THREE.PlaneGeometry(0.09, 0.42).rotateX(-0.5).translate(0.1, 0.17, 0.6), T.WOOD)]),
  // the wrestlers' ring: raked earth in a rope on posts
  ring: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.42, 0.45, 0.12, 16, 1).translate(0, 0.06, 0), T.C(196, 146, 92)), ...Array.from({ length: 10 }, (_, i) => { const a = (i + 0.5) / 10 * Math.PI * 2; return T.box(0.012, 0.9, 0.012, Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45, T.WOOD); }), ...Array.from({ length: 10 }, (_, i) => { const a = (i + 1) / 10 * Math.PI * 2; return i === 9 ? null : T.paint(new T.THREE.BoxGeometry(0.28, 0.03, 0.006).rotateY(a).translate(Math.sin(a) * 0.43, 0.8, Math.cos(a) * 0.43), T.STRAW); }).filter(Boolean)]),
  // Kamsa's hall: 16 m, dark wood and ochre stone, a broad roof low over it, two horns of towers
  palace_m: (T) => { const O = T.OCHRE, R = T.C(86, 62, 48), L = T.C(178, 140, 88); return T.merge([T.box(1, 0.09, 1, 0, 0, 0, T.STONE), ...steps(T, 0.24, 0.09, 0.07, 0.46, T.STONE, 2), T.box(0.76, 0.34, 0.62, 0, 0.09, -0.04, O), ...[-0.38, -0.23, -0.08, 0.08, 0.23, 0.38].map((x) => column(T, 0.02, 0.33, x, 0.09, 0.37, T.WOOD)), T.hip(0.96, 0.98, 0.25, 0.42, R, 0.42), T.box(0.36, 0.14, 0.3, 0, 0.62, 0, L), T.hip(0.48, 0.44, 0.2, 0.75, R, 0.14),
    ...[-0.4, 0.4].flatMap((x) => [T.box(0.15, 0.62, 0.2, x, 0.09, -0.3, O), T.hip(0.2, 0.26, 0.22, 0.71, R, 0.05)].map((g, i) => (i ? g.translate(x, 0, -0.3) : g))), leaf(T, 0.12, 0.22, 0, 0.09, 0.276, T.DARK), ...[-0.27, 0.27].map((x) => leaf(T, 0.06, 0.12, x, 0.18, 0.276, T.DARK)), ...[-0.1, 0.1].map((x) => leaf(T, 0.06, 0.08, x, 0.65, 0.156, T.DARK))]); },

  // ---- Ahichchhatra: old, red earth and rough stone, round bastions, an inner wall with three corners
  a_flat: (T) => T.merge([T.box(1.03, 0.3, 1.0, 0, 0, -0.015, T.STONE_R), flat(T, T.C(158, 96, 66), T.STONE_R, T.C(118, 78, 58), T.WOOD)]),
  a_tall: (T) => tall(T, T.STONE_R, T.C(166, 106, 74), T.C(96, 82, 66), T.WOOD, T.OLD),
  a_thatch: (T) => thatch(T, T.C(150, 92, 64), T.C(104, 64, 48), T.C(118, 100, 70), T.STRAW_D),
  a_yard: (T) => T.merge([T.box(1, 0.5, 1.3, 0, 0, 0, T.STONE_R), T.box(1, 0.4, 1, 0, 0.5, 0, T.C(146, 90, 64)), T.hip(1, 1.8, 0.12, 0.88, T.STRAW_D, 0.5)]),
  a_wall: (T) => T.merge([T.paint(T.bank(0.6, 0.78, 0.5), T.C(134, 82, 56)), T.box(1, 0.5, 0.62, 0, 0.5, 0, T.STONE_R), T.box(1, 0.08, 0.68, 0, 1, 0, T.C(120, 92, 74))]), a_merlon: (T) => merlons(T, T.STONE_R), a_gatehouse: (T) => gatehouse(T, T.STONE_R, T.C(120, 92, 74), T.C(96, 82, 66)),
  // a round bastion, wider at the foot, its rim standing out
  a_tower: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.6, 0.7, 1, 12, 1, true).translate(0, 0.5, 0), T.STONE_R), T.paint(new T.THREE.CylinderGeometry(0.66, 0.62, 0.1, 12, 1).translate(0, 1.03, 0), T.C(120, 92, 74)), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return T.box(0.22, 0.12, 0.16, Math.sin(a) * 0.54, 1.08, Math.cos(a) * 0.54, T.STONE_R); })]),
  a_stall: (T) => stall(T, T.C(122, 60, 46)),
  // a tower for grain: a fat jar of clay on a stone foot under a cap of straw, a ladder
  granary: (T) => T.merge([T.paint(new T.THREE.CylinderGeometry(0.5, 0.54, 0.14, 12, 1).translate(0, 0.07, 0), T.STONE_R), T.paint(new T.THREE.LatheGeometry([[0.4, 0.14], [0.47, 0.34], [0.45, 0.6], [0.34, 0.74]].map(([r, y]) => new T.THREE.Vector2(r, y)), 12), T.C(172, 112, 78)), T.paint(new T.THREE.ConeGeometry(0.52, 0.32, 12, 1, true).translate(0, 0.86, 0), T.STRAW), leaf(T, 0.14, 0.14, 0, 0.56, 0.47, T.DARK), T.box(0.02, 0.62, 0.02, -0.09, 0, 0.53, T.WOOD), T.box(0.02, 0.62, 0.02, 0.09, 0, 0.53, T.WOOD), ...[0.12, 0.26, 0.4, 0.54].map((y) => T.box(0.18, 0.015, 0.02, 0, y, 0.53, T.WOOD))]),
  // the old kings' hall: 14 m, thick walls of rough stone that lean in, a flat roof with a second storey set back
  palace_a: (T) => { const S = T.STONE_R, E = T.C(158, 96, 66), D = T.C(96, 82, 66); return T.merge([T.hip(1, 1, 0.14, 0, T.C(134, 82, 56), 0.94), ...steps(T, 0.18, 0.16, 0.08, 0.44, S, 3), T.hip(0.86, 0.8, 0.36, 0.14, S, 0.93), T.box(0.84, 0.05, 0.79, 0, 0.5, 0, D), T.box(0.56, 0.22, 0.46, 0, 0.55, -0.06, E), T.hip(0.7, 0.62, 0.2, 0.77, D, 0.4).translate(0, 0, -0.06), ...[-0.36, 0.36].flatMap((x) => [-0.32, 0.32].map((z) => T.box(0.12, 0.16, 0.12, x, 0.55, z, S))),
    leaf(T, 0.12, 0.24, 0, 0.15, 0.405, T.DARK), ...[-0.24, 0.24].map((x) => leaf(T, 0.05, 0.12, x, 0.26, 0.4, T.DARK)), ...[-0.18, -0.06, 0.06, 0.18].map((x) => leaf(T, 0.05, 0.1, x, 0.6, 0.176, T.DARK))]); },
};
