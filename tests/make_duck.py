#!/usr/bin/env python3
"""Generate a watertight rubber-duck STL (binary) for testing FIB-o-matic's STL import.

Method: the duck is a soft-min union of 4 ellipsoids (body, head, tail, beak).
The union is star-shaped around the body center, so we ray-march every direction
of a lat/long sphere grid, bisect the surface crossing, and emit a single closed
shell (separate overlapping shells would cancel in the app's even-odd scanline
slicer).

Output duck.stl: ~33 model units tall/long. In FIB-o-matic: scale factor 1
gives a ~33 um duck (fits the ~59 um write field at zoom 3500); use dz = 0.1
for a quick low-slice-count test.
"""
import numpy as np

# Ellipsoids: (center, radii)
DUCK = [
    ((0, 0, 9),      (11.0, 12.5, 8.5)),   # body
    ((0, 8, 19),     (6.2, 6.2, 6.2)),     # head
    ((0, -11.5, 14), (4.2, 4.6, 4.6)),     # tail
    ((0, 14.5, 16.5),(1.4, 2.6, 1.5)),     # beak
]
ORIGIN = np.array([0.0, 0.0, 9.5])  # interior point; union is star-shaped from it
K = 0.5                             # soft-min blend stiffness (smaller = blendier)

def softmin_field(px, py, pz):
    """Soft-min of normalized ellipsoid fields (e-1); negative inside."""
    terms = [np.clip(((px-c[0])/r[0])**2 + ((py-c[1])/r[1])**2 + ((pz-c[2])/r[2])**2 - 1.0,
                     -60.0, 60.0) for c, r in DUCK]
    return -K * np.log(sum(np.exp(-t / K) for t in terms))

def main():
    nLat, nLon = 96, 192
    th = np.linspace(0.0, np.pi, nLat + 1)             # polar angle
    ph = np.linspace(0.0, 2 * np.pi, nLon, endpoint=False)  # azimuth (wraps)
    TH, PH = np.meshgrid(th, ph, indexing='ij')
    dx = np.sin(TH) * np.cos(PH); dy = np.sin(TH) * np.sin(PH); dz = np.cos(TH)

    # march outward until first exit, then bisect the crossing
    dt = 80.0 / 400
    t = 0.0
    exited = np.zeros_like(dx, dtype=bool)
    tout = np.full_like(dx, 80.0)
    while not exited.all():
        t2 = t + dt
        f = softmin_field(ORIGIN[0] + dx * t2, ORIGIN[1] + dy * t2, ORIGIN[2] + dz * t2)
        newly = (~exited) & (f >= 0.0)
        tout[newly] = t2
        exited |= newly
        t = t2
    lo = np.maximum(tout - dt, 0.0); hi = tout
    for _ in range(28):
        mid = 0.5 * (lo + hi)
        f = softmin_field(ORIGIN[0] + dx * mid, ORIGIN[1] + dy * mid, ORIGIN[2] + dz * mid)
        hi = np.where(f < 0.0, mid, hi)
        lo = np.where(f < 0.0, lo, mid)
    r = 0.5 * (lo + hi)

    # vertex grid: interior lat rows are real vertices; poles collapse to one vertex each
    verts = np.stack([ORIGIN[0] + dx * r, ORIGIN[1] + dy * r, ORIGIN[2] + dz * r], axis=-1)
    body_verts = np.concatenate([verts[1:nLat, :, :].reshape(-1, 3),
                                 verts[0, :1, :].reshape(-1, 3),
                                 verts[-1, :1, :].reshape(-1, 3)], axis=0)
    nPole = body_verts.shape[0]
    NORTH, SOUTH = nPole - 2, nPole - 1

    def vid(i, j):
        if i == 0:    return NORTH
        if i == nLat: return SOUTH
        return (i - 1) * nLon + j % nLon

    tris = []
    for i in range(nLat):
        for j in range(nLon):
            a, b = vid(i, j), vid(i, j + 1)
            c, d = vid(i + 1, j), vid(i + 1, j + 1)
            if a == b:          # north pole row: one triangle per slice
                tris.append((a, c, d))
            elif c == d:        # south pole row
                tris.append((a, c, b))
            else:
                tris.append((a, c, d)); tris.append((a, d, b))
    tris = np.array(tris, dtype=np.int64)

    # manifold check: every undirected edge shared by exactly 2 triangles
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    ek = np.minimum(e[:, 0], e[:, 1]) * nPole + np.maximum(e[:, 0], e[:, 1])
    _, cnt = np.unique(ek, return_counts=True)
    print(f"verts {nPole}  tris {len(tris)}  non-manifold edges: {(cnt != 2).sum()}")

    mins, maxs = body_verts.min(0), body_verts.max(0)
    print(f"bbox {mins.round(1)} .. {maxs.round(1)}  size {(maxs - mins).round(1)}")

    # write binary STL
    v0, v1, v2 = body_verts[tris[:, 0]], body_verts[tris[:, 1]], body_verts[tris[:, 2]]
    nrm = np.cross(v1 - v0, v2 - v0)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(tris), dtype=[('f', '<f4', 12), ('attr', '<u2')])  # packed 50-byte records
    rec['f'][:, 0:3] = nrm; rec['f'][:, 3:6] = v0; rec['f'][:, 6:9] = v1; rec['f'][:, 9:12] = v2
    with open('duck.stl', 'wb') as f:
        f.write(b'rubber duck - fib-o-matic STL import test'.ljust(80, b'\0'))
        f.write(np.uint32(len(tris)).tobytes())
        f.write(rec.tobytes())
    print(f"wrote duck.stl ({84 + len(tris) * 50} bytes)")

if __name__ == '__main__':
    main()
