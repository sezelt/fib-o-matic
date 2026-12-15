#!/usr/bin/env python3
"""Generate a watertight McGraw Tower (Cornell bell tower) STL for FIB-o-matic tests.

Style: solid tower block; windows, belfry arches and clock faces are shallow
RECESSES into the faces (not through-holes); pyramidal spire; a pumpkin blob on
the very top (the famous lightning-rod pumpkin). Built as one closed shell via
star-shaped ray-march from an interior point — the app's even-odd scanline
slicer requires a single manifold shell.

Units: model units = µm at scale factor 1 (45 tall, ~8.6 wide: fits the ~59 µm
write field at zoom 3500). Suggested test: dz 0.15, ds 0.05.
"""
import numpy as np

def sdBox(px, py, pz, c, h):
    qx = np.abs(px - c[0]) - h[0]; qy = np.abs(py - c[1]) - h[1]; qz = np.abs(pz - c[2]) - h[2]
    out = np.sqrt(np.maximum(qx, 0)**2 + np.maximum(qy, 0)**2 + np.maximum(qz, 0)**2)
    inside = np.maximum(np.maximum(qx, qy), qz)
    return np.where((qx < 0) & (qy < 0) & (qz < 0), inside, out)

def sdCylZ(px, py, pz, c, r, hh):     # cylinder, axis z, exact-ish
    return np.maximum(np.sqrt((px-c[0])**2 + (py-c[1])**2) - r, np.abs(pz-c[2]) - hh)

def sdCylX(px, py, pz, c, r, hh):     # cylinder, axis x
    return np.maximum(np.sqrt((py-c[0])**2 + (pz-c[1])**2) - r, np.abs(px-c[2]) - hh)

def sdCylY(px, py, pz, c, r, hh):     # cylinder, axis y
    return np.maximum(np.sqrt((px-c[0])**2 + (pz-c[1])**2) - r, np.abs(py-c[2]) - hh)

# ---- tower layout (z up, model units) -------------------------------------
ORIGIN = np.array([0.0, 0.0, 18.0])   # interior; solid is star-shaped from it
Z_SHAFT_TOP, Z_BAND_TOP = 30.0, 36.0
SPIRE_BASE, SPIRE_APEX, SPIRE_HW = 36.0, 43.0, 3.5
PUMPKIN_C, PUMPKIN_R = (0.0, 0.0, 43.6), (1.6, 1.6, 1.25)

def add_subs(subs):
    # shaft slit windows: single slits on all 4 faces, one double level on ±x
    zs = [4, 8, 12, 16, 20, 24.5]
    for cz in zs:
        for ax in (0, 1):                       # 0: faces ⊥ x, 1: faces ⊥ y
            for sgn in (-1, 1):
                if ax == 0: subs.append(('box', (sgn*3.85, 0, cz), (0.3, 0.26, 0.8)))
                else:       subs.append(('box', (0, sgn*3.85, cz), (0.26, 0.3, 0.8)))
    for cz in (13.8, 15.0):                     # paired level (photo: double slits)
        for sgn in (-1, 1):
            subs.append(('box', (sgn*3.85, 1.1, cz), (0.3, 0.24, 0.75)))
            subs.append(('box', (sgn*3.85, -1.1, cz), (0.3, 0.24, 0.75)))
    # belfry: three arched openings per face, recessed 0.4 into the band (half-width 3.4)
    for ax in (0, 1):
        for sgn in (-1, 1):
            for off in (-2.15, 0.0, 2.15):
                if ax == 0: subs.append(('box', (sgn*3.2, off, 33.0), (0.45, 0.55, 2.2)))
                else:       subs.append(('box', (off, sgn*3.2, 33.0), (0.55, 0.45, 2.2)))
    # clock faces (shallow discs) on +x and +y, below the belfry
    subs.append(('cylX', (0.0, 26.8, 3.85), (1.55, 0.25)))
    subs.append(('cylY', (0.0, 26.8, 3.85), (1.55, 0.25)))

SUBS = []
add_subs(SUBS)

