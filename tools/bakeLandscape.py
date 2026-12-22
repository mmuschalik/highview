#!/usr/bin/env python3
"""Bake the land around the site into src/landscapeData.json (run by hand; needs internet, no packages).

Sources: theLIST (State of Tasmania) contours, water, roads, building footprints and orthophoto (used only to
detect tree cover; no imagery is stored), and AWS Terrain Tiles for elevation.
Model frame: +X bears 30 deg true, +Z bears 120 deg true, y = 0 is RL 87.24.
"""
import json, math, os, struct, urllib.parse, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor

LAT, LON = -41.4197118, 147.0997871        # lot centroid
OFFSET = (8.6, -6.9)                       # lot centroid -> model origin, fitted on the lot corners
RL0 = 87.24
CENTRE = (10.0, 1.0)                       # middle of the detailed site terrain
BEARINGS, R0, GROWTH, RMAX = 480, 28.0, 1.055, 32000.0
MX, MY = 111320 * math.cos(math.radians(LAT)), 111200
TOPO = 'https://services.thelist.tas.gov.au/arcgis/rest/services/Public/TopographyAndRelief/MapServer/'
ORTHO = 'https://services.thelist.tas.gov.au/arcgis/rest/services/Basemaps/Orthophoto/MapServer/export?'

def to_model(lon, lat):
    e, n = (lon - LON) * MX, (lat - LAT) * MY
    return e * .5 + n * math.sqrt(.75) + OFFSET[0], e * math.sqrt(.75) - n * .5 + OFFSET[1]
def to_geo(x, z):
    x, z = x - OFFSET[0], z - OFFSET[1]
    e, n = x * .5 + z * math.sqrt(.75), x * math.sqrt(.75) - z * .5
    return LON + e / MX, LAT + n / MY
def fetch(url, data=None):
    return urllib.request.urlopen(urllib.request.Request(url, data), timeout=45).read()

def decode_png(blob):
    i, raw, pal = 8, b'', None
    while i < len(blob):
        n, tag = struct.unpack('>I4s', blob[i:i + 8]); body = blob[i + 8:i + 8 + n]; i += 12 + n
        if tag == b'IHDR': w, hgt, _, kind = struct.unpack('>IIBB', body[:10])
        if tag == b'IDAT': raw += body
    raw = zlib.decompress(raw); bpp = {2: 3, 6: 4}[kind]; stride = w * bpp; rows = []; prev = bytearray(stride)
    for y in range(hgt):
        p = y * (stride + 1); f = raw[p]; line = bytearray(raw[p + 1:p + 1 + stride])
        for k in range(stride):
            a = line[k - bpp] if k >= bpp else 0; b = prev[k]; c = prev[k - bpp] if k >= bpp else 0
            if f == 1: line[k] = (line[k] + a) & 255
            elif f == 2: line[k] = (line[k] + b) & 255
            elif f == 3: line[k] = (line[k] + (a + b) // 2) & 255
            elif f == 4:
                e = a + b - c; pa, pb, pc = abs(e - a), abs(e - b), abs(e - c)
                line[k] = (line[k] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line); prev = line
    return rows, bpp

def query(layer, metres, tol):
    a, o = metres / MY, metres / MX
    base = dict(geometryType='esriGeometryEnvelope', inSR=4326, outSR=4326, f='json')
    ask = lambda **k: json.loads(fetch(f'{TOPO}{layer}/query', urllib.parse.urlencode({**base, **k}).encode()))
    ids = ask(geometry=f'{LON-o},{LAT-a},{LON+o},{LAT+a}', returnIdsOnly='true')['objectIds'] or []
    parts = [ids[i:i + 400] for i in range(0, len(ids), 400)]
    with ThreadPoolExecutor(5) as pool:
        return sum(pool.map(lambda c: ask(objectIds=','.join(map(str, c)), outFields='*', maxAllowableOffset=tol)['features'], parts), [])

# --- elevation -------------------------------------------------------------------------------------
tiles = {}
def tile_xy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def load_tile(key):
    tiles[key] = decode_png(fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % key))
