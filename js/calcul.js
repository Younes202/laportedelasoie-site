// Pure quote calculations, with no page access, so they can be tested alone.

// Usable volume and payload of standard containers (nominal volumes are 33 and 67 m³)
export const BOX = {
  fcl20: { m3: 28, kg: 28000 },
  fcl40: { m3: 58, kg: 26500 }
};
const AIR_KG_PER_M3 = 167; // standard air freight volumetric weight

export function advise(m3, kg) {
  if (m3 <= 1 && kg <= 200) return 'air';
  if (m3 <= 15 && kg <= 10000) return 'lcl';
  if (m3 <= BOX.fcl20.m3 && kg <= BOX.fcl20.kg) return 'fcl20';
  return 'fcl40';
}

export function compute(input, rates) {
  const { qty, perCarton, l, w, h, kgCarton, unitPrice, mode } = input;
  const cartons = Math.ceil(qty / perCarton);
  const m3 = (cartons * l * w * h) / 1e6;
  const kg = cartons * kgCarton;
  const fits20 = m3 <= BOX.fcl20.m3 && kg <= BOX.fcl20.kg;
  const chosen = mode === 'auto' ? advise(m3, kg) : mode === 'fcl' ? (fits20 ? 'fcl20' : 'fcl40') : mode;
  const box = BOX[chosen];
  const containers = box ? Math.max(1, Math.ceil(m3 / box.m3), Math.ceil(kg / box.kg)) : 0;
  const airKg = Math.max(kg, m3 * AIR_KG_PER_M3);

  const times = (rate, n) => (rate == null ? null : rate * n);
  const goods = unitPrice > 0 ? unitPrice * qty : null;
  const freight = {
    air: () => times(rates.aerienParKg, airKg),
    lcl: () => times(rates.lclParM3, Math.max(1, m3)),
    fcl20: () => times(rates.fcl20, containers),
    fcl40: () => times(rates.fcl40, containers),
    none: () => 0
  }[chosen]();
  const fee = goods == null || rates.commissionPourcent == null ? null : (goods * rates.commissionPourcent) / 100;
  const inspection = rates.inspection;
  const lines = [goods, freight, fee, inspection];
  const known = lines.filter((v) => v != null && v > 0);
  return {
    cartons, m3, kg, mode: chosen, containers, airKg,
    goods, freight, fee, inspection,
    total: known.length ? known.reduce((a, b) => a + b, 0) : null,
    complete: lines.every((v) => v != null),
    fill: box ? Math.min(1, m3 / (containers * box.m3)) : Math.min(1, m3 / BOX.fcl20.m3)
  };
}
