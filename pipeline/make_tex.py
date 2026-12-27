"""Makes the two pictures of the city that are not photos: sand (paths, yards, river sand) and wool (awnings, cloth).

    python pipeline/make_tex.py          writes pipeline/tex/sand.jpg and pipeline/tex/wool.jpg (1024 px, seamless)

They took the place of two photos whose photographer nobody knew.  Everything in them is computed here from random
numbers, so they are this project's own and nothing is owed to anyone.  real.py and preview/build_assets.py use them as
grey relief, multiplied into the material's colour."""
import os, numpy as np
from PIL import Image
N = 1024; TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
fx = np.fft.fftfreq(N)[None, :] * N; fy = np.fft.fftfreq(N)[:, None] * N; FR = np.hypot(fx, fy)
unit = lambda a: (a - a.mean()) / (a.std() or 1)

def noise(rng, lo, hi, slope=0.0, sx=1.0, sy=1.0):
    """Seamless noise with its waves between lo and hi per picture; slope: how much more the long ones weigh."""
    r = np.hypot(fx * sx, fy * sy); w = np.exp(-(r / hi) ** 2) * (1 - np.exp(-(r / max(lo, 1e-3)) ** 2)) * np.maximum(r, 1.0) ** -slope
    return unit(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * w).real)

def pebbles(rng, count, r0, r1):
    """Small stones: round bumps, lit from the upper left, a dark rim below."""
    h = np.zeros((N, N)); yy, xx = np.mgrid[-14:15, -14:15].astype(float)
    for x, y, r, q, a in zip(rng.integers(0, N, count), rng.integers(0, N, count), rng.uniform(r0, r1, count), rng.uniform(0.65, 1.0, count), rng.uniform(0, np.pi, count)):
        u = xx * np.cos(a) + yy * np.sin(a); v = (-xx * np.sin(a) + yy * np.cos(a)) / q
        b = np.sqrt(np.maximum(0, 1 - (u * u + v * v) / (r * r))) * r
        iy = (y + np.arange(-14, 15)) % N; ix = (x + np.arange(-14, 15)) % N; h[np.ix_(iy, ix)] = np.maximum(h[np.ix_(iy, ix)], b)
    return h

def light(h, k):
    return (np.roll(h, 1, 0) - np.roll(h, -1, 0) + np.roll(h, 1, 1) - np.roll(h, -1, 1)) * -k

def sand():
    rng = np.random.default_rng(41)
    ground = noise(rng, 2, 60, 1.0); warp = noise(rng, 1, 6, 1.0)
    y = np.arange(N)[:, None] / N; x = np.arange(N)[None, :] / N
    ripple = np.sin(2 * np.pi * (15 * y + 3 * x) + 2.6 * warp) * np.clip(0.5 + 0.5 * noise(rng, 1, 4, 1.0), 0, 1)     # wind ripples, here and there
    grain = noise(rng, 180, 520); fine = noise(rng, 60, 200)
    h = 1.6 * ground + 0.9 * ripple + 0.35 * fine + 0.30 * grain
    st = pebbles(rng, 1500, 1.4, 3.6) + pebbles(rng, 70, 4.0, 9.0)
    g = 0.60 + 0.045 * ground + 0.030 * ripple + 0.022 * fine + 0.060 * grain + np.clip(light(h, 0.022), -0.12, 0.12) + np.clip(light(st, 0.055), -0.2, 0.2)
    g += (st > 0) * 0.05 * noise(rng, 30, 90)
    tint = noise(rng, 2, 14, 1.0)
    return np.stack([g * (1.06 + 0.012 * tint), g * 0.97, g * (0.80 - 0.02 * tint)], -1)

def wool():
    rng = np.random.default_rng(43); T = 64                                   # threads across the picture
    wx = 0.10 * noise(rng, 2, 30, 0.6); wy = 0.10 * noise(rng, 2, 30, 0.6)    # hand spun: never quite straight
    X = np.arange(N)[None, :] / N * T + wx; Y = np.arange(N)[:, None] / N * T + wy
    ix, iy = np.floor(X).astype(int), np.floor(Y).astype(int); u, v = X - ix - 0.5, Y - iy - 0.5
    over = ((ix + iy) % 2 == 0)
    tw = rng.uniform(0.90, 1.0, T), rng.uniform(0.90, 1.0, T)                 # each thread's own thickness and shade
    sh = rng.normal(0, 0.035, T), rng.normal(0, 0.035, T)
    warp = np.sqrt(np.clip(1 - (2 * u / tw[0][ix % T]) ** 2, 0, 1)) * (0.62 + 0.38 * np.cos(np.pi * v))
    weft = np.sqrt(np.clip(1 - (2 * v / tw[1][iy % T]) ** 2, 0, 1)) * (0.62 + 0.38 * np.cos(np.pi * u))
    top = np.where(over, warp, weft); fib = np.where(over, noise(rng, 60, 420, 0.2, 1.0, 5.0), noise(rng, 60, 420, 0.2, 5.0, 1.0))
    twist = np.where(over, np.sin(2 * np.pi * (u * 1.6 + v * 2.2)), np.sin(2 * np.pi * (v * 1.6 + u * 2.2)))
    fuzz = noise(rng, 90, 480)
    g = 0.30 + 0.42 * top + 0.045 * twist * top + 0.045 * fib + 0.035 * fuzz + np.where(over, sh[0][ix % T], sh[1][iy % T]) + 0.025 * noise(rng, 1, 8, 1.0)
    return np.stack([g * 1.03, g * 1.0, g * 0.95], -1)

if __name__ == '__main__':
    for name, a in (('sand', sand()), ('wool', wool())):
        p = os.path.join(TEX, name + '.jpg'); Image.fromarray((np.clip(a, 0.02, 0.98) * 255).astype(np.uint8)).save(p, quality=90); print(p, os.path.getsize(p) // 1024, 'KB')
