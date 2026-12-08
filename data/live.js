// ════════════════════════════════════════════════════════════════
//  « AERIE » — RnB nocturne 100 BPM — 64 mesures ≈ 2 min 34
//  Rhodes, nappes, sub, batterie douce, chants d'oiseaux
//  et aboiements de chien (Wikimedia Commons).
//  Strudel : ctrl+entrée = jouer / mettre à jour · ctrl+. = arrêter
// ════════════════════════════════════════════════════════════════

setcpm(100/4) // 100 bpm : 1 cycle = 1 mesure = 2,4 s

// ── SLIDERS (bouge-les en jouant) ──────────────────────────────
const warmth  = slider(2400, 300, 8000, 10) // filtre des Rhodes
const subAmt  = slider(0.55, 0, 1, 0.01)    // niveau du sub
const space   = slider(0.7, 0, 1, 0.01)     // reverb
const dub     = slider(0.3, 0, 0.8, 0.01)   // feedback delay
const birdAmt = slider(0.4, 0, 1, 0.01)     // niveau des oiseaux
const windAmt = slider(0.35, 0, 1, 0.01)    // niveau du vent
const dogAmt  = slider(0.3, 0, 1, 0.01)     // niveau des aboiements
const fairyAmt = slider(0.45, 0, 1, 0.01)   // niveau des bruits féeriques

// ── SAMPLES ────────────────────────────────────────────────────
// Chants d'oiseaux : Wikimedia Commons, domaine public.
// « Bird singing » et « Birds singing in garden ».
samples({
  birdbed: 'https://cdn.jsdelivr.net/gh/CointrOH/radio-aerie@main/assets/birdbed.mp3',
  birdbed2: 'https://cdn.jsdelivr.net/gh/CointrOH/radio-aerie@main/assets/birdbed2.mp3',
  chirp: 'https://cdn.jsdelivr.net/gh/CointrOH/radio-aerie@main/assets/chirp.mp3',
  bark: 'https://cdn.jsdelivr.net/gh/CointrOH/radio-aerie@main/assets/bark.mp3',
  woof: 'https://cdn.jsdelivr.net/gh/CointrOH/radio-aerie@main/assets/woof.mp3',
})

// ── OISEAUX ET CHATS ───────────────────────────────────────────
const birds  = s("birdbed").gain(0.55).postgain(birdAmt).room(space)
const birds2 = s("birdbed2").gain(0.45).postgain(birdAmt).room(space)
const chirp  = s("chirp").gain(0.5).postgain(birdAmt).room(space).delay(0.25).delaytime(0.32).delayfeedback(dub).orbit(4)

// ── ABOIEMENTS DE CHIEN (samples réels) ────────────────────────
// « Barking of a dog » — Wikimedia Commons, Amada44, CC BY-SA 3.0.
const bark = s("bark").gain(0.55).room(space).delay(0.15).delaytime(0.35).delayfeedback(dub).postgain(dogAmt).orbit(4)
const woof = s("woof").gain(0.5).room(space).postgain(dogAmt).orbit(4)

// ── VENT DANS LES ARBRES (bruit filtré qui souffle) ────────────
const wind = s("white")
  .hpf(300).lpf(sine.range(500, 1800).slow(8))
  .gain(sine.range(0.06, 0.16).slow(6))
  .postgain(windAmt).room(space).orbit(4)

const windGust = s("pink")
  .hpf(200).lpf(sine.range(800, 2600).slow(11))
  .gain(sine.range(0.03, 0.09).slow(9))
  .postgain(windAmt).room(space).orbit(4)

// ── BATTERIE RnB ───────────────────────────────────────────────
const kick = s("bd").bank("RolandTR909")
  .struct("x ~ ~ ~ ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~")
  .lpf(750).gain(0.85)

const snare = s("sd").bank("RolandTR909")
  .struct("~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ x")
  .gain(0.5).room(0.3)

const clap = s("cp").bank("RolandTR909")
  .struct("~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~")
  .gain(0.32).room(0.35)

const hats = s("hh*16").bank("RolandTR909")
  .gain(".35 .1 .25 .1 .3 .1 .22 .1 .35 .1 .25 .1 .3 .1 .22 .12")
  .postgain(0.7)

// ── BASSE ──────────────────────────────────────────────────────
const bass = note("<d1 g1 bb1 a1>").struct("x ~ ~ x ~ ~ x ~")
  .s("sine").clip(0.9).gain(0.5).postgain(subAmt).orbit(2)

const warmBass = note("<d1 g1 bb1 a1>").struct("x ~ ~ x ~ ~ x ~")
  .s("triangle").lpf(320).gain(0.18).orbit(2)

// ── RHODES ─────────────────────────────────────────────────────
const rhodes = note("<[d3,a3,c4,e4] [g3,bb3,d4,a4] [bb2,f3,a3,d4] [a2,e3,g3,c#4]>")
  .struct("x ~ ~ x ~ ~ x ~")
  .s("gm_epiano1").attack(0.01).release(0.8)
  .lpf(warmth).gain(0.32).room(space)
  .delay(0.2).delaytime(0.33).delayfeedback(dub).orbit(4)
  .pianoroll({ cycles: 4, playhead: 0.6, fill: 0, labels: 0, background: 'transparent', active: '#9dff4d', inactive: '#2f6b45' })

