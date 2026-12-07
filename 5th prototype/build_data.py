"""
Erzeugt data.js für den Gletscher-Prototyp aus den GLAMOS-CSV-Dateien.
Aufruf:  python3 build_data.py [data-ordner] [ausgabe]
Benötigt: pandas, numpy
"""
import sys, json
import numpy as np, pandas as pd

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
CALIBRATE = "--calibrate" in sys.argv          # python3 build_data.py data data.js --calibrate  -> Parameter neu anpassen
DATA = ARGS[0] if len(ARGS) > 0 else "data"
OUT = ARGS[1] if len(ARGS) > 1 else "data.js"

Y0 = 1915              # Beginn der ersten durchgehenden jährlichen Massenbilanz-Reihen (Silvretta, Aletsch, Clariden)
Y_REF = 2000           # Jahr, in dem das Startvolumen aus der Fläche geschätzt wird
Y_OBS_END, Y1 = 2025, 2100
VA_GAMMA = 1.36        # Volumen-Flächen-Skalierung V = 0.034 * A^1.36 (km3 Eis)
ICE_TO_WE = 0.9        # Eis -> Wasseräquivalent
TREND_FROM = 2011      # Referenzperiode der Projektion: mittlere Massenbilanz / Geometrie 2011-2025

# ---------- Szenarien nach Huss & Hock (2015), Front. Earth Sci. 3:54 ----------
# Zwei der drei Szenarien: RCP2.6 (starker Klimaschutz) und RCP8.5 (weiter wie bisher).
# Kalibrierziel: Eisvolumenänderung 2010-2100 in Zentraleuropa (Tabelle 2): RCP2.6 -77 ± 12 %, RCP8.5 -98 ± 2 %.
# Anstieg der Gleichgewichtslinie (ELA) gegenüber 2010 in m (Abschnitt 5.4: Mittelbreiten +100...+500 m bis 2100;
# RCP8.5 nahezu linear, RCP2.6 flacht nach Jahrhundertmitte ab bzw. kehrt um):
SCEN = {
    "rcp26": dict(label="Nachhaltig", rcp="RCP2.6", paper=(-77, 12),
                  ela=[(2010, 0), (2030, 90), (2050, 130), (2070, 120), (2100, 100)]),
    "rcp85": dict(label="Weiter wie bisher", rcp="RCP8.5", paper=(-98, 2),
                  ela=[(2010, 0), (2030, 90), (2050, 207), (2070, 324), (2100, 500)]),
}
G_BAL = 0.011          # Massenbilanz-Gradient dB/dz in m w.e. pro m Höhe (kalibriert, oberes Ende der alpinen Werte)
PHI = 0.15             # Anteil der Höhenrückkopplung durch den Gletscherrückzug (kalibriert)

# Auswahl je Grössengruppe: die Gletscher mit den längsten Messreihen bis heute (so wenig Rekonstruktion wie möglich)
GROUPS = {
    "gross":  ["B36-26", "B52-29", "B43-03", "B83-03"],            # Aletsch 111 J., Allalin 70, Rhone 44, Corbassière 29
    "mittel": ["A10g-05", "A50i-19", "B52-24", "B45-04", "B82-14"],  # Silvretta 111, Clariden 109, Schwarzberg 70, Gries 64, Giétro 59
    "klein":  ["B52-32", "C14-10", "B56-14"],                      # Hohlaub 70, Basòdino 34, Adler 19
}
GROUP_LIMITS = "gross > 8 km², mittel 2–8 km², klein < 2 km² (Fläche heute)"
IDS = [i for ids in GROUPS.values() for i in ids]
GROUP_OF = {i: k for k, ids in GROUPS.items() for i in ids}

mb = pd.read_csv(f"{DATA}/massbalance_observation.csv", skiprows=9, header=None, usecols=range(13))
mb.columns = ["name","id","start","wend","end","Bw","Bs","Ba","ELA","AAR","area","hmin","hmax"]
mb["y"] = pd.to_datetime(mb["end"]).dt.year
mb = mb[mb.id.isin(IDS)]
names = mb.drop_duplicates("id").set_index("id")["name"].to_dict()
elev = mb.groupby("id").agg(hmin=("hmin", "mean"), hmax=("hmax", "mean"), ela=("ELA", "mean"))

