// Fichier généré par tools/build_stations.py : ne pas modifier à la main les positions.
// Coordonnées en Gm, étoile Pyro à l'origine, toutes les stations dans le même plan.
const PYRO = {
 "source": "UEX Corp, distances entre orbites relevées en jeu (api.uexcorp.space, orbits_distances) ; positions ajustées par tools/build_stations.py ; avant-postes à la position de leur planète",
 "date": "2026-12-31",
 "starRadiusGm": 0.571,
 "planets": [
  {
   "id": "pyro1",
   "name": "Pyro I",
   "designation": "Pyro I",
   "x": -7.79,
   "y": -2.39
  },
  {
   "id": "monox",
   "name": "Monox",
   "designation": "Pyro II",
   "x": 6.26,
   "y": -8.75
  },
  {
   "id": "bloom",
   "name": "Bloom",
   "designation": "Pyro III",
   "x": -16.04,
   "y": 7.63
  },
  {
   "id": "pyro5",
   "name": "Pyro V",
   "designation": "Pyro V",
   "x": -3.82,
   "y": -42.79
  },
  {
   "id": "pyro4",
   "name": "Pyro IV",
   "designation": "Pyro IV",
   "x": -3.79,
   "y": -43.15,
   "parent": "pyro5"
  },
  {
   "id": "terminus",
   "name": "Terminus",
   "designation": "Pyro VI",
   "x": -48.13,
   "y": 48.44
  }
 ],
 "stations": [
  {
   "id": "checkmate",
   "name": "Checkmate",
   "planet": "monox",
   "where": "L4",
   "x": 10.68,
   "y": -1.06
  },
  {
   "id": "starlight",
   "name": "Starlight Service Station",
   "planet": "bloom",
   "where": "L1",
   "x": -14.43,
   "y": 6.66
  },
  {
   "id": "orbituary",
   "name": "Orbituary",
   "planet": "bloom",
   "where": "orbite",
   "x": -16.04,
   "y": 7.63
  },
  {
   "id": "patchcity",
   "name": "Patch City",
   "planet": "bloom",
   "where": "L3",
   "x": 14.64,
   "y": -10.42
  },
  {
   "id": "gaslight",
   "name": "Gaslight",
   "planet": "pyro5",
   "where": "L2",
   "x": -4.13,
   "y": -47.09
  },
  {
   "id": "rods",
   "name": "Rod's Fuel 'N Supplies",
   "planet": "pyro5",
   "where": "L4",
   "x": 41.6,
   "y": -11.08
  },
  {
   "id": "ratsnest",
   "name": "Rat's Nest",
   "planet": "pyro5",
   "where": "L5",
   "x": -42.13,
   "y": -7.22
  },
  {
   "id": "nyxgw",
   "name": "Nyx Gateway",
   "planet": null,
   "where": "passerelle",
   "x": -35.17,
   "y": -36.15
  },
  {
   "id": "stantongw",
   "name": "Stanton Gateway",
   "planet": null,
   "where": "passerelle",
   "x": 34.31,
   "y": 40.62
  },
  {
   "id": "ruin",
   "name": "Ruin Station",
   "planet": "terminus",
   "where": "orbite",
   "x": -48.13,
   "y": 48.44
  },
  {
   "id": "endgame",
   "name": "Endgame",
   "planet": "terminus",
   "where": "L3",
   "x": 52.25,
   "y": -44.21
  },
  {
   "id": "dudley",
   "name": "Dudley & Daughters",
   "planet": "terminus",
   "where": "L4",
   "x": -62.02,
   "y": -28.48
  },
  {
   "id": "megumi",
   "name": "Megumi Refueling",
   "planet": "terminus",
   "where": "L5",
   "x": 29.0,
   "y": 61.8
  },
  {
   "id": "rustville",
   "name": "Rustville",
   "planet": "pyro1",
   "where": "sol",
   "x": -7.79,
   "y": -2.39
  },
  {
   "id": "jacksonsswap",
   "name": "Jackson's Swap",
   "planet": "monox",
   "where": "sol",
   "x": 6.26,
   "y": -8.75
  },
  {
   "id": "sunsetmesa",
   "name": "Sunset Mesa",
   "planet": "monox",
   "where": "sol",
   "x": 6.26,
   "y": -8.75
  },
  {
   "id": "buenoravine",
   "name": "Bueno Ravine",
   "planet": "bloom",
   "where": "sol",
   "x": -16.04,
   "y": 7.63
  },
  {
   "id": "shepherdsrest",
   "name": "Shepherd's Rest",
   "planet": "bloom",
   "where": "sol",
   "x": -16.04,
   "y": 7.63
  },
  {
   "id": "goldenriviera",
   "name": "The Golden Riviera",
   "planet": "bloom",
   "where": "sol",
   "x": -16.04,
   "y": 7.63
  },
  {
   "id": "ashland",
   "name": "Ashland",
   "planet": "pyro5",
   "where": "sol",
   "x": -3.82,
   "y": -42.79,
   "moon": "Ignis"
  },
  {
   "id": "seerscanyon",
   "name": "Seer's Canyon",
   "planet": "pyro5",
   "where": "sol",
   "x": -3.82,
   "y": -42.79,
   "moon": "Vatra"
  },
  {
   "id": "chawlasbeach",
   "name": "Chawla's Beach",
   "planet": "pyro4",
   "where": "sol",
   "x": -3.79,
   "y": -43.15
  },
  {
   "id": "sacrensplot",
   "name": "Sacren's Plot",
   "planet": "pyro4",
   "where": "sol",
   "x": -3.79,
   "y": -43.15
  },
  {
   "id": "fallowfield",
   "name": "Fallow Field",
   "planet": "pyro4",
   "where": "sol",
   "x": -3.79,
   "y": -43.15
  },
  {
   "id": "canardview",
   "name": "Canard View",
   "planet": "terminus",
   "where": "sol",
   "x": -48.13,
   "y": 48.44
  },
  {
   "id": "lastlandings",
   "name": "Last Landings",
   "planet": "terminus",
   "where": "sol",
   "x": -48.13,
   "y": 48.44
  }
 ]
};
