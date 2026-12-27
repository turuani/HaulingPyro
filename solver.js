// Calcul de l'itinéraire optimal (collectes et livraisons de plusieurs quêtes).
//
// Modèle :
// - chaque quête a des stations de collecte et des stations de livraison ;
// - une livraison n'est possible qu'une fois faites toutes les collectes de sa quête ;
// - à chaque arrêt on fait tout ce qui est faisable à cette station (collectes, puis livraisons débloquées) ;
// - coût d'un itinéraire = distance totale + stopCost × nombre d'arrêts.
//
// Recherche exacte A* sur les états (station actuelle, tâches faites), avec une heuristique admissible
// et cohérente : stopCost × (nombre de stations où il reste quelque chose à faire)
// + distance à la plus éloignée de ces stations.

(function (global) {
  "use strict";

  const EPS_STOP = 1e-6; // départage : à coût égal, moins d'arrêts
  const MAX_BITS = 30;

  // Tas binaire minimal sur le champ f
  class Heap {
    constructor() { this.a = []; }
    get size() { return this.a.length; }
    push(x) {
      const a = this.a; a.push(x);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        [a[p], a[i]] = [a[i], a[p]]; i = p;
      }
    }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && a[l].f < a[m].f) m = l;
          if (r < a.length && a[r].f < a[m].f) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top;
    }
  }

  /**
   * @param {object} p
   * @param {Array<{id:string,x:number,y:number}>} p.stations
   * @param {string|null} p.startId  station de départ, ou null pour un départ libre
   * @param {Array<{id:number,pickups:string[],deliveries:string[]}>} p.quests
   * @param {number} p.stopCost  coût d'un arrêt, en Gm (Infinity : arrêts d'abord)
   */
  function solve({ stations, startId, quests, stopCost }) {
    const byId = new Map(stations.map(s => [s.id, s]));
    const sc = (Number.isFinite(stopCost) ? stopCost : 1e6) + EPS_STOP;
    quests = quests.filter(q => q.pickups.length || q.deliveries.length);
    if (!quests.length) return { ok: true, stops: [], totalDist: 0, nStops: 0, explored: 0 };

    // Stations concernées
    const used = [];
    const uidx = new Map();
    const use = id => {
      if (!byId.has(id)) throw new Error("station inconnue : " + id);
      if (!uidx.has(id)) { uidx.set(id, used.length); used.push(byId.get(id)); }
      return uidx.get(id);
    };
    quests.forEach(q => { q.pickups.forEach(use); q.deliveries.forEach(use); });
    const n = used.length;

    // Bits : un par station de collecte (visitée = collectes faites), puis un par livraison
    const pickBit = new Array(n).fill(0);
    let nb = 0;
    quests.forEach(q => q.pickups.forEach(id => {
      const i = uidx.get(id);
      if (!pickBit[i]) pickBit[i] = 1 << nb++;
    }));
    const delivAt = Array.from({ length: n }, () => []); // [{bit, need, quest}]
    quests.forEach(q => {
      const need = q.pickups.reduce((m, id) => m | pickBit[uidx.get(id)], 0);
      q.deliveries.forEach(id => {
        delivAt[uidx.get(id)].push({ bit: 1 << nb++, need, quest: q.id });
      });
    });
    if (nb > MAX_BITS) return { ok: false, reason: "Trop de collectes et livraisons à la fois (" + nb + ", maximum " + MAX_BITS + ")." };
    const FULL = nb === 31 ? 0x7fffffff : (1 << nb) - 1;

    // Tâches de chaque station (bits), pour l'heuristique
    const stationMask = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      stationMask[i] = pickBit[i] | delivAt[i].reduce((m, d) => m | d.bit, 0);
    }

    // Distances : index n = départ
    const start = startId ? byId.get(startId) : null;
    if (startId && !start) throw new Error("station de départ inconnue : " + startId);
    const dist = Array.from({ length: n + 1 }, (_, i) => new Float64Array(n));
    for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) {
      const a = i < n ? used[i] : start;
      dist[i][j] = a ? Math.hypot(a.x - used[j].x, a.y - used[j].y) : 0;
    }

    const arrive = (m, j) => {
      let r = m | pickBit[j];
      for (const d of delivAt[j]) if ((r & d.need) === d.need) r |= d.bit;
      return r;
    };
    const h = (m, cur) => {
      let k = 0, far = 0;
      for (let j = 0; j < n; j++) if (stationMask[j] & ~m) {
        k++;
        if (dist[cur][j] > far) far = dist[cur][j];
      }
      return k * sc + far;
    };

    const key = (m, cur) => m * 64 + cur;
    const best = new Map();   // clé -> g
    const parent = new Map(); // clé -> clé précédente
    const heap = new Heap();
    const k0 = key(0, n);
    best.set(k0, 0);
    heap.push({ f: h(0, n), g: 0, m: 0, cur: n, k: k0 });
    let explored = 0, goal = null;

    while (heap.size) {
      const s = heap.pop();
      if (s.g > best.get(s.k)) continue;
      explored++;
      if (s.m === FULL) { goal = s; break; }
      for (let j = 0; j < n; j++) {
        const m2 = arrive(s.m, j);
        if (m2 === s.m) continue; // rien à faire là : détour inutile
        const g2 = s.g + dist[s.cur][j] + sc;
        const k2 = key(m2, j);
        const old = best.get(k2);
        if (old === undefined || g2 < old - 1e-9) {
          best.set(k2, g2);
          parent.set(k2, s.k);
          heap.push({ f: g2 + h(m2, j), g: g2, m: m2, cur: j, k: k2 });
        }
      }
    }
    if (!goal) return { ok: false, reason: "Aucun itinéraire trouvé." };

    // Reconstitution
    const chain = [];
    for (let k = goal.k; k !== k0; k = parent.get(k)) chain.push(k);
    chain.reverse();
    const stops = [];
    let prevM = 0, prevCur = n, cum = 0;
    for (const k of chain) {
      const cur = k % 64, m = (k - cur) / 64;
      const leg = dist[prevCur][cur];
      cum += leg;
      const pickups = [], deliveries = [];
      quests.forEach(q => {
        if (pickBit[cur] && !(prevM & pickBit[cur]) && q.pickups.includes(used[cur].id)) pickups.push(q.id);
      });
      for (const d of delivAt[cur]) if ((m & d.bit) && !(prevM & d.bit)) deliveries.push(d.quest);
      stops.push({ station: used[cur].id, pickups, deliveries, leg, cum });
      prevM = m; prevCur = cur;
    }
    return { ok: true, stops, totalDist: cum, nStops: stops.length, explored, freeStart: !start };
  }

  const api = { solve };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.HaulingSolver = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
