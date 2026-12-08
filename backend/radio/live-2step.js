// ════════════════════════════════════════════════════════════════
//  « AERIE » — instru 2-step 150 BPM — 96 mesures ≈ 2 min 34
//  UK garage 2-step aérien et sombre : kick syncopé, caisse claire
//  en 2-step, sub profond, nappes de supersaw, plucks orientaux
//  (gamme harmonique de ré), airs de « Matrix » et de « Blade ».
//  Aucun sample : uniquement la boîte à rythmes TR-909 et des synthés.
//  Sliders + visualisations Strudel (pianoroll, punchcard, spiral,
//  scope, spectrum, pitchwheel) inclus.
//  Strudel : ctrl+entrée = jouer / mettre à jour · ctrl+. = arrêter
// ════════════════════════════════════════════════════════════════

setcpm(150/4) // 2-step : 150 bpm, 1 cycle = 1 mesure = 1,60 s

// ── SLIDERS (bouge-les en jouant) ──────────────────────────────
const cut    = slider(1800, 250, 9000, 10) // filtre des nappes
const subAmt = slider(0.55, 0, 1, 0.01)    // niveau du sub
const space  = slider(0.5, 0, 1, 0.01)     // reverb
const dub    = slider(0.35, 0, 0.9, 0.01)  // feedback du delay
const air    = slider(0.3, 0, 0.8, 0.01)   // charleys / shaker

// ── BATTERIE 2-STEP ────────────────────────────────────────────
// kick : 1, puis contretemps de la 2e et de la 3e noire
const kick = s("bd").bank("RolandTR909")
  .struct("x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~")
  .gain(0.9)

const kickIntro = s("bd").bank("RolandTR909")
  .struct("x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~")
  .lpf(400).gain(0.7)

// caisse claire 2-step : temps 3 et contretemps du 4
const snare = s("cp").bank("RolandTR909")
  .struct("~ ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ x")
  .gain(0.55).room(0.25)

const ghost = s("sd").bank("RolandTR909")
  .struct("~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~ ~ x")
  .gain(0.15).room(0.2)

const hats = s("hh*16").bank("RolandTR909")
  .n("0 1 2 3 1 2 0 3 2 1 3 0 1 2 3 1")
  .gain(".55 .18 .4 .18 .5 .18 .45 .18 .55 .18 .4 .18 .5 .18 .45 .22")
  .postgain(air)

const shaker = s("hh*16").bank("RolandTR909")
  .gain(".12 .06 .1 .06 .12 .06 .1 .06 .12 .06 .1 .06 .12 .06 .1 .08")
  .hpf(8000).postgain(air)

// ── SUB ET BASSE ───────────────────────────────────────────────
const sub = note("<d1 d1 f1 g1>").struct("x ~ ~ x ~ ~ x ~")
  .s("sine").clip(0.9).gain(0.5).postgain(subAmt).orbit(2)

const bass = note("<d1 d1 f1 g1>").struct("~ x ~ ~ x ~ ~ x")
  .s("triangle").clip(0.9).gain(0.22).orbit(2)

// ── NAPPES ─────────────────────────────────────────────────────
const pads = note("<[d3,f3,a3,c4] [bb2,d3,f3,a3] [g2,bb2,d3,f3] [a2,c#3,e3,g3]>")
  .s("supersaw").attack(1.2).release(2.0)
  .lpf(cut).lpq(2).gain(0.15).room(space).orbit(4)

// ── AIR / NAPPE AÉRIENNE ───────────────────────────────────────
const airy = note("<d5 f5 a5 c6>")
  .s("sine").attack(1.5).release(3.0).gain(0.05)
  .room(space).delay(0.4).delaytime(0.56).delayfeedback(dub).orbit(4)

const wind = s("white").hpf(3000).gain(0.025).room(space)

// ── PLUCK ORIENTAL (gamme harmonique de ré) ────────────────────
const lead = note("<[d4 f4 a4 c#5 a4 f4 d4 e4] [f4 a4 d5 c#5 a4 f4 e4 d4] [bb3 d4 f4 a4 f4 d4 bb3 a3] [g3 bb3 d4 f4 a4 c#5 e5 d5]>")
  .s("triangle").attack(0.005).decay(0.25).sustain(0).release(0.3)
  .lpf(4000).gain(0.3)
  .room(space).delay(0.35).delaytime(0.67).delayfeedback(dub).orbit(4)

