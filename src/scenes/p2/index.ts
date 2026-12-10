// Chapter 02 · The Many — every scene spec, in film order.
import { sceneRange } from '../../content/film'
import type { SceneSpec } from '../types'
import { convergeSpec } from './Converge'
import { courtSpec } from './Court'
import { machineSpec } from './Machine'
import { paperSpecs } from './Paper'
import { stageSpec } from './Stage'
import { stringsSpec } from './Strings'

export const P2_SPECS: SceneSpec[] = [...paperSpecs(sceneRange('p2.drawings')), stringsSpec, courtSpec, stageSpec, machineSpec, convergeSpec]
