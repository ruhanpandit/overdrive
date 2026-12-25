/**
 * What the speedometer reads, in m/s. The cars corner and pull away far harder than real ones, so their true
 * speed reads too high everywhere except flat out. This curve gives the figures a GT3 car would show in the
 * same places: about 3 s to 60 mph, 50 to 80 mph in tight corners, 175 to 185 mph flat out, under 200 on boost.
 * Display only. Nothing in the simulation uses it.
 */
const FLAT_OUT = 78, CURVE = 1.5, BOOST_ROOM = 9;

export function shownSpeed(v: number): number {
  if (v <= FLAT_OUT) return FLAT_OUT * (Math.max(0, v) / FLAT_OUT) ** CURVE;
  // Carries on at the same slope, then levels off.
  return FLAT_OUT + BOOST_ROOM * (1 - Math.exp((-(v - FLAT_OUT) * CURVE) / BOOST_ROOM));
}
