// The streets come from whoever gives the map, who sees which area is looked at:
// nothing is asked for before a yes. The same one for every map of the workspace,
// and the one that was already given in the viewer.

const ASKED = 'ifc-photo-map-streets', GEO = 'ifc-geo-consent:v1'
export const streetsAllowed = (): boolean => { try { return localStorage.getItem(ASKED) === '1' || localStorage.getItem(GEO) === '1' } catch { return false } }
/** Not kept: it is asked again the next time. */
export const allowStreets = (): void => { try { localStorage.setItem(ASKED, '1') } catch { /* asked again */ } }
