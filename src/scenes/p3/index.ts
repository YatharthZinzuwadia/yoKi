// Chapter 03 · The Law of Force — every scene spec, in film order.
import type { SceneSpec } from '../types'
import { callsSpec } from './Calls'
import { fightSpec } from './Fight'
import { clubSpec } from './Club'
import { streetSpec } from './Street'
import { wardSpec } from './Ward'

export const P3_SPECS: SceneSpec[] = [streetSpec, clubSpec, callsSpec, fightSpec, wardSpec]
