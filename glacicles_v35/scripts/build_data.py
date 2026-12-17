# Erzeugt data.js aus den GLAMOS-CSV-Dateien.
# Aufruf: python3 build_data.py <ordner mit csv> [data.js]
#
# Annahmen (Absolutwerte fehlen in den CSV-Dateien):
#  - Eisvolumen heute aus Fläche: V = 0.034 * A^1.36 km³ (Volumen-Flächen-Skalierung, Bahr et al.)
#  - Rückwärts pro Jahr: dV = Ba * A / 1000 / 0.9 (Ba in m w.e., A in km² -> km³ Eis)
#    fehlt die Massenbilanz eines Jahres, gilt der Mittelwert der übrigen Gletscher in diesem Jahr
#  - Geodätische Volumenänderungen (volumechange.csv): Jahre ohne Massenbilanz-Messung werden so
#    korrigiert, dass die mittlere Massenbilanz jeder geodätischen Periode der gemessenen
#    (Bgeod) entspricht (gewichtete kleinste Quadrate, glatte Korrektur). Gemessene Jahre bleiben.
#  - Länge heute aus Fläche: L = 1.49 * A^0.6 km (Aletsch heute ca. 20 km)
#  - Rückwärts mit den gemessenen Längenänderungen (lengthchange.csv);
#    in Jahren ohne Messung ändert sich die Länge wie Volumen^0.44
import csv
import numpy as np, json, sys, os, collections

SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data.js'
Y0 = 1915
# Auswahl: 3 Grössenklassen nach heutiger Fläche, je 4 Gletscher mit den meisten Messungen
# (Jahre mit Massenbilanz + Einträge zur Längenänderung).
CATS = [('gross', 10, 1e9), ('mittel', 3, 10), ('klein', 0, 3)]
PER_CAT = 4
C_V, G_V, C_L, G_L, LV = 0.034, 1.36, 1.49, 0.6, 0.44


def find(part):
    return os.path.join(SRC, next(f for f in os.listdir(SRC) if part in f))


def rows(path, skip):
    with open(path, encoding='utf-8') as fh:
        return [r for r in list(csv.reader(fh))[skip:] if len(r) > 3 and r[0].strip()]


# Massenbilanz (hydrologisches Jahr), Jahr = Ende der Messperiode
mb = collections.defaultdict(dict)
gid = {}
for r in rows(find('massbalance_fixdate'), 9):
    n = r[0].strip()
    if r[7].strip():
        y = int(r[4][:4])
        mb[n][y] = (float(r[7]) / 1000, float(r[10]) if r[10].strip() else None)
        gid[n] = r[1].strip()
nlen = collections.Counter(r[0].strip() for r in rows(find('lengthchange'), 9) if r[6].strip())
area_now = {n: d[max(y for y in d if d[y][1])][1] for n, d in mb.items() if any(v[1] for v in d.values())}
NAMES, CAT = [], {}
for cat, lo, hi in CATS:
    cand = [n for n in area_now if lo <= area_now[n] < hi]
    cand.sort(key=lambda n: -(len(mb[n]) + nlen[n]))
    for n in sorted(cand[:PER_CAT], key=lambda n: -area_now[n]):
        NAMES.append(n); CAT[n] = cat
Y1 = max(max(mb[n]) for n in NAMES)
YEARS = list(range(Y0, Y1 + 1))
mean_ba = {y: sum(mb[n][y][0] for n in NAMES if y in mb[n]) / max(1, sum(y in mb[n] for n in NAMES)) for y in YEARS}

# Geodätische Volumenänderungen
geo = collections.defaultdict(list)
geoA = collections.defaultdict(dict)
gid_name = {v: k for k, v in gid.items()}
def yr(d):
    y, m = int(d[:4]), int(d[4:6]) if d[4:6].isdigit() and d[4:6] != '99' else 9
    return y if m >= 6 else y - 1   # Jahr = Ende des hydrologischen Jahres (Herbst)
for r in rows(find('volumechange'), 8):
    sid = r[0].strip(); n = gid_name.get(sid)
    if n not in NAMES or len(r) < 14 or not r[11].strip():
        continue
    try:
        ys, ye, bg = yr(r[3]), yr(r[4]), float(r[11])
        sig = float(r[12]) if r[12].strip() else 0.3
        cov_ = float(r[13]) if r[13].strip() else 100
    except ValueError:
        continue
    for ai, oi in ((5, 6), (7, 8)):
        if r[ai].strip() and r[oi].strip().isdigit():
            geoA[n][int(r[oi])] = float(r[ai])
    if ye - ys >= 1 and cov_ >= 70 and ys >= Y0 - 1:
        geo[n].append((max(ys, Y0), ye, bg, max(0.05, sig)))

# Längenänderungen, gleichmässig auf die Jahre einer Messperiode verteilt
dl = collections.defaultdict(lambda: collections.defaultdict(float))
cov = collections.defaultdict(set)
for r in rows(find('lengthchange'), 9):
    n = r[0].strip()
    if n not in NAMES or not r[6].strip():
        continue
    a, b = int(r[2][:4]), int(r[4][:4])
    span = list(range(a + 1, b + 1)) or [b]
    for y in span:
        dl[n][y] += float(r[6]) / 1000 / len(span)
        cov[n].add(y)

