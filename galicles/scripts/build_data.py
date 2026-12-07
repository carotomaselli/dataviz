# Erzeugt data.js aus den GLAMOS-CSV-Dateien.
# Aufruf: python3 build_data.py <ordner mit csv> [data.js]
#
# Annahmen (Absolutwerte fehlen in den CSV-Dateien):
#  - Eisvolumen heute aus Fläche: V = 0.034 * A^1.36 km³ (Volumen-Flächen-Skalierung, Bahr et al.)
#  - Rückwärts pro Jahr: dV = Ba * A / 1000 / 0.9 (Ba in m w.e., A in km² -> km³ Eis)
#    fehlt die Massenbilanz eines Jahres, gilt der Mittelwert der übrigen Gletscher in diesem Jahr
#  - Länge heute aus Fläche: L = 1.49 * A^0.6 km (Aletsch heute ca. 20 km)
#  - Rückwärts mit den gemessenen Längenänderungen (lengthchange.csv);
#    in Jahren ohne Messung ändert sich die Länge wie Volumen^0.44
import csv, json, sys, os, collections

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

for n in NAMES:
    obs = mb[n]
    last = max(y for y in obs if obs[y][1])
    A = obs[last][1]
    V = {Y1: C_V * A ** G_V}
    area = {Y1: A}
    for y in range(Y1, Y0, -1):
        ba = obs[y][0] if y in obs else mean_ba[y]
        a = obs[y][1] if y in obs and obs[y][1] else (V[y] / C_V) ** (1 / G_V)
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
        'ba': [round(obs[y][0] if y in obs else mean_ba[y], 3) for y in YEARS],
        'area': [round(area[y], 3) for y in YEARS],
        'len': [round(L[y], 3) for y in YEARS],
        'lenMeasured': sorted(y for y in cov[n] if y >= Y0),
        'geo': coords.get(n),
    })

tot0 = sum(g['v0'] * g['f'][0] for g in out)
melted = [round(1 - sum(g['v0'] * g['f'][i] for g in out) / tot0, 5) for i in range(len(YEARS))]
data = {'y0': Y0, 'y1': Y1, 'yObsEnd': Y1, 'glaciers': out, 'melted': melted,
        'source': 'GLAMOS (2025/2026), Swiss Glacier Monitoring Network, glamos.ch'}
with open(OUT, 'w', encoding='utf-8') as fh:
    fh.write('window.GLACIER_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
for g in out:
    print(f"{g['name']:28s} V1915 {g['v0']*g['f'][0]:6.2f} km³  V{Y1} {g['v0']*g['f'][-1]:6.2f}  L1915 {g['len'][0]:5.1f} km  L{Y1} {g['len'][-1]:5.1f}")
print('melted', Y1, melted[-1], 'melted 2025', melted[2025 - Y0])