geo_ref = mb[mb.y >= TREND_FROM].groupby("id").agg(hmin=("hmin", "mean"), hmax=("hmax", "mean"), ela=("ELA", "mean"), aar=("AAR", "mean"))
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
    Vs = [V[y] for y in years]
    Bs_ = [round(float(ba.loc[y, gid]), 3) for y in years]
    As_ = [round(A[y], 3) for y in years]
    hist_state = dict(V25=V[Y_OBS_END], A25=A[Y_OBS_END], b=b_trend)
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
        id=gid, group=GROUP_OF[gid], name=names[gid].strip(), nObs=int(observed[gid].sum()), area0=round(As_[0], 3), v0=round(vmax, 4),
        f=f, ba=Bs_, area=As_, _state=hist_state, vmax=vmax, obsYears=[int(y) for y in years if observed.loc[y, gid]],
        lengthCum=cumL, geo=geo, bTrend=round(b_trend, 3),
        elev=dict(hmin=int(round(e.hmin)), hmax=int(round(e.hmax)), ela=int(round(e.ela)))))


# ---------- Projektion 2026-2100 ----------
def hyps(r):
    """Höhenverteilung der Fläche: dreieckig unterhalb/oberhalb der ELA, Flächenanteil oben = AAR (Mittel 2011-2025)."""
    hmin, hmax = r.hmin, r.hmax
    aar = min(max(r.aar / 100, 0.03), 0.9)
    ela = min(max(r.ela, hmin + 40), hmax - 40)
    z = np.linspace(hmin, hmax, 400)
    dens = np.where(z <= ela, (z - hmin) / (ela - hmin), (hmax - z) / (hmax - ela))
    lo = z <= ela
    w = np.where(lo, dens * (1 - aar) / dens[lo].sum(), dens * aar / dens[~lo].sum())   # Flächenanteil je Höhenstufe
    return z, w

def mean_z(z, w, frac):
    """Mittlere Höhe der verbleibenden Fläche, wenn der Gletscher von unten her auf den Anteil 'frac' schrumpft."""
    above = np.cumsum(w[::-1])[::-1]
    keep = above <= frac + 1e-12
    if not keep.any():
        return float(z[-1])
    i = int(np.argmax(keep))
    return float((z[i:] * w[i:]).sum() / w[i:].sum())

def ela_anomaly(kind):
    yrs = np.arange(2010, Y1 + 1)
    x, y = zip(*SCEN[kind]["ela"])
    e = dict(zip(yrs, np.interp(yrs, x, y)))
    e18 = e[2018]                       # Bezug: Mitte der Referenzperiode 2011-2025
    return {y: e[y] - e18 for y in yrs}

def project(g, kind, g_bal, phi):
    st = g["_state"]; r = geo_ref.loc[g["id"]]
    z, w = hyps(r); z25 = mean_z(z, w, 1.0); dE = ela_anomaly(kind)
    V25, A25, b = st["V25"], st["A25"], st["b"]
    V, f, bb, aa = V25, [], [], []
    for y in range(Y_OBS_END + 1, Y1 + 1):
        A = A25 * (V / V25) ** (1 / VA_GAMMA) if V > 1e-9 else 0.0
        if A < 1e-3 * A25:
            V = 0.0; f.append(0.0); bb.append(0.0); aa.append(0.0); continue
        B = b + g_bal * (phi * (mean_z(z, w, A / A25) - z25) - dE[y])
        V = max(0.0, V + B * A * 1e-3)
        f.append(V); bb.append(B); aa.append(A)
    return np.array(f), np.array(bb), np.array(aa)

def sample_change(kind, g_bal, phi):
    """Eisvolumenänderung 2010 -> 2100 aller gewählten Gletscher zusammen (Vergleich mit Tabelle 2)."""
    v10 = sum(g["f"][2010 - Y0] * g["vmax"] for g in glaciers)
    v100 = sum(project(g, kind, g_bal, phi)[0][-1] for g in glaciers)
    return v100 / v10 - 1

