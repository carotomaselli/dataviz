"""
Erzeugt data.js für den Gletscher-Prototyp aus den GLAMOS-CSV-Dateien.
Aufruf:  python3 build_data.py [data-ordner] [ausgabe]
Benötigt: pandas, numpy
"""
import sys, json
import numpy as np, pandas as pd

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
OUT = sys.argv[2] if len(sys.argv) > 2 else "data.js"

Y0 = 1915              # Beginn der ersten durchgehenden jährlichen Massenbilanz-Reihen (Silvretta, Aletsch, Clariden)
Y_REF = 2000           # Jahr, in dem das Startvolumen aus der Fläche geschätzt wird
Y_OBS_END, Y1 = 2025, 2100
VA_GAMMA = 1.36        # Volumen-Flächen-Skalierung V = 0.034 * A^1.36 (km3 Eis)
ICE_TO_WE = 0.9        # Eis -> Wasseräquivalent
TREND_FROM = 2011      # Projektion: mittlere Massenbilanz 2011-2025

# 16 Gletscher mit mindestens 16 Jahren Messreihe (Otemma, Plattas, Oberaar sind zu kurz für eine Rückrechnung)
IDS = ["B36-26","B83-03","B43-03","B56-03","B52-29","E22-16","A55f-03","B82-14",
       "B52-24","A50i-19","B45-04","A10g-05","B22-01","B56-14","B52-32","C14-10"]

mb = pd.read_csv(f"{DATA}/massbalance_observation.csv", skiprows=9, header=None, usecols=range(13))
mb.columns = ["name","id","start","wend","end","Bw","Bs","Ba","ELA","AAR","area","hmin","hmax"]
mb["y"] = pd.to_datetime(mb["end"]).dt.year
mb = mb[mb.id.isin(IDS)]
names = mb.drop_duplicates("id").set_index("id")["name"].to_dict()
elev = mb.groupby("id").agg(hmin=("hmin", "mean"), hmax=("hmax", "mean"), ela=("ELA", "mean"))

mb = mb[mb.y >= Y0]
years = list(range(Y0, Y_OBS_END + 1))
ba = pd.DataFrame(index=years, columns=IDS, dtype=float)
area_obs = pd.DataFrame(index=years, columns=IDS, dtype=float)
for gid, g in mb.groupby("id"):
    g = g.drop_duplicates("y", keep="last").set_index("y")
    for y in years:
        if y in g.index:
            ba.loc[y, gid] = g.loc[y, "Ba"] / 1000.0   # m w.e.
            area_obs.loc[y, gid] = g.loc[y, "area"]
observed = ba.notna()

# Referenz = Mittel der Gletscher mit (fast) lückenloser Reihe; Lücken über Offset zur Referenz füllen
long_rec = [c for c in IDS if ba[c].notna().sum() >= 0.95 * len(years)]
ref = ba[long_rec].mean(axis=1, skipna=True).fillna(0.0)
MIN_YEARS_FOR_OFFSET = 40   # nur Gletscher mit langer Messreihe bekommen einen eigenen Abstand zur Referenz;
for c in IDS:               # alle anderen folgen vor ihrem Messbeginn dem Mittel der Referenz-Gletscher
    n = int(ba[c].notna().sum())
    off = (ba[c] - ref).mean() if n >= MIN_YEARS_FOR_OFFSET else 0.0
    ba[c] = ba[c].fillna(ref + off)
area_f = area_obs.ffill().bfill()

# Längenänderung
lc = pd.read_csv(f"{DATA}/lengthchange.csv", skiprows=9, header=None).iloc[:, :9]
lc.columns = ["name","id","d0","q0","d1","q1","dL","hmin","obs"]
lc["y1"] = pd.to_datetime(lc["d1"], errors="coerce").dt.year
lc["dL"] = pd.to_numeric(lc["dL"], errors="coerce")

# Geodätische Volumenänderung
vc = pd.read_csv(f"{DATA}/volumechange.csv", skiprows=8, header=None).iloc[:, :16]
vc.columns = ["id","s0","s1","d0","d1","A0","o0","A1","o1","dV","dh","Bgeod","sigma","cov","rho","name"]
vc["id"] = vc["id"].astype(str)
vc["y0"] = vc["d0"].astype(str).str[:4].astype(int)
vc["y1"] = vc["d1"].astype(str).str[:4].astype(int)

