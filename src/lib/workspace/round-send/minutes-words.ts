// What the minutes call each kind of element. Apart, so that a page that only
// needs the word does not bring all of the minutes.

import { ifcClassLabel } from '../../scene-explore/ifc-class-label'
import { priceKey } from '../round/cost'
import type { Tr } from './strings'

const CLASS: Record<string, string> = {
  IFCWALL: 'Walls', IFCSLAB: 'Slabs', IFCDOOR: 'Doors', IFCWINDOW: 'Windows', IFCBEAM: 'Beams', IFCCOLUMN: 'Columns', IFCSTAIR: 'Stairs', IFCSTAIRFLIGHT: 'Stair flights', IFCRAMP: 'Ramps', IFCRAMPFLIGHT: 'Ramps', IFCRAILING: 'Railings', IFCROOF: 'Roofs',
  IFCCOVERING: 'Finishes', IFCCURTAINWALL: 'Curtain walls', IFCFOOTING: 'Foundations', IFCPILE: 'Piles', IFCMEMBER: 'Profiles', IFCPLATE: 'Panels', IFCFURNISHINGELEMENT: 'Furniture', IFCFURNITURE: 'Furniture', IFCREINFORCINGBAR: 'Reinforcement', IFCREINFORCINGMESH: 'Reinforcement',
  IFCBUILDINGSTOREY: 'Storeys', IFCBUILDING: 'Buildings', IFCSITE: 'Plots', IFCPROJECT: 'Data of the project', IFCOPENINGELEMENT: 'Openings', IFCSPACE: 'Rooms',
  IFCPIPESEGMENT: 'Pipes', IFCDUCTSEGMENT: 'Ducts', IFCSANITARYTERMINAL: 'Sanitary fittings', IFCLIGHTFIXTURE: 'Lights', IFCFLOWTERMINAL: 'Fittings of the services', IFCFLOWSEGMENT: 'Pipes and ducts', IFCFLOWFITTING: 'Joints of pipes and ducts', IFCBUILDINGELEMENTPROXY: 'Elements without a type',
}
/** What a kind of element is called by people; the ones without a word keep their class, without the "Ifc". */
export const classText = (tr: Tr, ifcClass: string): string => { const w = CLASS[priceKey(ifcClass)]; return w ? tr(w) : tr('Other: {{name}}', { name: ifcClassLabel(ifcClass).replace(/^Ifc/i, '').replace(/([a-z])([A-Z])/g, '$1 $2') }) }

/** What a class is called for somebody who never saw a model: a class without a word is one more element. */
export const plainClass = (tr: Tr, ifcClass: string): string => { const w = CLASS[priceKey(ifcClass)]; return tr(w ?? 'Other elements') }
