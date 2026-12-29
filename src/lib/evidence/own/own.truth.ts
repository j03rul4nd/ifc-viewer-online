// Written before the code, by a program in Python that shares nothing with it
// (its own Mercator, PNG and TIFF by hand): docs/OWN_RESOURCES.md.

/** 400 × 300 dots of half a metre in UTM 31N, 100 m to the west and 75 to the north of the project. */
export const AT = { lat: 41.398, lon: 2.17 }
export const UTM = { world: '0.5\n0\n0\n-0.5\n430517.25\n4583347.75\n', corners: [[41.39866947953678, 2.1687951674246415], [41.398686737104924, 2.171187468442434], [41.39733573658829, 2.1712046325672567], [41.39731847983501, 2.168812381078454]] }
/** In degrees, turned thirty and with a step in each direction. */
export const TURNED = { world: '5.196152422706632e-06\n2.2499999999999996e-06\n2.9999999999999997e-06\n-3.8971143170299745e-06\n2.169204098076211\n41.39859917644284\n', corners: [[41.3986, 2.1692], [41.3995, 2.1712784609690825], [41.39833086570489, 2.1721784609690826], [41.39743086570489, 2.1701]] }
/** fixtures/ground.tif: in pieces, packed with differences, and with a hole of nothing at 180–219, 60–99. */
export const GROUND = { corners: [[41.39858114088936, 2.1690355447158702], [41.398598393430056, 2.171427842639897], [41.397247392810456, 2.1714450017338365], [41.39723014108441, 2.1690527533385913]], dots: [[10, 10, 220, 30, 30, 255], [399, 299, 30, 60, 220, 255], [100, 100, 245, 245, 245, 255], [200, 80, 0, 0, 0, 0], [179, 80, 245, 245, 245, 255]] }
