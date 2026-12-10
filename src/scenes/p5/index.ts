// Chapter 05 · The Throne — every scene spec, in film order.
import { sceneRange } from '../../content/film'
import type { SceneSpec } from '../types'
import { fragmentSpecs } from './Fragments'
import { hungerSpec } from './Hunger'
import { mountainSpecs } from './Mountain'
import { pitSpec } from './Pit'

export const P5_SPECS: SceneSpec[] = [
  pitSpec,
  ...fragmentSpecs(sceneRange('p5.carry'), sceneRange('p5.cut'), sceneRange('p5.landing')),
  hungerSpec,
  ...mountainSpecs(sceneRange('p5.summit')),
]
