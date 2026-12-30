// Written before the code, by a program in Python that shares nothing with it
// (its own Mercator, PNG and TIFF by hand): docs/OWN_RESOURCES.md.

/** 400 × 300 dots of half a metre in UTM 31N, 100 m to the west and 75 to the north of the project. */
export const AT = { lat: 41.398, lon: 2.17 }
export const UTM = { world: '0.5\n0\n0\n-0.5\n430517.25\n4583347.75\n', corners: [[41.39866947953678, 2.1687951674246415], [41.398686737104924, 2.171187468442434], [41.39733573658829, 2.1712046325672567], [41.39731847983501, 2.168812381078454]] }
/** In degrees, turned thirty and with a step in each direction. */
export const TURNED = { world: '5.196152422706632e-06\n2.2499999999999996e-06\n2.9999999999999997e-06\n-3.8971143170299745e-06\n2.169204098076211\n41.39859917644284\n', corners: [[41.3986, 2.1692], [41.3995, 2.1712784609690825], [41.39833086570489, 2.1721784609690826], [41.39743086570489, 2.1701]] }
/** fixtures/ground.tif: in pieces, packed with differences, and with a hole of nothing at 180–219, 60–99. */
export const GROUND = { corners: [[41.39858114088936, 2.1690355447158702], [41.398598393430056, 2.171427842639897], [41.397247392810456, 2.1714450017338365], [41.39723014108441, 2.1690527533385913]], dots: [[10, 10, 220, 30, 30, 255], [399, 299, 30, 60, 220, 255], [100, 100, 245, 245, 245, 255], [200, 80, 0, 0, 0, 0], [179, 80, 245, 245, 245, 255]] }
/**
 * Two flights over a plot, in metres of the project, x to the east and y to the north. The one of 3 Nov covers from
 * (0, 0) to (60, 40). The one of 1 Dec is the same size, 30 m more to the east: from (30, 0) to (90, 40); and it has
 * nothing in the square from (50, 10) to (60, 20). Written by hand: at each point, which one is seen when all is, and
 * which one on 10 Nov, when the second had not been flown. '' is the map.
 */
export const FLIGHTS = {
  nov: { day: '2026-11-03', at: [0, 0], size: [60, 40], hole: null },
  dec: { day: '2026-12-01', at: [30, 0], size: [60, 40], hole: [50, 10, 60, 20] },
  points: [
    [5, 5, 'nov', 'nov'], [29, 39, 'nov', 'nov'], [31, 1, 'dec', 'nov'], [45, 20, 'dec', 'nov'], [59, 39, 'dec', 'nov'], [61, 20, 'dec', ''],
    [89, 1, 'dec', ''], [55, 15, 'nov', 'nov'], [51, 19, 'nov', 'nov'], [55, 21, 'dec', 'nov'], [91, 20, '', ''], [-1, 20, '', ''],
  ],
} as const