def field(x, y, z):
    f = sdBox(x, y, z, (0, 0, 15), (4, 4, 15))                     # shaft 0..30
    f = np.minimum(f, sdBox(x, y, z, (0, 0, 33), (3.4, 3.4, 3)))   # belfry band 30..36
    f = np.minimum(f, sdBox(x, y, z, (0, 0, 30), (4.3, 4.3, 0.55)))# cornice
    hw = SPIRE_HW * (SPIRE_APEX - z) / (SPIRE_APEX - SPIRE_BASE)   # spire (pseudo-sdf)
    f = np.minimum(f, np.maximum(np.maximum(np.abs(x) - hw, np.abs(y) - hw),
                                 np.maximum(z - SPIRE_APEX, SPIRE_BASE - z)))
    q = np.sqrt((x/PUMPKIN_R[0])**2 + (y/PUMPKIN_R[1])**2 + ((z-PUMPKIN_C[2])/PUMPKIN_R[2])**2) - 1.0
    f = np.minimum(f, q * min(PUMPKIN_R))                          # pumpkin
    for kind, c, h in SUBS:
        if kind == 'box':
            fs = sdBox(x, y, z, c, h)
        elif kind == 'cylX':
            fs = sdCylX(x, y, z, c, h[0], h[1])
        else:
            fs = sdCylY(x, y, z, c, h[0], h[1])
        f = np.maximum(f, -fs)                                     # carve recess
    return f

def main():
    nLat, nLon = 180, 360
    th = np.linspace(0.0, np.pi, nLat + 1)
    ph = np.linspace(0.0, 2*np.pi, nLon, endpoint=False)
    TH, PH = np.meshgrid(th, ph, indexing='ij')
    dx = np.sin(TH)*np.cos(PH); dy = np.sin(TH)*np.sin(PH); dz = np.cos(TH)

    dt = 0.1
    t = 0.0
    exited = np.zeros_like(dx, dtype=bool)
    tout = np.full_like(dx, 70.0)
    while not exited.all():
        t2 = t + dt
        f = field(ORIGIN[0]+dx*t2, ORIGIN[1]+dy*t2, ORIGIN[2]+dz*t2)
        newly = (~exited) & (f >= 0.0)
        tout[newly] = t2
        exited |= newly
        t = t2
    lo = np.maximum(tout - dt, 0.0); hi = tout
    for _ in range(26):
        mid = 0.5*(lo + hi)
        f = field(ORIGIN[0]+dx*mid, ORIGIN[1]+dy*mid, ORIGIN[2]+dz*mid)
        hi = np.where(f < 0.0, mid, hi); lo = np.where(f < 0.0, lo, mid)
    r = 0.5*(lo + hi)

    verts = np.stack([ORIGIN[0]+dx*r, ORIGIN[1]+dy*r, ORIGIN[2]+dz*r], axis=-1)
    body = np.concatenate([verts[1:nLat].reshape(-1, 3), verts[0, :1].reshape(-1, 3),
                           verts[-1, :1].reshape(-1, 3)], axis=0)
    nV = body.shape[0]; NORTH, SOUTH = nV-2, nV-1
    def vid(i, j):
        if i == 0: return NORTH
        if i == nLat: return SOUTH
        return (i-1)*nLon + j % nLon
    tris = []
    for i in range(nLat):
        for j in range(nLon):
            a, b, c, d = vid(i, j), vid(i, j+1), vid(i+1, j), vid(i+1, j+1)
            if a == b:   tris.append((a, c, d))
            elif c == d: tris.append((a, c, b))
            else:        tris.append((a, c, d)); tris.append((a, d, b))
    tris = np.array(tris, dtype=np.int64)

    e = np.concatenate([tris[:, [0,1]], tris[:, [1,2]], tris[:, [2,0]]])
    ek = np.minimum(e[:,0], e[:,1])*nV + np.maximum(e[:,0], e[:,1])
    _, cnt = np.unique(ek, return_counts=True)
    mins, maxs = body.min(0), body.max(0)
    print(f"verts {nV} tris {len(tris)} non-manifold {(cnt!=2).sum()}")
    print(f"bbox {mins.round(2)} .. {maxs.round(2)} size {(maxs-mins).round(2)}")

    v0, v1, v2 = body[tris[:,0]], body[tris[:,1]], body[tris[:,2]]
    nrm = np.cross(v1-v0, v2-v0)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(tris), dtype=[('f', '<f4', 12), ('attr', '<u2')])
    rec['f'][:, 0:3] = nrm; rec['f'][:, 3:6] = v0; rec['f'][:, 6:9] = v1; rec['f'][:, 9:12] = v2
    with open('mcgraw_tower.stl', 'wb') as fp:
        fp.write(b'McGraw Tower (Cornell) - fib-o-matic STL import test'.ljust(80, b'\0'))
        fp.write(np.uint32(len(tris)).tobytes())
        fp.write(rec.tobytes())
    print(f"wrote mcgraw_tower.stl ({84+len(tris)*50} bytes)")

if __name__ == '__main__':
    main()
