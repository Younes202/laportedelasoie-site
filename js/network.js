// World ports, sea routes from China and indicative sailing times. No page access here, so it can be tested alone.

export const HUBS = {
  yiwu: { at: [29.31, 120.07], port: 'ningbo' },
  ningbo: { at: [29.87, 121.54], port: 'ningbo' },
  hangzhou: { at: [30.27, 120.15], port: 'ningbo' },
  guangzhou: { at: [23.13, 113.26], port: 'guangzhou' }
};

// label: side of the point on which the name is written on the map. minor: named only when selected, to keep Europe readable
export const PORTS = [
  { id: 'rotterdam', area: 'europe', at: [51.95, 4.1], label: 'left' },
  { id: 'marseille', area: 'europe', at: [43.3, 5.05], label: 'left' },
  { id: 'valencia', area: 'europe', at: [39.44, -0.25], label: 'left', minor: true },
  { id: 'lehavre', area: 'europe', at: [49.47, 0.1], label: 'left', minor: true },
  { id: 'antwerp', area: 'europe', at: [51.3, 4.25], label: 'right', minor: true },
  { id: 'istanbul', area: 'europe', at: [41, 28.9], label: 'right' },
  { id: 'casablanca', area: 'africa', at: [33.6, -7.62], label: 'below' },
  { id: 'tangermed', area: 'africa', at: [35.89, -5.5], label: 'left' },
  { id: 'dakar', area: 'africa', at: [14.7, -17.45], label: 'right' },
  { id: 'durban', area: 'africa', at: [-29.9, 31.05], label: 'left' },
  { id: 'jebelali', area: 'asia', at: [25, 55.05], label: 'left' },
  { id: 'singapore', area: 'asia', at: [1.27, 103.8], label: 'below' },
  { id: 'losangeles', area: 'northamerica', at: [33.74, 241.8], label: 'right' },
  { id: 'newyork', area: 'northamerica', at: [40.6, 286], label: 'right' },
  { id: 'callao', area: 'southamerica', at: [-12.05, 282.85], label: 'right' },
  { id: 'sanantonio', area: 'southamerica', at: [-33.6, 288.4], label: 'right' },
  { id: 'sydney', area: 'oceania', at: [-33.9, 151.2], label: 'right' }
];
export const AREAS = ['europe', 'africa', 'asia', 'northamerica', 'southamerica', 'oceania'];

// First leg out of each Chinese port: west (Singapore), east (Pacific) or south (Oceania)
const START = {
  ningbo: { west: [[29.9, 122], [28, 122.6], [24, 119.6], [20, 116]], east: [[29.9, 122.2], [30.2, 126], [30.2, 131]], south: [[29.9, 122.2], [25, 125]] },
  guangzhou: { west: [[22.3, 113.8], [20, 114]], east: [[22.3, 113.9], [20.8, 118], [20.6, 121.5], [25, 131]], south: [[22.3, 113.9], [20.4, 118], [20.2, 121.5]] }
};
const MALACCA = [[15, 113], [8, 108], [1.5, 104.8], [1.2, 103.5], [3, 100.6], [6, 95]];
const SUEZ = [...MALACCA, [5.4, 80.5], [9, 65], [12.2, 51], [12.6, 43.4], [20, 38.4], [27.4, 34.2], [30, 32.5], [32.2, 31]];
const GIBRALTAR = [...SUEZ, [34.2, 23], [36, 15.5], [37.7, 10.4], [36.8, 2], [35.95, -4.6], [35.9, -6.3]];
const LEGS = {
  singapore: ['west', [[15, 113], [8, 108], [2.2, 104.9]]],
  jebelali: ['west', [...MALACCA, [5.4, 80.5], [9, 74], [17, 65], [24, 59.8], [26.4, 56.6]]],
  durban: ['west', [...MALACCA, [-6, 78], [-22, 60], [-29.5, 46]]],
  istanbul: ['west', [...SUEZ, [34, 28.3], [36, 27.6], [38, 25.4], [40, 25.8], [40.7, 27.6]]],
  marseille: ['west', [...SUEZ, [34.2, 23], [36, 15.5], [37.7, 10.4], [39.6, 7.3]]],
  casablanca: ['west', GIBRALTAR],
  tangermed: ['west', GIBRALTAR.slice(0, -1)],
  valencia: ['west', [...SUEZ, [34.2, 23], [36, 15.5], [37.7, 10.4], [38.3, 4]]],
  lehavre: ['west', [...GIBRALTAR, [36.7, -9.9], [43.6, -10.3], [48.8, -6], [49.9, -1.5]]],
  antwerp: ['west', [...GIBRALTAR, [36.7, -9.9], [43.6, -10.3], [48.8, -6], [50.3, -1], [51.3, 2]]],
  dakar: ['west', [...GIBRALTAR, [32, -11], [25, -17.5], [19, -18.6]]],
  rotterdam: ['west', [...GIBRALTAR, [36.7, -9.9], [43.6, -10.3], [48.8, -6], [50.3, -1], [51.3, 2]]],
  losangeles: ['east', [[35.5, 150], [41, 172], [42, 195], [39, 222]]],
  newyork: ['east', [[29, 160], [22, 200], [13, 245], [7.2, 277.5], [8.9, 280.4], [13, 283.3], [19.9, 286], [28, 287]]],
  callao: ['east', [[22, 165], [6, 215], [-6, 262]]],
  sanantonio: ['east', [[14, 168], [-12, 215], [-29, 265]]],
  sydney: ['south', [[12, 130], [5, 148], [-3, 159], [-14, 162.5], [-26, 156]]]
};

/* Smooth centripetal curve through [lat, lon] points */
function smooth(pts, per = 10) {
  const P = [pts[0], ...pts, pts.at(-1)], out = [];
  const gap = (a, b) => Math.max(1e-3, Math.hypot(a[0] - b[0], a[1] - b[1]) ** 0.5);
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const t1 = gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3);
    for (let k = 0; k < per; k++) {
      const t = t1 + (t2 - t1) * k / per;
      const mix = (a, b, ta, tb) => a.map((v, j) => (v * (tb - t) + b[j] * (t - ta)) / (tb - ta));
      const a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
      out.push(mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2));
    }
  }
  return [...out, pts.at(-1)];
}

export function route(from, portId) { // from: 'ningbo' or 'guangzhou'
  const [way, leg] = LEGS[portId];
  return smooth([...START[from][way], ...leg, PORTS.find((p) => p.id === portId).at]);
}

export function nauticalMiles(path) {
  const r = Math.PI / 180;
  let sum = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1], [c, d] = path[i];
    const h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
    sum += 2 * 3440.07 * Math.asin(Math.sqrt(h));
  }
  return sum;
}

// Sailing at 16 knots plus 4 to 11 days of port time. This matches the company's own figures for Casablanca: 28 to 35 days from Yiwu, 26 to 33 from Guangzhou.
export function seaDays(hub, portId) {
  const sail = nauticalMiles(route(HUBS[hub].port, portId)) / (16 * 24);
  return [Math.round(sail + 4), Math.round(sail + 11)];
}