def dem(lon, lat, z):
    x, y = tile_xy(lon, lat, z); rows, bpp = tiles[(z, int(x), int(y))]
    u, v = min(max(x % 1 * 256 - .5, 0), 254.99), min(max(y % 1 * 256 - .5, 0), 254.99)
    i, j = int(u), int(v); u -= i; v -= j
    def at(a, b):
        q = rows[b][a * bpp:a * bpp + 3]; return q[0] * 256 + q[1] + q[2] / 256 - 32768
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
zoom = lambda d: 13 if d < 6000 else 11

radii = [R0]
while radii[-1] < RMAX: radii.append(radii[-1] * GROWTH)
def around(i, r):
    a = 2 * math.pi * i / BEARINGS
    return CENTRE[0] + r * math.cos(a), CENTRE[1] + r * math.sin(a)

with ThreadPoolExecutor(4) as pool:
    jobs = [pool.submit(query, *q) for q in ((13, 1500, .00005), (23, 9000, .00006), (35, 1700, .000008), (35, 6500, .0002), (7, 1300, .00001))]
    contours, water, footprints, town, transport = [j.result() for j in jobs]
need = set()
for i in range(BEARINGS):
    for r in radii:
        for k in (r * .97, r, r * 1.03):
            lon, lat = to_geo(*around(i, k)); z = zoom(r); x, y = tile_xy(lon, lat, z); need.add((z, int(x), int(y)))
lonlat = [(LON + dx / MX, LAT + dy / MY) for dx in range(-2500, 2501, 500) for dy in range(-2500, 2501, 500)]
for p in lonlat: x, y = tile_xy(*p, 13); need.add((13, int(x), int(y)))
with ThreadPoolExecutor(8) as pool: list(pool.map(load_tile, need))