if CALIBRATE:
    best = []
    for phi in (0, 0.05, 0.1, 0.15, 0.2, 0.3):
        for gb in np.arange(0.005, 0.0111, 0.0005):
            a26, a85 = sample_change("rcp26", gb, phi), sample_change("rcp85", gb, phi)
            err = ((a26 * 100 - SCEN["rcp26"]["paper"][0]) / SCEN["rcp26"]["paper"][1]) ** 2 + ((a85 * 100 - SCEN["rcp85"]["paper"][0]) / SCEN["rcp85"]["paper"][1]) ** 2
            best.append((err, phi, gb, a26, a85))
    best.sort()
    print("Beste Kombinationen (Fehler gewichtet mit den ±1σ aus Tabelle 2):")
    for e, p, gb, a26, a85 in best[:5]:
        print(f"  Fehler={e:.2f}  PHI={p}  G_BAL={gb:.4f}  RCP2.6={a26*100:.1f} %  RCP8.5={a85*100:.1f} %")

model_change = {k: sample_change(k, G_BAL, PHI) for k in SCEN}   # vor dem Aufräumen berechnen
for g in glaciers:
    g["proj"] = {}
    for kind in SCEN:
        f_, b_, a_ = project(g, kind, G_BAL, PHI)
        g["proj"][kind] = dict(f=[round(v / g["vmax"], 4) for v in f_], ba=[round(float(v), 3) for v in b_], area=[round(float(v), 3) for v in a_])
    del g["_state"], g["vmax"]

V0s = np.array([g["v0"] for g in glaciers])
def melted_of(farr):
    return np.clip(1 - (V0s[:, None] * np.array(farr)).sum(0) / V0s.sum(), 0, 1).round(4).tolist()
melted = melted_of([g["f"] for g in glaciers])
proj_melted = {k: melted_of([g["proj"][k]["f"] for g in glaciers]) for k in SCEN}

scen_meta = {}
for k, m in SCEN.items():
    scen_meta[k] = dict(label=m["label"], rcp=m["rcp"], paper=list(m["paper"]),
                        model=round(model_change[k] * 100, 1), elaRise2100=m["ela"][-1][1])

payload = dict(y0=Y0, yObsEnd=Y_OBS_END, y1=Y1, glaciers=glaciers, melted=melted, projMelted=proj_melted,
               scenarios=scen_meta, groups=list(GROUPS), groupLimits=GROUP_LIMITS, source="GLAMOS (2025), release 2025; Szenarien nach Huss & Hock (2015)")
open(OUT, "w", encoding="utf-8").write("window.GLACIER_DATA = " + json.dumps(payload, ensure_ascii=False) + ";\n")
print("Gletscher:", len(glaciers), "| Langreihen-Referenz:", long_rec)
i = lambda y: y - Y0
for g in glaciers:
    p26, p85 = g["proj"]["rcp26"]["f"], g["proj"]["rcp85"]["f"]
    print(f'{g["name"][:26]:26} f2000={g["f"][i(2000)]:.2f} f2025={g["f"][i(2025)]:.2f}  2050: {p26[24]:.2f}/{p85[24]:.2f}  2100: {p26[-1]:.2f}/{p85[-1]:.2f}  (RCP2.6/RCP8.5)  obs ab {min(g["obsYears"])}')
print("Wasser (geschmolzen) 1915/2000/2025:", [melted[i(y)] for y in (1915, 2000, 2025)], "| 2100:", {k: v[-1] for k, v in proj_melted.items()})
print("Zentraleuropa-Vergleich 2010-2100 (Modell vs. Tabelle 2):", {k: (m["model"], m["paper"]) for k, m in scen_meta.items()})
al = [g for g in glaciers if g["id"] == "B36-26"][0]
v99 = al["f"][1999 - Y0]
print("Aletsch 1999-2100:", {k: round((al["proj"][k]["f"][-1] / v99 - 1) * 100) for k in SCEN}, "% | Studie: -80 % (RCP4.5, GloGEM), Jouvet et al. -88 %")