glaciers = []
for gid in IDS:
    af = area_f[gid]
    fy = int(area_obs[gid].first_valid_index())          # erstes Jahr mit gemessener Fläche
    A_anchor = float(area_obs.loc[fy, gid])
    V = {}
    A = {y: float(af[y]) for y in years}
    V[Y_REF] = 0.034 * A[Y_REF] ** VA_GAMMA * ICE_TO_WE   # km3 w.e.
    # vorwärts: V(y) = V(y-1) + Ba(y) * A(y)
    for y in range(Y_REF + 1, Y_OBS_END + 1):
        V[y] = max(1e-6, V[y-1] + ba.loc[y, gid] * A[y] * 1e-3)
    # rückwärts: V(y-1) = V(y) - Ba(y) * A(y); Fläche vor der ersten Messung aus der Skalierung
    for y in range(Y_REF, Y0, -1):
        if y < fy:
            A[y] = A_anchor * (V[y] / V[fy]) ** (1 / VA_GAMMA)
        V[y-1] = max(V[Y_REF] * 0.02, V[y] - ba.loc[y, gid] * A[y] * 1e-3)
    if Y0 < fy:
        A[Y0] = A_anchor * (V[Y0] / V[fy]) ** (1 / VA_GAMMA)
    vmax = max(V[y] for y in years)                      # 100 % = grösstes Eisvolumen seit Messbeginn
    b_trend = float(ba.loc[TREND_FROM:Y_OBS_END, gid].mean())
    Vs, Bs_, As_ = [], [], []
    for y in range(Y0, Y1 + 1):
        if y <= Y_OBS_END:
            v, b, a = V[y], float(ba.loc[y, gid]), A[y]
        else:
            pv = Vs[-1]
            a = A[Y_OBS_END] * (pv / V[Y_OBS_END]) ** (1 / VA_GAMMA) if pv > 1e-6 else 0.0
            v = max(0.0, pv + b_trend * a * 1e-3)
            b = b_trend if pv > 1e-6 else 0.0
        Vs.append(v); Bs_.append(round(b, 3)); As_.append(round(a, 3))
    f = [round(v / vmax, 4) for v in Vs]
    # Längenänderung kumuliert seit Y0
    l = lc[(lc.id == gid) & (lc.y1 >= Y0 + 1)].dropna(subset=["dL"])
    cumL, run = {}, 0.0
    for y, v in l.groupby("y1")["dL"].sum().sort_index().items():
        run += v; cumL[int(y)] = round(run, 1)
    # geodätisch: Zeitraum mit Ende >= 2014, Start möglichst nahe 2000
    v = vc[(vc.id == gid) & (vc.y1 >= 2014)].copy()
    geo = None
    if len(v):
        v["span"] = v.y1 - v.y0
        c = v[(v.y0 <= 2012) & (v.span >= 8)]
        if len(c):   # Zeitraum, der möglichst nahe bei 2000 beginnt (vergleichbar mit der Massenbilanz-Rechnung)
            r = c.assign(k=(c.y0 - 2000).abs()).sort_values(["k", "y1"], ascending=[True, False]).iloc[0]
        else:
            r = v.sort_values("span", ascending=False).iloc[0]
        geo = dict(y0=int(r.y0), y1=int(r.y1), dV=float(r.dV), dh=float(r.dh))
    e = elev.loc[gid]
    glaciers.append(dict(
        id=gid, name=names[gid].strip(), area0=round(As_[0], 3), v0=round(vmax, 4),
        f=f, ba=Bs_, area=As_, obsYears=[int(y) for y in years if observed.loc[y, gid]],
        lengthCum=cumL, geo=geo, bTrend=round(b_trend, 3),
        elev=dict(hmin=int(round(e.hmin)), hmax=int(round(e.hmax)), ela=int(round(e.ela)))))

V0s = np.array([g["v0"] for g in glaciers]); F = np.array([g["f"] for g in glaciers])
melted = np.clip(1 - (V0s[:, None] * F).sum(0) / V0s.sum(), 0, 1).round(4).tolist()

payload = dict(y0=Y0, yObsEnd=Y_OBS_END, y1=Y1, glaciers=glaciers, melted=melted,
               source="GLAMOS (2025), release 2025")
open(OUT, "w", encoding="utf-8").write("window.GLACIER_DATA = " + json.dumps(payload, ensure_ascii=False) + ";\n")
print("Gletscher:", len(glaciers), "| Langreihen-Referenz:", long_rec)
i = lambda y: y - Y0
for g in glaciers:
    print(f'{g["name"][:26]:26} A1915={g["area0"]:6.2f} Vmax={g["v0"]:6.3f}  f1915={g["f"][0]:.2f} f1956={g["f"][i(1956)]:.2f} f1980={g["f"][i(1980)]:.2f} f2000={g["f"][i(2000)]:.2f} f2025={g["f"][i(2025)]:.2f} f2100={g["f"][-1]:.2f} obs ab {min(g["obsYears"])}')
print("melted 1915/1960/1990/2000/2025/2060/2100:", [melted[i(y)] for y in (1915,1960,1990,2000,2025,2060,2100)])
