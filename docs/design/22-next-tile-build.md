# For the next build of the town's tiles

What the page puts right by itself today and the tile build should make itself the next time somebody runs it.  Nothing here
is built or needed for the game as it is.

## The palace's doors and its lower step (23 Dec)

`pipeline/city.py` `palace()` makes the king's hall as a closed box and the first step of the palace 0.9 m high; a man climbs
0.65 m.  The page cuts the doors and adds the step when the tile comes in: `preview/src/render/doorways.js`, called from
`finishTile` in `preview/src/world.js`; `preview/test_reach.mjs` fails without them.

The change below makes them in the tile: a doorway in the south wall and one in the east wall (3 m wide, 3 m high, stone
frames), no veranda post before the south door, a low step before the stair.  Tried on the shapes only (`palace()` run
without Blender, its faces looked at, its doors and step found by the page's code, which then cuts nothing twice).  No tile
was built with it.  Look at the collision hulls after a build: every piece of wall round a door has corners of its own so
that no hull closes the door.

Apply it from the root of the repository with `git apply`:

```diff
diff --git a/pipeline/city.py b/pipeline/city.py
--- a/pipeline/city.py
+++ b/pipeline/city.py
@@ -61,6 +61,20 @@ def box(w, d, h, z0=0.0, taper=0.0, x=0.0, y=0.0, top=True):
     f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(4, 5, 6, 7)] if top else [])
     return v, f
 
+def walls(w, d, h, z0, doors):
+    """The box of a hall with doorways: doors = [(side 's' or 'e', middle along that side, width, height)].  Every piece of
+    wall has corners of its own, so that no collider made piece by piece closes a doorway again."""
+    a, b = w / 2, d / 2; v, f = [], []
+    def sheet(at, u0, u1, h0, h1):
+        k = len(v); v.extend([(*at(u0), z0 + h0), (*at(u1), z0 + h0), (*at(u1), z0 + h1), (*at(u0), z0 + h1)]); f.append((k, k + 1, k + 2, k + 3))
+    for side, at, half in (('s', lambda u: (u, -b), a), ('e', lambda u: (a, u), b), ('n', lambda u: (-u, b), a), ('w', lambda u: (-a, -u), b)):
+        u = -half
+        for _, m, dw, dh in sorted((q for q in doors if q[0] == side), key=lambda q: q[1]):
+            sheet(at, u, m - dw / 2, 0, h); sheet(at, m - dw / 2, m + dw / 2, dh, h); u = m + dw / 2
+        sheet(at, u, half, 0, h)
+    k = len(v); v.extend([(-a, -b, z0 + h), (a, -b, z0 + h), (a, b, z0 + h), (-a, b, z0 + h)]); f.append((k, k + 1, k + 2, k + 3))
+    return v, f
+
 def gable(w, d, h, z0, over=0.5, x=0.0, y=0.0, drop=0.25):
     a, b = w / 2 + over, d / 2 + over
     v = [(x - a, y - b, z0 - drop), (x + a, y - b, z0 - drop), (x + a, y + b, z0 - drop), (x - a, y + b, z0 - drop), (x - a, y, z0 + h), (x + a, y, z0 + h)]
@@ -744,13 +758,22 @@ def palace(mb, cx, cy, W=150, D=120):
     for sx in (-1, 1):
         mb.add('lime', *box(5, 5, 8, 1.8, x=cx + sx * 9.5, y=y0), tint=0.5); mb.add('timber', *barrel(6, 6, 2, 9.8, 8, x=cx + sx * 9.5, y=y0)); mb.add('ochre', *box(5.06, 5.06, 1.4, 1.8, x=cx + sx * 9.5, y=y0)); mb.add('timber', *box(5.5, 5.5, 0.3, 9.6, x=cx + sx * 9.5, y=y0)); mb.add('cloth', *box(1.3, 0.05, 4.2, 4.6, x=cx + sx * 9.5, y=y0 - 2.56), tint=0.22); mb.add('timber', *box(1.6, 0.12, 2.0, 7.0, x=cx + sx * 9.5, y=y0 - 2.5), tint=0.5) if False else None; mb.add('gold', *cone(0.3, 1.3, 11.7, 8, x=cx + sx * 9.5, y=y0))
     mb.add('brick', *box(12, 10, 0.9, 0, x=cx, y=y0 - 4)); mb.add('brick', *box(12, 6, 1.4, 0, x=cx, y=y0 - 2))                      # entry steps
-    def hall(x, y, w, d, floors, a=0.0, tint=0.5):
+    mb.add('brick', *box(12, 1.4, 0.45, 0, x=cx, y=y0 - 9.3))                 # (and a low one before them: a man climbs 0.65 m)
+    # doors: preview/src/render/doorways.js cuts the same ones into tiles built before 23 Dec (and leaves these alone)
+    def hall(x, y, w, d, floors, a=0.0, tint=0.5, doors=()):
         fr = (x, y, a); z = 1.8
         for fl in range(floors):
             k = fl * 1.6; ww, dd = w - k * 2, d - k * 2; hh = 4.2 if fl == 0 else 3.4
-            mb.add('lime', *box(ww - 2.4, dd - 2.4, hh, z), tint=tint, frame=fr)
+            open_ = doors if fl == 0 else ()
+            mb.add('lime', *(walls(ww - 2.4, dd - 2.4, hh, z, open_) if open_ else box(ww - 2.4, dd - 2.4, hh, z)), tint=tint, frame=fr)
+            for side, m, dw, dh in open_:                                                                  # stone frames
+                e = (dd if side == 's' else ww) / 2 - 1.2; put = lambda u, du, h, z1: mb.add('brick', *(box(du, 0.5, h, z1, x=u, y=-e) if side == 's' else box(0.5, du, h, z1, x=e, y=u)), frame=fr)
+                for sg in (-1, 1): put(m + sg * (dw / 2 + 0.15), 0.3, dh, z)
+                put(m, dw + 0.9, 0.4, z + dh)
             for px in np.linspace(-ww / 2 + 0.3, ww / 2 - 0.3, max(4, int(ww / 2.6))):                      # pillared veranda all round
-                for py in (-dd / 2 + 0.3, dd / 2 - 0.3): mb.add('timber', *box(0.32, 0.32, hh, z, x=px, y=py), frame=fr)
+                for py in (-dd / 2 + 0.3, dd / 2 - 0.3):
+                    if py < 0 and any(q[0] == 's' and abs(px - q[1]) < q[2] / 2 + 0.16 for q in open_): continue      # (none before a door)
+                    mb.add('timber', *box(0.32, 0.32, hh, z, x=px, y=py), frame=fr)
             for py in np.linspace(-dd / 2 + 0.3, dd / 2 - 0.3, max(3, int(dd / 2.6))):
                 for px in (-ww / 2 + 0.3, ww / 2 - 0.3): mb.add('timber', *box(0.32, 0.32, hh, z, x=px, y=py), frame=fr)
             mb.add('timber', *box(ww + 1.2, dd + 1.2, 0.35, z + hh), frame=fr); z += hh + 0.35
@@ -761,7 +784,7 @@ def palace(mb, cx, cy, W=150, D=120):
         k = (floors - 1) * 1.6; ww, dd = w - k * 2, d - k * 2
         mb.add('timber', *barrel(ww + 1.5, dd + 1.0, dd * 0.36, z, 12), frame=fr)
         for px in np.linspace(-ww / 2 + 1, ww / 2 - 1, max(3, int(ww / 5))): mb.add('gold', *cone(0.24, 1.1, z + dd * 0.36 - 0.15, 8, x=px), frame=fr)
-    hall(cx, cy - 22, 46, 24, 2, tint=0.6)                 # sabha (assembly hall)
+    hall(cx, cy - 22, 46, 24, 2, tint=0.6, doors=(('s', 0.0, 3.0, 3.0), ('e', 4.39, 3.0, 3.0)))                 # sabha (assembly hall)
     hall(cx - 6, cy + 30, 40, 22, 3, tint=0.5)              # king's residence
     hall(cx + 48, cy + 34, 22, 16, 2, tint=0.4)             # queens' house
     hall(cx - 52, cy - 34, 18, 14, 1, a=math.pi / 2, tint=0.3)   # treasury / armoury
```