// ── BLIPS MATRIX ───────────────────────────────────────────────
const blips = note("~ ~ a5 ~ ~ c#6 ~ ~")
  .s("square").attack(0.001).decay(0.08).sustain(0).release(0.05)
  .gain(0.08).room(space).delay(0.5).delaytime(0.28).delayfeedback(dub).orbit(4)

// ── FX ─────────────────────────────────────────────────────────
const riser = s("white").seg(16).lpf(saw.range(300, 9000).slow(2)).gain(0.09).room(space)
const down  = s("white").seg(16).lpf(saw.range(6000, 200).slow(2)).gain(0.08).room(space)
const crash = s("cr").bank("RolandTR909").room(0.6).gain(0.35)

// ── CLAVECIN MÉDIÉVAL (organum en quintes parallèles) ──────────
const clavecin = note("<[ [d4,a4] [f4,c5] [d4,a4] [a4,e5] [d4,a4] [f4,c5] [a4,e5] [d4,a4] ] [ [g4,d5] [bb4,f5] [g4,d5] [d5,a5] [g4,d5] [bb4,f5] [d5,a5] [g4,d5] ] [ [a4,e5] [c#5,g5] [a4,e5] [e5,b5] [a4,e5] [c#5,g5] [e5,b5] [a4,e5] ] [ [d4,a4] [f4,c5] [a4,e5] [d5,a5] [f5,c6] [d5,a5] [a4,e5] [d4,a4] ]>")
  .s("gm_harpsichord")
  .lpf(7500).lpq(1)
  .gain(0.32)
  .room(space).delay(0.3).delaytime(0.32).delayfeedback(dub)
  .orbit(4)

// ── VOIX DE CHAT (samples) ─────────────────────────────────────
// « Meow of a Siamese cat » — Wikimedia Commons, CC0.
// « Cat making noises at the birds outside » — Wikimedia Commons, CC BY 2.0.
const mp3url = (b64) => URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' }))



// ════════════════════════════════════════════════════════════════
//  LES COUCHES JOUÉES ($:)
// ════════════════════════════════════════════════════════════════

$: kick.mask("<0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>")._pianoroll({ cycles: 2, playhead: 0.6, active: '#c8ffdd', inactive: '#1d3a2c', fill: 1 })
$: kickIntro.mask("<0 0 0 0 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>")
$: stack(snare, ghost).mask("<0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")._punchcard({ cycles: 2, playhead: 0.6, active: '#ffd9a0', inactive: '#3a2c1d', fill: 1 })
$: hats.mask("<0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>")
$: shaker.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")
$: sub.mask("<0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>")._scope({ color: '#7fe7ff', thickness: 2, scale: 0.35 })
$: bass.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")
$: pads.mask("<1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>")._spectrum({ thickness: 2, speed: 1, min: -70, max: -10 })
$: stack(airy, wind).mask("<1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1>")
$: lead.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")._spiral({ steady: 0.96, thickness: 5, activeColor: '#d0b3ff', size: 300 })
$: blips.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")._pitchwheel({ thickness: 5, hapRadius: 8, margin: 10 })
$: clavecin.mask("<0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>")
$: stack(riser.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0>"), down.mask("<0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>"), crash.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0>"))

// ── AUTRES VISUALISATIONS DISPO ────────────────────────────────
// pianoroll({ cycles: 4, playhead: .5, labels: 1, vertical: 0 })
// punchcard({ cycles: 2, fill: 1, colorizeInactive: 1 })
// spiral({ steady: .96, logSpiral: 1, thickness: 6, size: 260 })
// scope({ color: '#7fe7ff', align: 1, scale: .5, pos: .8 })
// spectrum({ thickness: 2, min: -80, max: 0, speed: 1.5 })
// pitchwheel({ root: 'D', mode: 'minor', margin: 8 })
// tout voir d'un coup : all(pianoroll)
