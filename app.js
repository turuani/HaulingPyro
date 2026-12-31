/* global PYRO, HaulingSolver */
"use strict";
(function () {
  // ---- Réglages ----
  // Orientation de la carte. Les données sont déjà orientées comme la carte du jeu (angles = coordonnées
  // polaires affichées en jeu) : ne changer ceci que pour une vue différente de celle du jeu.
  const ORIENTATION = { rotationDeg: 0, mirror: false };
  // Curseur : coût d'un arrêt en Gm, de « priorité distance » à « priorité nombre d'arrêts »
  const PRIO = [0, 2, 5, 10, 20, 40, 80, 150, Infinity];
  const PRIO_DEFAUT = 4;
  const STOCKAGE = "haulingpyro.v1";

  const ST = PYRO.stations;
  const stParId = new Map(ST.map(s => [s.id, s]));
  const plParId = new Map(PYRO.planets.map(p => [p.id, p]));
  const rayon = o => Math.hypot(o.x, o.y);

  // ---- Groupes de stations, de l'étoile vers l'extérieur (avant-postes au sol en fin de groupe) ----
  const ORDRE_LIEU = { orbite: 0, L1: 1, L2: 2, L3: 3, L4: 4, L5: 5, passerelle: 6, sol: 7 };
  const estSol = id => stParId.get(id)?.where === "sol";
  const GROUPES = (() => {
    const g = new Map();
    for (const s of ST) {
      const cle = s.planet || "sauts";
      if (!g.has(cle)) g.set(cle, []);
      g.get(cle).push(s);
    }
    const liste = [...g.entries()].map(([cle, sts]) => {
      const p = plParId.get(cle);
      return {
        titre: !p ? "Points de saut" : p.name === p.designation ? p.name : `${p.name} (${p.designation})`,
        r: p ? rayon(p) : Math.min(...sts.map(rayon)),
        stations: sts.sort((a, b) => ORDRE_LIEU[a.where] - ORDRE_LIEU[b.where] || rayon(a) - rayon(b) || a.name.localeCompare(b.name)),
      };
    });
    return liste.sort((a, b) => a.r - b.r);
  })();

  function lieu(s) {
    const p = plParId.get(s.planet);
    if (s.where === "passerelle") return "point de saut";
    if (s.where === "orbite") return `orbite de ${p.name}`;
    if (s.where === "sol") return s.moon ? `avant-poste, ${s.moon} (lune de ${p.name})` : `avant-poste, ${p.name}`;
    return `${p.name} ${s.where}`;
  }
  const lieuCourt = s => (s.where === "passerelle" ? "saut" : s.where === "orbite" ? "orbite" : s.where === "sol" ? (s.moon || "sol") : s.where);

  // ---- État ----
  function etatVide() {
    return { start: null, prio: PRIO_DEFAUT, avantPostes: false, quests: [{ id: 1, sel: {} }] };
  }
  // Un avant-poste est-il choisi (départ ou quête) ? Tant que oui, les avant-postes restent affichés.
  const solUtilise = e => estSol(e.start) || e.quests.some(q => Object.keys(q.sel).some(estSol));
  function charger() {
    try {
      const e = JSON.parse(localStorage.getItem(STOCKAGE));
      if (!e || !Array.isArray(e.quests)) return etatVide();
      e.quests = e.quests.filter(q => Number.isInteger(q.id) && q.sel && typeof q.sel === "object");
      for (const q of e.quests) {
        for (const k of Object.keys(q.sel)) if (!stParId.has(k) || !["p", "d"].includes(q.sel[k])) delete q.sel[k];
      }
      if (!e.quests.length) e.quests = [{ id: 1, sel: {} }];
      if (!stParId.has(e.start)) e.start = null;
      if (!(e.prio >= 0 && e.prio < PRIO.length)) e.prio = PRIO_DEFAUT;
      e.avantPostes = e.avantPostes === true || solUtilise(e);
      return e;
    } catch (_) {
      return etatVide();
    }
  }
  let etat = charger();
  function sauver() {
    try { localStorage.setItem(STOCKAGE, JSON.stringify(etat)); } catch (_) { /* stockage indisponible */ }
  }

  // ---- Utilitaires d'affichage ----
  const fmt = x => x.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function el(tag, attrs = {}, ...enfants) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else e.setAttribute(k, v);
    }
    for (const c of enfants) if (c != null) e.append(c);
    return e;
  }
  const SVGNS = "http://www.w3.org/2000/svg";
  function sv(tag, attrs = {}, texte) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (texte != null) e.textContent = texte;
    return e;
  }
  const pastille = (type, q) => el("span", { class: "pastille " + type, text: "Q" + q, title: (type === "p" ? "collecte" : "livraison") + " de la quête " + q });

  // ---- Colonnes ----
  const zoneColonnes = document.getElementById("colonnes");

  function colonne(type, quete) {
    const c = el("div", { class: "colonne" + (type === "depart" ? " depart" : ""), "data-q": type === "depart" ? "depart" : quete.id });
    const ent = el("div", { class: "entete" });
    if (type === "depart") {
      ent.append(el("span", { class: "titre", text: "Départ" }));
    } else {
      ent.append(el("span", { class: "titre", text: "Quête " + quete.id }));
      ent.append(el("button", { type: "button", class: "retirer", "data-retirer": quete.id, title: "Retirer la quête " + quete.id, "aria-label": "Retirer la quête " + quete.id, text: "✕" }));
    }
    c.append(ent);
    for (const g of GROUPES) {
      const visibles = g.stations.filter(s => etat.avantPostes || s.where !== "sol");
      if (!visibles.length) continue;
      c.append(el("div", { class: "groupe", text: g.titre }));
      for (const s of visibles) {
        let cls = s.where === "sol" ? " sol" : "";
        if (type === "depart") cls += etat.start === s.id ? " s" : "";
        else cls += quete.sel[s.id] ? " " + quete.sel[s.id] : "";
        const etiquette = type === "depart" ? "départ" : ({ p: "collecte", d: "livraison" })[quete.sel[s.id]] || "rien";
        c.append(el("button", { type: "button", class: "station" + cls, "data-st": s.id, title: `${s.name} (${lieu(s)}) : ${etiquette}` },
          el("span", { class: "nom", text: s.name }), el("span", { class: "lieu", text: lieuCourt(s) })));
      }
    }
    return c;
  }

  function afficherColonnes() {
    const defil = zoneColonnes.scrollLeft;
    zoneColonnes.replaceChildren(colonne("depart"), ...etat.quests.slice().sort((a, b) => a.id - b.id).map(q => colonne("quete", q)));
    zoneColonnes.scrollLeft = defil;
  }

  zoneColonnes.addEventListener("click", ev => {
    const ret = ev.target.closest("[data-retirer]");
    if (ret) {
      const id = Number(ret.dataset.retirer);
      etat.quests = etat.quests.filter(q => q.id !== id);
      if (!etat.quests.length) etat.quests = [{ id: 1, sel: {} }];
      return miseAJour();
    }
    const b = ev.target.closest(".station");
    if (!b) return;
    const col = b.closest(".colonne").dataset.q, st = b.dataset.st;
    if (col === "depart") {
      etat.start = etat.start === st ? null : st;
    } else {
      const q = etat.quests.find(x => x.id === Number(col));
      const suivant = { undefined: "p", p: "d", d: undefined }[q.sel[st]];
      if (suivant) q.sel[st] = suivant; else delete q.sel[st];
    }
    miseAJour();
  });

  document.getElementById("ajouter").addEventListener("click", () => {
    let id = 1;
    while (etat.quests.some(q => q.id === id)) id++;
    etat.quests.push({ id, sel: {} });
    miseAJour();
    zoneColonnes.scrollLeft = zoneColonnes.scrollWidth;
  });
  document.getElementById("effacer").addEventListener("click", () => {
    if (!confirm("Effacer toutes les quêtes et le départ ?")) return;
    etat = { ...etatVide(), prio: etat.prio, avantPostes: etat.avantPostes };
    miseAJour();
  });

  // ---- Avant-postes affichés ou non ----
  const caseSol = document.getElementById("avant-postes"), optionSol = document.getElementById("option-sol");
  caseSol.addEventListener("change", () => {
    etat.avantPostes = caseSol.checked || solUtilise(etat);
    miseAJour();
  });
  function afficherOptionSol() {
    const bloque = solUtilise(etat);
    caseSol.checked = etat.avantPostes;
    caseSol.disabled = bloque;
    optionSol.classList.toggle("bloque", bloque);
    optionSol.title = bloque ? "Des avant-postes sont choisis : retirez-les pour pouvoir les masquer."
      : "Afficher aussi les avant-postes au sol des planètes et des lunes.";
  }

  // ---- Priorité ----
  const curseur = document.getElementById("prio"), texteCurseur = document.getElementById("prio-texte");
  function texteprio() {
    const v = PRIO[etat.prio];
    if (v === 0) return "distance seule, arrêts ignorés";
    if (v === Infinity) return "le moins d'arrêts possible, puis la distance";
    return `1 arrêt compte comme ${v} Gm`;
  }
  curseur.addEventListener("input", () => { etat.prio = Number(curseur.value); miseAJour(); });

  // ---- Calcul et itinéraire ----
  function calculer() {
    const quests = etat.quests.map(q => ({
      id: q.id,
      pickups: Object.keys(q.sel).filter(k => q.sel[k] === "p"),
      deliveries: Object.keys(q.sel).filter(k => q.sel[k] === "d"),
    }));
    const avert = [];
    for (const q of quests.slice().sort((a, b) => a.id - b.id)) {
      if (q.pickups.length && !q.deliveries.length) avert.push(`Quête ${q.id} : aucune livraison indiquée, seules ses collectes sont prévues.`);
      if (!q.pickups.length && q.deliveries.length) avert.push(`Quête ${q.id} : livraisons seules, cargaison supposée déjà à bord.`);
    }
    const res = HaulingSolver.solve({ stations: ST, startId: etat.start, quests, stopCost: PRIO[etat.prio] });
    return { res, avert };
  }

  function afficherItineraire({ res, avert }) {
    const resume = document.getElementById("resume"), liste = document.getElementById("etapes");
    liste.replaceChildren();
    document.getElementById("avertissements").replaceChildren(...avert.map(t => el("li", { text: t })));
    if (!res.ok) { resume.textContent = res.reason; return; }
    if (!res.stops.length) {
      resume.textContent = "Cliquez sur des stations dans les colonnes des quêtes pour indiquer les collectes et les livraisons.";
      return;
    }
    resume.replaceChildren(
      el("span", { class: "total", text: `${res.nStops} arrêt${res.nStops > 1 ? "s" : ""} · ${fmt(res.totalDist)} Gm` }),
      res.freeStart ? " (départ libre : choisissez la station de départ pour compter le premier trajet)" : "");
    if (etat.start) {
      const s = stParId.get(etat.start);
      liste.append(el("li", { class: "depart" }, el("span", { class: "num", text: "D" }),
        el("span", {}, el("span", { class: "st", text: "Départ : " + s.name }), el("span", { class: "lieu", text: lieu(s) })),
        el("span", { class: "km" })));
    }
    res.stops.forEach((p, i) => {
      const s = stParId.get(p.station);
      const quetes = el("span", { class: "quetes" }, ...p.pickups.map(q => pastille("p", q)), ...p.deliveries.map(q => pastille("d", q)));
      const km = el("span", { class: "km" });
      if (i === 0 && res.freeStart) km.textContent = "—";
      else km.append(el("b", { text: fmt(p.leg) + " Gm" }), el("br"), "cumul " + fmt(p.cum));
      liste.append(el("li", {}, el("span", { class: "num", text: String(i + 1) }),
        el("span", {}, el("span", { class: "st", text: s.name }), el("span", { class: "lieu", text: lieu(s) }), quetes), km));
    });
  }

  // ---- Carte ----
  const carte = document.getElementById("carte");
  // Décalages en pixels : points L1/L2 de part et d'autre de l'orbite, lune proche (Pyro IV) à côté de sa planète,
  // avant-postes sur un petit cercle autour de leur planète.
  const R0 = 6, RREF = 72, RMAX = 330, DECALAGE_L12 = 24, DECALAGE_LUNE = 32, ANNEAU_SOL = 20;
  const echelle = r => RMAX * Math.log(1 + r / R0) / Math.log(1 + RREF / R0);
  function versCarte(angle, rc) {
    let a = angle;
    if (ORIENTATION.mirror) a = -a;
    a += ORIENTATION.rotationDeg * Math.PI / 180;
    return { x: rc * Math.cos(a), y: -rc * Math.sin(a) };
  }
  const angleDe = o => Math.atan2(o.y, o.x);
  const unite = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
  // Repère d'une planète sur la carte : u vers l'extérieur, t le long de l'orbite (angle croissant)
  function repere(p) {
    const a = angleDe(p), rc = echelle(rayon(p));
    const A = versCarte(a, rc), B = versCarte(a + 0.01, rc);
    return { u: unite(A.x, A.y), t: unite(B.x - A.x, B.y - A.y) };
  }
  function posPlanete(p) {
    if (p.parent) { // lune trop proche de sa planète pour l'échelle de la carte : dessinée à côté
      const q = plParId.get(p.parent), c = posPlanete(q), { t } = repere(q);
      return { x: c.x + t.x * DECALAGE_LUNE, y: c.y + t.y * DECALAGE_LUNE };
    }
    return versCarte(angleDe(p), echelle(rayon(p)));
  }
  // Place de chaque avant-poste autour de sa planète : directions libres d'abord (pas vers L1, L2 ni la lune voisine)
  const DECALAGE_SOL = (() => {
    const m = new Map();
    for (const p of PYRO.planets) {
      const ici = ST.filter(s => s.planet === p.id);
      const sol = ici.filter(s => s.where === "sol").sort((a, b) => a.name.localeCompare(b.name));
      if (!sol.length) continue;
      const { u, t } = repere(p.parent ? plParId.get(p.parent) : p);
      const pris = new Set();
      if (ici.some(s => s.where === "L1")) pris.add("-u");
      if (ici.some(s => s.where === "L2")) pris.add("u");
      if (PYRO.planets.some(q => q.parent === p.id)) pris.add("t");
      if (p.parent) pris.add("-t");
      const k = Math.SQRT1_2;
      const dirs = [["t", t.x, t.y], ["-t", -t.x, -t.y], ["u", u.x, u.y], ["-u", -u.x, -u.y]].filter(d => !pris.has(d[0]))
        .concat([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ["", k * (a * t.x + b * u.x), k * (a * t.y + b * u.y)]));
      sol.forEach((s, i) => { const d = dirs[i % dirs.length]; m.set(s.id, { x: d[1] * ANNEAU_SOL, y: d[2] * ANNEAU_SOL }); });
    }
    return m;
  })();
  function posStation(s) {
    const p = plParId.get(s.planet);
    if (!p) return versCarte(angleDe(s), echelle(rayon(s)));
    const rp = echelle(rayon(p));
    if (s.where === "orbite") return posPlanete(p);
    if (s.where === "sol") { const c = posPlanete(p), d = DECALAGE_SOL.get(s.id); return { x: c.x + d.x, y: c.y + d.y }; }
    if (s.where === "L1") return versCarte(angleDe(s), rp - DECALAGE_L12);
    if (s.where === "L2") return versCarte(angleDe(s), rp + DECALAGE_L12);
    return versCarte(angleDe(s), rp);
  }

  // Placement simple des étiquettes : 8 directions, près du point puis plus loin (pénalisé), on garde la position
  // qui chevauche le moins. Les étiquettes sont posées dans l'ordre de la liste (les plus importantes d'abord).
  function placerEtiquettes(items, obstacles) {
    const places = [];
    const boite = (x, y, w, h, ancre) => {
      const x0 = ancre === "start" ? x : ancre === "end" ? x - w : x - w / 2;
      return { x0, y0: y - h * 0.8, x1: x0 + w, y1: y + h * 0.25 };
    };
    const recouvre = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const LIM = 425;
    for (const it of items) {
      const w = it.texte.length * it.taille * (it.gras ? 0.6 : 0.56), h = it.taille;
      const ux = it.x / (Math.hypot(it.x, it.y) || 1), uy = it.y / (Math.hypot(it.x, it.y) || 1);
      let meilleur = null;
      for (let k = 0; k < 16; k++) {
        const a = (k % 8) * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a), loin = k >= 8 ? 2.2 : 1;
        const ancre = dx > 0.38 ? "start" : dx < -0.38 ? "end" : "middle";
        const tx = it.x + dx * it.ecart * loin, ty = it.y + dy * it.ecart * loin + (dy > 0.38 ? h * 0.75 : dy < -0.38 ? 0 : h * 0.35);
        const b = boite(tx, ty, w, h, ancre);
        let score = loin > 1 ? 40 : 0;
        for (const p of places) score += recouvre(b, p);
        for (const o of obstacles) if (o !== it.obstacle) score += recouvre(b, o) * 2;
        score += Math.max(0, b.x1 - LIM, -LIM - b.x0, b.y1 - LIM, -LIM - b.y0) * 50;
        score -= (dx * ux + dy * uy) * 4; // préférence vers l'extérieur
        if (!meilleur || score < meilleur.score) meilleur = { score, tx, ty, ancre, b };
      }
      places.push(meilleur.b);
      it.pose = meilleur;
    }
  }

  function afficherCarte(res) {
    carte.replaceChildren();
    const defs = sv("defs");
    const marq = sv("marker", { id: "fleche", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" });
    marq.setAttribute("markerWidth", "11"); marq.setAttribute("markerHeight", "11");
    marq.append(sv("path", { d: "M0,0 L10,5 L0,10 z", fill: "#f0b429" }));
    defs.append(marq);
    carte.append(defs);

    const gOrb = sv("g"), gTraj = sv("g"), gPts = sv("g"), gTxt = sv("g"), gBadges = sv("g");
    carte.append(gOrb, gTraj, gPts, gTxt, gBadges);

    // Étoile, orbites, planètes
    gOrb.append(sv("circle", { class: "etoile", cx: 0, cy: 0, r: 8 }));
    const etiquettes = [], obstacles = [];
    const ptObstacle = (x, y, r) => { const o = { x0: x - r, y0: y - r, x1: x + r, y1: y + r }; obstacles.push(o); return o; };
    ptObstacle(0, 0, 9);
    for (const p of PYRO.planets) {
      if (!p.parent) gOrb.append(sv("circle", { class: "orbite", cx: 0, cy: 0, r: echelle(rayon(p)).toFixed(1) }));
    }
    const planetesPos = PYRO.planets.map(p => ({ p, ...posPlanete(p) }));
    for (const pp of planetesPos) {
      const r = pp.p.id === "pyro5" ? 8 : pp.p.parent ? 4.5 : 5.5;
      gPts.append(sv("circle", { class: "planete", cx: pp.x.toFixed(1), cy: pp.y.toFixed(1), r }));
      pp.obstacle = ptObstacle(pp.x, pp.y, r);
    }

    // Stations
    const etapesPar = new Map(); // station -> numéros d'arrêt
    if (res.ok) res.stops.forEach((p, i) => {
      if (!etapesPar.has(p.station)) etapesPar.set(p.station, []);
      etapesPar.get(p.station).push(i + 1);
    });
    const pos = new Map(ST.map(s => [s.id, posStation(s)]));
    const itemsUtiles = [], itemsAutres = [];
    for (const s of ST) {
      const { x, y } = pos.get(s.id);
      const utile = etapesPar.has(s.id) || s.id === etat.start;
      if (s.where === "sol" && !utile) continue; // avant-postes : seulement ceux de l'itinéraire
      gPts.append(sv("circle", { class: "st-pt" + (utile ? " utile" : ""), cx: x.toFixed(1), cy: y.toFixed(1), r: 4 }));
      if (s.id === etat.start) gPts.append(sv("circle", { class: "depart-anneau", cx: x.toFixed(1), cy: y.toFixed(1), r: 13 }));
      const o = ptObstacle(x, y, etapesPar.has(s.id) ? 10 : 5);
      (utile ? itemsUtiles : itemsAutres).push({ x, y, texte: s.name, taille: 12.5, gras: utile, ecart: utile ? 14 : 9, cls: "nom-st" + (utile ? " utile" : ""), obstacle: o });
    }
    const itemsPlanetes = planetesPos.map(({ p, x, y, obstacle }) => ({ x, y, texte: p.name, taille: 12, ecart: 10, cls: "nom-planete", obstacle }));
    itemsPlanetes.push({ x: 0, y: 0, texte: "Pyro", taille: 12, ecart: 11, cls: "nom-planete" });
    const tous = [...itemsUtiles, ...itemsPlanetes, ...itemsAutres];
    placerEtiquettes(tous, obstacles);
    for (const it of tous) {
      gTxt.append(sv("text", { class: it.cls, x: it.pose.tx.toFixed(1), y: it.pose.ty.toFixed(1), "text-anchor": it.pose.ancre }, it.texte));
    }

    // Trajets
    if (res.ok && res.stops.length) {
      const points = [];
      if (etat.start) points.push(pos.get(etat.start));
      for (const p of res.stops) points.push(pos.get(p.station));
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
        if (L < 30) continue; // lieux voisins sur la carte (même planète) : les numéros suffisent
        const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
        const courbe = Math.min(0.18 * L, 40);
        const cx = (a.x + b.x) / 2 + nx * courbe, cy = (a.y + b.y) / 2 + ny * courbe;
        // raccourcir aux extrémités pour ne pas couvrir les badges
        const raccourci = (px, py, qx, qy, d) => { const l = Math.hypot(qx - px, qy - py) || 1; return [px + (qx - px) / l * d, py + (qy - py) / l * d]; };
        const [sx, sy] = raccourci(a.x, a.y, cx, cy, 11), [ex, ey] = raccourci(b.x, b.y, cx, cy, 12);
        gTraj.append(sv("path", { class: "trajet", d: `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`, "marker-end": "url(#fleche)" }));
      }
      // Badges numérotés
      for (const [sid, nums] of etapesPar) {
        const { x, y } = pos.get(sid);
        const t = nums.join("·");
        const g = sv("g", { class: "badge" });
        if (t.length === 1) g.append(sv("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 9 }));
        else { const w = 7 * t.length + 8; g.append(sv("rect", { x: (x - w / 2).toFixed(1), y: (y - 9).toFixed(1), width: w, height: 18, rx: 9 })); }
        g.append(sv("text", { x: x.toFixed(1), y: (y + 0.5).toFixed(1) }, t));
        gBadges.append(g);
      }
    }
  }

  // ---- Mise à jour générale ----
  function miseAJour() {
    sauver();
    afficherOptionSol();
    curseur.value = etat.prio;
    texteCurseur.textContent = texteprio();
    afficherColonnes();
    const calcul = calculer();
    afficherItineraire(calcul);
    afficherCarte(calcul.res);
  }

  document.getElementById("date-donnees").textContent = "données du " + new Date(PYRO.date).toLocaleDateString("fr-FR");
  miseAJour();
})();
