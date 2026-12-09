// The sigil — a monoline PROFILE bust of yoKi, facing left like a king on a coin: short
// swept-back hair, a heavy straight brow, a straight nose, the Rajwadi moustache with its
// upturned point, a full groomed beard, a thick neck and high shoulders, a tailored jacket,
// arms crossed with the right forearm in front (the kada on its wrist). Stoic, fit, rich.
// Every marker is its own layer so it can be traced, lit and dimmed independently.
// Profile facing left shows his LEFT side, so the scar (under the left eye) and the bite
// (left shoulder) are on the near side. viewBox 0 0 400 480.
// The wordmark — `yoKi` as a single-line signature, strokes in pen order.
//
// To replace with hand-drawn versions: see docs/guides/03-edit-content.md.

export const SIGIL_VIEWBOX = '0 0 400 480'

export type SigilPart =
  | 'contour'
  | 'kada'
  | 'thread'
  | 'capsule'
  | 'scar'
  | 'bite'
  | 'moustache'
  | 'beard'
  | 'moon'

/** Paths per part. Each string is one stroke (traced in order). */
export const SIGIL: Record<SigilPart, string[]> = {
  // head, face, ear, neck, shoulders, crossed arms, jacket
  contour: [
    // hair: nape → back of the head → crown → swept-back quiff → hairline
    'M 276 182 C 291 164 297 132 289 104 C 281 78 256 64 228 62 C 200 60 176 64 164 74 C 154 82 151 94 156 106 C 158 112 160 119 162 126',
    // face in profile: forehead → brow ridge → straight nose → under the nose
    'M 162 126 C 159 137 157 147 152 155 C 151 160 153 164 156 168 C 151 176 144 186 136 195 C 131 199 130 203 133 206 C 136 208 143 208 149 208',
    // nostril wing
    'M 136 202 C 139 198 145 198 147 204',
    // hair texture, swept back
    'M 173 96 C 197 88 231 88 261 100',
    'M 167 110 C 194 102 227 102 257 114',
    // side fade
    'M 229 142 C 245 133 262 135 278 146',
    // brow: low, straight, heavy (the stern look)
    'M 158 157 C 169 152 183 152 195 156',
    // eye: upper lid
    'M 164 167 C 169 163 176 163 181 166',
    // eye: lower lid
    'M 166 173 C 172 174 177 173 180 169',
    // eye: lid crease (depth under the brow)
    'M 162 162 C 169 159 178 159 185 162',
    // cheekbone
    'M 187 186 C 195 190 204 197 210 206',
    // ear
    'M 238 176 C 246 167 261 172 259 190 C 258 204 252 213 241 214',
    // inner ear
    'M 245 183 C 250 181 254 186 250 195',
    // back of the neck → high trapezius → shoulder → down the near (left) arm
    'M 276 180 C 279 206 284 226 294 242 C 310 262 336 274 360 288 C 380 302 388 330 389 370 C 390 410 390 440 390 470',
    // near arm below the crossed forearm
    'M 330 432 C 331 446 332 458 333 470',
    // jacket collar round the neck
    'M 284 246 C 262 266 232 290 206 306',
    // collar point
    'M 206 306 L 190 336 L 220 318',
    // throat under the beard
    'M 204 284 C 204 294 204 304 204 312',
    // shirt front down to the crossed arms
    'M 204 312 C 192 334 184 362 178 401',
    // right forearm crossed in front of the chest (top edge, tapering to the wrist)
    'M 176 400 C 212 390 256 388 296 390',
    // right forearm (bottom edge)
    'M 180 430 C 216 428 256 420 296 416',
    // the elbow end of the crossed forearm
    'M 176 400 C 168 408 170 424 180 430',
    // right hand gripping the near bicep (knuckles)
    'M 306 384 C 318 374 336 376 344 386 C 352 396 352 410 344 418 C 336 426 318 426 306 422',
    // finger
    'M 322 384 C 326 392 326 402 322 410',
    // finger
    'M 334 388 C 338 396 338 406 334 414',
    // lapel of a tailored jacket
    'M 220 318 C 232 342 242 364 250 386',
  ],
  // the kada on the right wrist, where the crossed forearm meets the hand (a ring seen edge-on)
  kada: [
    'M 298 384 C 291 384 289 422 298 422 C 306 422 308 386 301 384 Z',
    'M 306 388 C 310 398 310 410 306 418',
  ],
  // Hanumanji's black thread, from the back of the neck down to the chest
  thread: [
    'M 268 258 C 246 290 216 318 192 338',
  ],
  // the capsule trinket: a cylinder with domed ends
  capsule: [
    'M 184 340 C 184 334 196 334 196 340 L 196 362 C 196 368 184 368 184 362 Z',
    'M 184 347 L 196 347',
  ],
  // scar under the left (near) eye, with stitch marks
  scar: [
    'M 171 183 L 183 180',
    'M 174 179 L 175 184',
    'M 180 178 L 180 184',
  ],
  // bite on the left shoulder: two dotted arcs
  bite: [
    'M 342 322 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 349 318 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 356 318 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 362 322 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 343 336 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 350 340 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 357 340 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
    'M 363 336 m -1.6 0 a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0',
  ],
  // Rajwadi moustache: from under the nose, swept forward, the tip turned up to a point
  moustache: [
    // top edge, ending in the upturned point
    'M 166 218 C 160 212 154 208 148 208 C 137 208 127 211 118 214 C 110 216 104 213 102 207 C 100 202 101 197 104 193',
    // lower edge
    'M 166 222 C 155 224 141 225 129 221 C 122 220 114 218 111 214',
  ],
  // full groomed beard along the jaw to the chin
  beard: [
    // outline: below the moustache → chin → jaw → up to the ear
    'M 143 223 C 136 235 134 251 137 265 C 141 278 158 285 178 285 C 194 285 210 279 218 269 C 229 255 236 235 239 216',
    // sideburn into the beard
    'M 232 177 C 236 190 238 202 239 214',
    // flow lines
    'M 192 236 C 190 250 184 264 174 276',
    'M 214 230 C 214 246 208 260 198 272',
  ],
  // crescent moon (finale only)
  moon: [
    'M 340 30 C 322 30 310 44 312 60 C 314 74 326 82 340 80 C 330 74 324 64 326 52 C 328 40 334 34 340 30 Z',
  ],
}

export const WORDMARK_VIEWBOX = '0 0 250 150'

/** `yoKi`, single-line, in pen order. */
export const WORDMARK: string[] = [
  // y: left arm, cup, rising right arm continuing into the descender loop, sweeping into the o
  'M 14 50 C 16 66 20 86 30 90 C 40 94 48 80 50 52 C 52 80 52 108 46 124 C 40 140 22 142 20 130 C 18 118 40 104 64 92 C 70 89 74 86 76 82',
  // o
  'M 92 56 C 78 54 70 68 72 80 C 74 92 86 96 96 88 C 104 80 104 62 92 56',
  // K stem
  'M 128 12 C 127 40 126 70 124 98',
  // K arm, flicking up like a moustache tip
  'M 126 64 C 140 52 156 36 164 20 C 168 12 176 12 176 20 C 176 26 170 28 166 24',
  // K leg
  'M 132 60 C 142 72 152 86 170 96 C 174 98 178 96 180 92',
  // i stem with a tail
  'M 196 58 C 196 72 195 84 196 92 C 197 98 202 98 208 92',
  // i dot
  'M 197 38 C 199 37 200 38 199 40 C 198 41 196 40 197 38 Z',
]