// ── NAPPE ──────────────────────────────────────────────────────
const pad = note("<[d3,a3,c4] [g3,bb3,d4] [bb2,f3,a3] [a2,e3,c#4]>")
  .s("gm_pad_warm").attack(0.8).release(1.6)
  .lpf(1700).gain(0.14).room(space).orbit(4)

// ── CLAVECIN (clin d'œil, très discret) ────────────────────────
const clavecin = note("d4 f4 a4 c#5 d5 a4 f4 d4")
  .s("gm_harpsichord").lpf(6000).gain(0.16).room(space).orbit(4)

// ── LEAD MÉLANCOLIQUE ─────────────────────────────────────────
const lead = note("<[d4 ~ f4 ~ a4 ~ f4 ~] [g4 ~ bb4 ~ d5 ~ bb4 ~] [bb4 ~ a4 ~ f4 ~ d4 ~] [c#4 ~ e4 ~ a4 ~ g4 ~]>")
  .s("gm_epiano1").attack(0.02).release(1.2)
  .lpf(3200).gain(0.22).room(space)
  .delay(0.35).delaytime(0.36).delayfeedback(dub).orbit(4)

// ── HARMONICA SOLO ─────────────────────────────────────────────
const harmonica = note("<[d4 f4 g4 a4 c5 a4 g4 f4] [d4 f4 g4 a4 c5 d5 c5 a4] [g4 a4 c5 d5 f5 d5 c5 a4] [d4 f4 g4 f4 d4 c4 a3]>")
  .s("gm_harmonica").attack(0.02).release(0.35)
  .lpf(3600).gain(0.30)
  .room(space).delay(0.3).delaytime(0.45).delayfeedback(dub).orbit(5)

// ── FX ─────────────────────────────────────────────────────────
const air   = s("white").hpf(3500).gain(0.02).room(space)
const riser = s("white").seg(16).lpf(saw.range(300, 7000).slow(2)).gain(0.06).room(space)

// ── FÉERIE : carillons, triangle, scintillements ───────────────
const carillon = note("<[d6,a6] [f6,c7] [a6,e7] [c7,g7]>")
  .struct("x ~ ~ x ~ x ~ ~")
  .s("gm_tubular_bells").attack(0.002).release(1.8)
  .lpf(9000).gain(0.10)
  .room(space).delay(0.35).delaytime(0.5).delayfeedback(dub)
  .postgain(fairyAmt).orbit(4)

const celesta = note("d7 f7 a6 c7 e7 a6 f6 d6")
  .s("gm_celesta").attack(0.001).release(0.7)
  .gain(0.09).room(space).delay(0.4).delaytime(0.28).delayfeedback(dub)
  .postgain(fairyAmt).orbit(4)

const triangle = note("<a6 e7 d7 c7>")
  .s("triangle").attack(0.001).decay(0.12).sustain(0).release(0.08)
  .hpf(2500).gain(0.10).room(space)
  .postgain(fairyAmt).orbit(4)

const sparkle = note("<e7 a6 c7 d7 f7 a6>")
  .struct("x ~ x ~ ~ x ~ x")
  .s("gm_glockenspiel").attack(0.001).release(0.5)
  .gain(0.06).room(space).delay(0.45).delaytime(0.19).delayfeedback(dub)
  .postgain(fairyAmt).orbit(4)

const tinkle = note("<a7 c8 e8 d8>")
  .struct("~ x ~ ~ x ~ ~ x")
  .s("gm_tinkle_bell").attack(0.001).release(0.35)
  .gain(0.05).room(space).delay(0.4).delaytime(0.13).delayfeedback(dub)
  .postgain(fairyAmt).orbit(4)

// ════════════════════════════════════════════════════════════════
//  COUCHES JOUÉES ($:) — 64 mesures
// ════════════════════════════════════════════════════════════════
$: stack(
  kick.mask("<0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>"),
  snare.mask("<0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>"),
  clap.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>"),
  hats.mask("<0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 0 0 0 0>"),
)

$: stack(
  bass.mask("<0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>"),
  warmBass.mask("<0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0>"),
)

$: rhodes.mask("<0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>")
$: pad.mask("<1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>")
$: clavecin.mask("<0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>")
$: lead.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")

$: stack(
  birds.mask("<1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0>"),
  birds2.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0>"),
  chirp.mask("<0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0>"),
)

$: stack(
  bark.mask("<0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0>"),
  bark.speed(1.15).mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>"),
  woof.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>"),
)

$: stack(
  wind.mask("<1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>"),
  windGust.mask("<0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1>"),
)

$: stack(
  air.mask("<1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1>"),
  riser.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0>"),
)

$: stack(
  carillon.mask("<1 1 1 1 1 1 1 1 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 1 1 1 1 1 1 1 1>"),
  celesta.mask("<0 0 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1>"),
  triangle.mask("<0 0 0 0 1 0 1 0 0 0 1 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 1 0 0 0>"),
  sparkle.mask("<0 0 1 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 1 0 0 0 1 0>"),
  tinkle.mask("<0 0 0 1 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 1>"),
)

$: harmonica.mask("<0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0>")