# Radar heights include roofs and tree tops. Correct them with the surveyed 5 m contours nearby.
CELL = 60; error = {}
for f in contours:
    for path in f['geometry']['paths']:
        for lon, lat in path[::2]:
            x, z = to_model(lon, lat)
            error.setdefault((int(x // CELL), int(z // CELL)), []).append(f['attributes']['ELEVATION'] - dem(lon, lat, 13))
def rl(x, z, d, zm):
    lon, lat = to_geo(x, z); num, den = -4.0 * .05, .05
    if d < 1700:
        cx, cz = x // CELL, z // CELL
        for i in range(-3, 4):
            for j in range(-3, 4):
                e = error.get((int(cx) + i, int(cz) + j))
                if e:
                    w = math.exp(-((cx + i + .5) * CELL - x) ** 2 / 9000 - ((cz + j + .5) * CELL - z) ** 2 / 9000) * len(e)
                    num += sum(e) / len(e) * w; den += w
    return dem(lon, lat, zm) + num / den

# --- water -----------------------------------------------------------------------------------------
rivers = [f for f in water if f['attributes']['NAME'] in ('River Tamar', 'North Esk River') and f['attributes']['COMP_AREA'] > 5e4]
river_rings = [[to_model(*p) for p in ring] for f in rivers for ring in f['geometry']['rings']]
def inside(x, z, rings):
    odd = False
    for ring in rings:
        for (x0, z0), (x1, z1) in zip(ring, ring[1:]):
            if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0: odd = not odd
    return odd

# --- roads: [width, x, z, x, z, ...] ------------------------------------------------------------------
roads = []
for f in transport:
    a = f['attributes']
    if a['TRANS_TYPE'] != 'Road' or a['STATUS'] != 'Open' or a['SURFACE_TY'] != 'Sealed': continue
    wide = 4 if a['TRAN_CLASS'] == 'Access Road' else 10 if 'Highway' in a['TRAN_CLASS'] or 'Arterial' in a['TRAN_CLASS'] else 7
    for path in f['geometry']['paths']:
        roads.append([wide] + [round(v, 1) for p in path for v in to_model(*p)])
near_roads = {}
for wide, *flat in roads:
    pts = list(zip(flat[::2], flat[1::2]))
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, bz - az) // 3))
        for k in range(n + 1):
            x, z = ax + (bx - ax) * k / n, az + (bz - az) * k / n
            near_roads.setdefault((int(x // 20), int(z // 20)), []).append((x, z, wide / 2 + 2.5))
def on_road(x, z):
    return any(math.hypot(x - rx, z - rz) < gap for i in (-1, 0, 1) for j in (-1, 0, 1)
               for rx, rz, gap in near_roads.get((int(x // 20) + i, int(z // 20) + j), []))

# --- tree cover from the orthophoto ------------------------------------------------------------------
def photo(half, size, ox=0, oy=0):
    k = 20037508.34 / 180; cx = LON * k; cy = math.log(math.tan(math.radians(90 + LAT) / 2)) * 20037508.34 / math.pi
    s = 1 / math.cos(math.radians(LAT)); cx += ox * s; cy += oy * s; hm = half * s
    q = urllib.parse.urlencode(dict(bbox=f'{cx-hm},{cy-hm},{cx+hm},{cy+hm}', bboxSR=3857, imageSR=3857, size=f'{size},{size}', format='png24', f='image'))
    return (*decode_png(fetch(ORTHO + q)), half, size, ox, oy)
def is_tree(px):
    r, g, b = px; lum = .3 * r + .59 * g + .11 * b
    return lum < 82 and g >= r - 3 and g >= b - 4
def cover(images, lon, lat, metres):
    e, n = (lon - LON) * MX, (lat - LAT) * MY
    for rows, bpp, half, size, ox, oy in images:
        if abs(e - ox) < half and abs(n - oy) < half:
            u, v = (e - ox + half) / (2 * half) * size, (half - n + oy) / (2 * half) * size
            m = max(1, int(metres / (2 * half) * size)); hit = tot = 0
            for y in range(max(0, int(v) - m), min(size, int(v) + m + 1)):
                for x in range(max(0, int(u) - m), min(size, int(u) + m + 1)):
                    hit += is_tree(rows[y][x * bpp:x * bpp + 3]); tot += 1
            return hit / max(1, tot)
    return 0
with ThreadPoolExecutor(5) as pool:
    near = list(pool.map(lambda o: photo(1100, 800, *o), [(-1100, -1100), (-1100, 1100), (1100, -1100), (1100, 1100)]))
    far = [photo(34000, 1100)]

# --- buildings: minimum-area rectangles ---------------------------------------------------------------
def rectangle(pts):
    best = None
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        if math.hypot(x1 - x0, z1 - z0) < 1.5: continue
        a = math.atan2(z1 - z0, x1 - x0); c, s = math.cos(a), math.sin(a)
        u = [x * c + z * s for x, z in pts]; v = [z * c - x * s for x, z in pts]
        w, d = max(u) - min(u), max(v) - min(v)
        if not best or w * d < best[0]:
            mu, mv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
            best = (w * d, mu * c - mv * s, mu * s + mv * c, w, d, a)
    return best
buildings, built = [], {}
for f in town:                                            # density only, for the suburbs across the river
    if not f.get('geometry') or not f['geometry']['rings']: continue
    x, z = to_model(*f['geometry']['rings'][0][0]); k = (int(x // 120), int(z // 120)); built[k] = built.get(k, 0) + 1
for f in footprints:
    r = rectangle([to_model(*p) for p in f['geometry']['rings'][0]])
    if not r: continue
    area, x, z, w, d, a = r; dist = math.hypot(x - CENTRE[0], z - CENTRE[1])
    if min(w, d) < 3 or area < (30 if dist < 400 else 70) or dist > 1700: continue
    if -43 < x < 63 and -47 < z < 49: continue           # the detailed site model covers these
    if w < d: w, d, a = d, w, a + math.pi / 2
    buildings.append([round(x, 1), round(z, 1), round(rl(x, z, dist, 13) - RL0, 1), round(w, 1), round(d, 1), round(a % math.pi, 2)])

# --- land grid ----------------------------------------------------------------------------------------
heights, forest, urban = [], [], []
for i in range(BEARINGS):
    for r in radii:
        x, z = around(i, r); zm = zoom(r); lon, lat = to_geo(x, z)
        # Keep distant summits that fall between grid lines.
        hgt = rl(x, z, r, zm) if r < 5000 else max(rl(*around(i + di, r * k), r, zm) for di in (-.33, 0, .33) for k in (.98, 1, 1.02))
        wet = 700 < r < 12000 and hgt < 25 and inside(x, z, river_rings)
        hgt = -3 if wet else max(1.8, hgt)
        heights.append(round((hgt - RL0 - r * r / (2 * 6371000) * .87) * 10))
        t = cover(near, lon, lat, max(8, r * .02)) if r < 2100 else 0
        if r >= 2100: t = cover(far, lon, lat, max(90, r * .02))
        forest.append(min(9, round(t * 10)))
        c = sum(built.get((int((x + a) // 120), int((z + b) // 120)), 0) for a in (-60, 60) for b in (-60, 60)) / 4
        urban.append(min(9, round(c * .7)))

# --- individual trees -----------------------------------------------------------------------------------
import random
random.seed(6); trees = []
near_roofs = {}
for b in buildings: near_roofs.setdefault((int(b[0] // 40), int(b[1] // 40)), []).append(b)
def on_roof(x, z):
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for bx, bz, _, w, d, a in near_roofs.get((int(x // 40) + i, int(z // 40) + j), []):
                u, v = (x - bx) * math.cos(a) + (z - bz) * math.sin(a), (z - bz) * math.cos(a) - (x - bx) * math.sin(a)
                if abs(u) < w / 2 + 2 and abs(v) < d / 2 + 2: return True
    return False
STEP = 13
for gx in range(-2050, 2051, STEP):
    for gz in range(-2050, 2051, STEP):
        x, z = gx + random.uniform(-5, 5), gz + random.uniform(-5, 5); dist = math.hypot(x - CENTRE[0], z - CENTRE[1])
        if dist > 2050 or (-43 < x < 63 and -47 < z < 49): continue
        lon, lat = to_geo(x, z); t = cover(near, lon, lat, 5)
        if t < .55 or random.random() > (1 if dist < 700 else .38): continue
        if on_roof(x, z) or on_road(x, z) or inside(x, z, river_rings): continue
        g = rl(x, z, dist, 13)
        trees.append([round(x), round(z), round(g - RL0, 1), round(random.uniform(4, 7.5) if dist < 700 else random.uniform(6, 11), 1)])

out = dict(centre=CENTRE, bearings=BEARINGS, r0=R0, growth=GROWTH, rows=len(radii), heights=heights,
           forest=''.join(map(str, forest)), urban=''.join(map(str, urban)), buildings=buildings, trees=trees, roads=roads,
           waterY=round(.6 - RL0, 1), rivers=[[[[round(v) for v in p] for p in (to_model(*q) for q in ring)] for ring in f['geometry']['rings'] if len(ring) > 12] for f in rivers])
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'landscapeData.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print('rows', len(radii), 'buildings', len(buildings), 'trees', len(trees), 'river rings', [len(r) for r in out['rivers']], 'KB', os.path.getsize(path) // 1024)
row = lambda b, r: heights[round(b / 360 * BEARINGS) % BEARINGS * len(radii) + min(range(len(radii)), key=lambda k: abs(radii[k] - r))] / 10
print('RL at 60 m by model angle:', [(b, round(row(b, 60) + RL0)) for b in range(0, 360, 45)])
for b in range(0, 360, 30): print('true bearing', (b + 30) % 360, 'skyline deg', round(max(math.degrees(math.atan2(row(b, r) - 1.6, r)) for r in radii[12:]), 1), 'forest', forest[round(b / 360 * BEARINGS) * len(radii)::9][:12])