out, coords = [], {}
for r in rows(find('glacier_list'), 9):
    coords[r[0].strip()] = (r[2], r[3])

def calibrate(n):
    # jährliche Massenbilanz: gemessen, sonst Mittel der übrigen + glatte Korrektur aus den geodätischen Perioden
    obs = mb[n]
    yrs = [y for y in YEARS if y > Y0]
    base = np.array([obs[y][0] if y in obs else mean_ba[y] for y in yrs])
    free = [i for i, y in enumerate(yrs) if y not in obs]
    if not geo[n] or not free:
        return dict(zip(yrs, base)), 0
    k = len(free); rowsA, rhs = [], []
    used = 0
    for ys, ye, bg, sig in geo[n]:
        idx = [i for i, y in enumerate(yrs) if ys < y <= min(ye, Y1)]
        if not idx: continue
        fi = [free.index(i) for i in idx if i in free]
        if not fi: continue
        w = np.sqrt(len(idx)) / sig
        row = np.zeros(k); row[fi] = 1 / len(idx)
        rowsA.append(row * w); rhs.append((bg - base[idx].mean()) * w); used += 1
    if not used:
        return dict(zip(yrs, base)), 0
    lam, mu = 0.3, 3.0          # klein halten, glatt halten
    for j in range(k):
        row = np.zeros(k); row[j] = lam; rowsA.append(row); rhs.append(0)
    for j in range(1, k):
        if free[j] == free[j - 1] + 1:
            row = np.zeros(k); row[j] = mu; row[j - 1] = -mu; rowsA.append(row); rhs.append(0)
    x = np.linalg.lstsq(np.array(rowsA), np.array(rhs), rcond=None)[0]
    out_ = base.copy(); out_[free] += x
    return dict(zip(yrs, out_)), used

def area_known(n):
    pts = {y: v[1] for y, v in mb[n].items() if v[1]}
    for y, a in geoA[n].items():
        pts.setdefault(y, a)
    return dict(sorted(pts.items()))

nGeo = {}
for n in NAMES:
    obs = mb[n]
    BA, nGeo[n] = calibrate(n)
    AK = area_known(n); ky = list(AK)
    def a_interp(y):
        if not ky or y < ky[0] or y > ky[-1]: return None
        if y in AK: return AK[y]
        j = next(i for i, q in enumerate(ky) if q > y); y0_, y1_ = ky[j - 1], ky[j]
        return AK[y0_] + (AK[y1_] - AK[y0_]) * (y - y0_) / (y1_ - y0_)
    last = max(y for y in obs if obs[y][1])
    A = obs[last][1]
    V = {Y1: C_V * A ** G_V}
    area = {Y1: A}
    for y in range(Y1, Y0, -1):
        ba = BA[y]
        a = obs[y][1] if y in obs and obs[y][1] else (V[y] / C_V) ** (1 / G_V)   # Umrissflächen aus volumechange.csv nicht verwendet: Gletscherteilungen (z. B. Morteratsch/Pers 2020) und Teilumrisse würden die Reihe verfälschen
        area[y] = a
        V[y - 1] = V[y] - ba * a / 1000 / 0.9
    area[Y0] = obs[Y0][1] if Y0 in obs and obs[Y0][1] else (V[Y0] / C_V) ** (1 / G_V)
    v0 = max(V.values())
    # Länge: heute aus Fläche, rückwärts mit Messungen oder Volumenskalierung
    Lnow = C_L * A ** G_L
    Ls = {y: Lnow * (V[y] / V[Y1]) ** LV for y in YEARS}
    L = {Y1: Lnow}
    for y in range(Y1, Y0, -1):
        step = dl[n][y] if y in cov[n] else Ls[y] - Ls[y - 1]
        L[y - 1] = L[y] - step
    out.append({
        'id': gid[n], 'name': n, 'cat': CAT[n], 'nMB': len(mb[n]), 'nLen': nlen[n], 'v0': round(v0, 4), 'area0': round(area[Y0], 3),
        'f': [round(V[y] / v0, 5) for y in YEARS],
        'ba': [round(float(BA.get(y, obs[y][0] if y in obs else mean_ba[y])), 3) for y in YEARS], 'nGeo': nGeo[n],
        'area': [round(area[y], 3) for y in YEARS],
        'len': [round(L[y], 3) for y in YEARS],
        'lenMeasured': sorted(y for y in cov[n] if y >= Y0),
        'geo': coords.get(n),
    })

tot0 = sum(g['v0'] * g['f'][0] for g in out)
melted = [round(1 - sum(g['v0'] * g['f'][i] for g in out) / tot0, 5) for i in range(len(YEARS))]
data = {'y0': Y0, 'y1': Y1, 'yObsEnd': Y1, 'glaciers': out, 'melted': melted,
        'source': 'GLAMOS: Massenbilanz (release 2026), Volumenänderung (release 2025), Längenänderung, Gletscherliste – glamos.ch'}
with open(OUT, 'w', encoding='utf-8') as fh:
    fh.write('window.GLACIER_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
for g in out:
    print(f"{g['name']:28s} V1915 {g['v0']*g['f'][0]:6.2f} km³  V{Y1} {g['v0']*g['f'][-1]:6.2f}  L1915 {g['len'][0]:5.1f} km  L{Y1} {g['len'][-1]:5.1f}")
print('melted', Y1, melted[-1], 'melted 2025', melted[2025 - Y0])
