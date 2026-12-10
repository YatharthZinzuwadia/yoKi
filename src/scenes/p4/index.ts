// Chapter 04 · Love, Loyalty & the Cost of Staying — every scene spec, in film order.
import { sceneRange } from '../../content/film'
import type { SceneSpec } from '../types'
import { clearingSpecs, pushSpec } from './Clearing'
import { crashSpec } from './Crash'
import { groupSpecs } from './Group'
import { panditaeinSpec } from './Panditaein'
import { sukkiSpecs } from './Sukki'

export const P4_SPECS: SceneSpec[] = [...sukkiSpecs, crashSpec, panditaeinSpec, ...groupSpecs, ...clearingSpecs(sceneRange('p4.push')), pushSpec()]
