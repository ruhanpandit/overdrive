import { BAY_CAR } from './common';
import { shot, type Plan } from './lang';

/** Vane sits at the low table by the door, and Kestrel stands, because the chairs have arms. */
const COFFEE = `0 #hanglamp at=3.75,2.12,0.75
        0 #armchair at=2.15,0,1.05,90`;

const NL = '\n        ';

/** The cave's light swells and sinks like breathing, about once every four seconds. */
const breathing = (seconds: number): string => Array.from({ length: Math.ceil(seconds / 4) }, (_, i) => `${i * 4}/2 light dim=1.15${NL}${i * 4 + 2}/2 light dim=0.5${NL}${i * 4} sfx hum`).join(NL);

export const ep2: Record<string, Plan[]> = {
  'ep2-open': [
    shot({ gap: { 1: 0.7, 2: 0.9, 3: 0.9 }, tail: 0.45, live: false },
      { set: 'road', spot: 'straight', light: 'day', grade: 'clip', play: `
        0 music play=none
        0 sfx crackle
        0 #records at=0,-0.5,-5,0
        0 cam at=0.4,3.4,0.6 to=-0.2,4.62,-5 f=27
        0~L2 cam at=0.35,3.5,0.1` },
      { set: 'road', at: 'L2-0.35', spot: 'straight', light: 'harbor', grade: 'clip', play: `
        0 #farlights_harbor at=0,0,-26
        0 Onyx at=0.12,-0.95,8 both=rest look=cam face=blank mood=still
        L2-0.35 sfx static
        L2+1.4 sfx crackle
        0 cam at=0.3,1.74,0.3 to=0.12,1.68,-0.95 f=23 focus=Onyx blur=0.7` },
      { set: 'garage', at: 'L3-0.35', grade: 'clip', play: `
        0 #handset at=3.26,1.95,-1.62,196 k=0
        L3-0.2 #handset k=1
        L3-0.35 sfx static
        L3+0.8 sfx static
        L3$-0.6 sfx static
        L3$-0.4~E fx tear=1
        0 cam at=2.9,2.1,-2.1 to=3.17,2.1,-1.62 f=22 blur=0.8 focus=#handset
        E-0.04 fx black=1` }),
    shot({ gap: { 1: 0.9 }, tail: 2.2, live: false },
      { set: 'road', spot: 'straight', play: `
        0 sfx wind
        0 @Kestrel at=1.2,-150,0 rev=1
        0~2.75 @Kestrel go=1.35,-4
        2.75~3.4 @Kestrel go=1.0,60
        0.4 fx at=1.2,0.4,-110 size=5 dust
        1.0 fx at=1.2,0.4,-80 size=5 dust
        1.6 fx at=1.2,0.4,-52 size=5 dust
        2.1 fx at=1.2,0.4,-30 size=4 dust
        2.6 fx at=1.4,0.4,-9 size=3 dust
        0 cam at=3.1,0.2,0.4 to=1.6,1.1,-14 f=46 ease=none
        1.4~2.7 cam shake=1.6
        2.7/0.4 cam shake=0
        2.72 sfx pass
        2.78/0.3 cam roll=82
        3.05 sfx thump
        0 text title=0
        3.1 text title=1
        0 text tip=1
        0 CrewA at=9,-5,-100
        3.0~4.1 CrewA go=3.05,-1.5,40
        3.6 sfx step
        4.0 sfx step
        4.25 sfx beep
        4.35/0.45 CrewA crouch r=^3.1,0.35,0.0 look=cam
        4.8/0.5 cam roll=0
        4.8 text tip=0
        5.2 sfx clunk` },
      { set: 'road', at: '5.75', spot: 'straight', drive: 46, play: `
        0 music play=drive
        0 @Kestrel at=1.2,-220,0 rev=0.9
        5.75~E @Kestrel go=0.4,-214
        0 cam at=-0.6,1.0,-229 to=0.7,1.3,-214 f=44 shake=0.35
        5.75~E cam at=0.1,0.85,-227.5
        6.5 fx at=0.6,0.3,-60 size=2 dust
        E-0.25 sfx whoosh` }),
    shot({ gap: { 1: 1.4, 2: 0.4, 3: 0.4 }, tail: 0.7, live: false },
      { set: 'control', play: `
        0 music play=none
        0 sfx hum
        4 sfx hum
        8 sfx hum
        12 sfx hum
        16 sfx hum
        ${COFFEE}
        0 #cup at=3.05,0.5,1.05
        0 #saucer at=3.05,0.52,1.05
        0 #cup_b at=3.42,0.5,1.12
        0 Vane at=2.18,1.05,90 sit off=coat,skirt hold=pot r=^3.05,0.86,1.05 l=knee look=^3.05,0.5,1.05 face=smile
        0 #pouring at=3.1,0.8,1.05 k=0
        0.3/0.2 #pouring k=1
        0.3 sfx pour
        1.6/0.3 Vane r=^3.36,0.86,1.12
        1.6/0.3 #pouring at=3.42,0.8,1.12
        L1$/0.2 #pouring k=0
        0 Kestrel at=4.05,0.85,-90 hold=cap r=0.02,0.12,0.22 l=-0.02,0.12,0.24 gripl=grip look=0,-10 face=calm
        L1 Vane look=Kestrel
        L1"How's the truck"-0.3 #pot_x at=3.45,0.48,0.88
        L1"How's the truck"-0.3 Vane drop
        L1"How's the truck"-0.2/0.3 Vane r=^3.4,0.56,1.1
        L1"How's the truck"+0.1 Vane hold=cup_b
        L1"How's the truck"+0.15/0.6 Vane r=^3.72,0.98,0.98
        L1"How's the truck"+0.4/0.5 Kestrel l=^3.78,0.98,0.94
        L1$+0.15 Vane drop
        L1$+0.15 Kestrel holdl=cup_c
        L1$+0.2/0.5 Kestrel l=0.03,0.32,0.3 look=Vane
        L1$+0.2/0.5 Vane r=knee
        L2"Truck's" Kestrel look=0,-24 face=tight
        L3 Vane tinyShake
        L3"I just signed"/0.4 Vane r=open face=kind
        L3"Listen"/0.5 Vane look=Kestrel r=knee
        L3"and it's a lovely"/0.6 Vane r=^3.05,0.6,1.05
        L3"People like"-0.1 Vane hold=cup_d
        L3"People like"/0.4 Vane r=near look=0,-18 face=smile
        0 cam at=3.12,1.4,4.1 to=3.12,1.18,1 f=37` }),
    shot({ gap: { 1: 0.5, 2: 0.6, 3: 0.5 }, tail: 0.9, live: false },
      { set: 'control', play: `
        ${COFFEE}
        0 #pot_x at=3.45,0.48,0.88
        0 Vane at=2.18,1.05,90 sit off=coat,skirt holdl=cup_d l=near r=knee look=Kestrel
        0 Kestrel at=4.05,0.85,-90 hold=cap r=0.02,0.12,0.22 holdl=cup_c l=0.03,0.32,0.3 look=0,-30 face=tight
        L1 Vane shrug
        L1"up and up"/0.4 Vane r=open
        L1"It needs"/0.4 Vane r=knee
        L1$-0.4 Kestrel sigh
        L2 Kestrel look=0,-22
        L2$ Kestrel look=0,-30
        L3"walking away"/0.4 Vane r=offer grip=flat
        L3"Kestrel." Vane r=knee
        L3"I'm not an animal" Kestrel look=Vane face=worry
        0 cam at=1.42,1.45,1.72 to=3.9,1.58,0.85 f=34 focus=Kestrel blur=0.55
        0~E cam at=1.6,1.45,1.55 to=4.05,1.66,0.85 f=29` }),
    shot({ gap: { 1: 0.5, 2: 0.5, 3: 0.7 }, tail: 4.2, live: false },
      { set: 'control', play: `
        ${COFFEE}
        0 #pot_x at=3.45,0.48,0.88
        0 #cup at=3.05,0.5,1.05
        0 #saucer at=3.05,0.52,1.05
        0 Vane at=2.18,1.05,90 sit off=coat,skirt hold=spoon holdl=cup_d r=0.02,0.38,0.32 l=0.02,0.3,0.32 look=Kestrel face=smile
        0 Kestrel at=4.05,0.85,-90 hold=cap r=0.02,0.12,0.22 holdl=cup_c l=0.03,0.32,0.3 look=Vane face=calm
        0~L3"All of it" Vane stir
        L1/0.6 Kestrel l=^3.55,0.62,1.1
        L1$ #cup_c at=3.52,0.5,1.12
        L1$ sfx clink
        L1$+0.1/0.5 Kestrel l=rest
        L2 Vane look=0,-26
        L2 Vane shrug
        L3-0.2 Vane look=Kestrel
        L3 Kestrel nod
        L3"All of it" Vane face=calm
        L3$+0.9 Vane look=0,-26
        L3$+0.9/3 Vane stir
        L3$+0.9 sfx clink
        L3$+1.6 sfx clink
        L3$+2.3 sfx clink
        L3$+3.0 sfx clink
        L3$+1.7/0.7 Kestrel r=head
        L3$+2.35 #cap on=Kestrel.head
        L3$+2.5/0.6 Kestrel r=rest
        0 cam at=4.5,2.02,1.42 to=2.45,1.12,1.0 f=36 focus=Vane blur=0.5` }),
  ],
  'ep2-1': [
    shot({ gap: { 1: 1.5, 2: 1.3 }, tail: 2.4, live: false },
      { set: 'cabin', drive: 0, light: 'dusk', play: `
        0 music play=none
        0 sfx hum
        0 #daylight_red at=3.4,-0.4,0.1,-90
        0 You at=0,0,0 drive both=wheel grip=grip gripl=grip look=0,-4 mood=still
        0 Kestrel at=1.9,1.9,-150 look=^0.4,1.3,0.1 face=frown
        0.2~1.2 Kestrel go=1.2,0.16,-94
        1.0/0.6 Kestrel lift=-0.17
        0.6/0.6 light dim=0.62
        1.0/0.6 Kestrel lean
        1.1 You look=Kestrel
        L1-0.1/0.6 Kestrel r=^0.24,1.24,0.17 look=^0.1,1.25,0.15 grip=grip
        L1"Who did" Kestrel shake
        L1"That's no good"-0.1/0.3 Kestrel r=^0.62,1.3,0.1
        L1"That's no good"-0.05/0.12 You move=0.05,-0.07 jolt
        L1"That's no good"-0.05 sfx ratchet
        L1"That's no good"+0.35/0.2 Kestrel r=^0.68,1.28,0.08
        L1"That's no good"+0.4 sfx ratchet
        L1"That's no good"+0.45/0.12 You move=0.06,-0.1 jolt look=0,10
        L1$+0.2/0.5 Kestrel r=^0.72,0.98,0.1 l=^0.72,0.98,0.38 look=You face=kind
        L2 You look=Kestrel
        L2"let go" You both=near grip=loose gripl=loose
        L2"Cross your"/0.5 Kestrel both=cross grip=flat gripl=flat face=calm
        L2"like this"+0.6/0.6 You both=cross grip=flat gripl=flat
        L2"like this"+1.2 Kestrel nod
        L2"It's thumbs"/0.5 Kestrel r=^0.74,1.2,0.05 l=^0.72,0.98,0.38 grip=fist
        L2"takes their"/0.3 Kestrel r=^0.72,1.36,0.1
        L2$+0.2 Kestrel face=kind
        L2$+0.4/0.4 Kestrel lift=0
        L2$+0.4/0.4 Kestrel stand r=^0.72,1.86,0.1 look=0,0
        L2$+0.95 sfx tap
        L2$+0.95 Kestrel twoTaps
        L2$+1.25 sfx tap
        L2$+1.45/1.1 Kestrel go=2.6,-2.6 r=rest l=rest
        L2$+1.4/0.6 light dim=1.1
        0 cam at=-0.72,1.04,0.62 to=0.72,1.42,0.12 f=43` }),
    shot({ gap: { 1: 0.8, 2: 0.5, 3: 0.7 }, tail: 0.9, live: false },
      { set: 'cabin', drive: 0, light: 'dusk', play: `
        0 #daylight_red at=3.4,-0.4,0.1,-90
        0 You at=0.05,-0.06,0 drive both=cross look=0,-10 mood=still
        0.3/0.8 You r=0.12,0.44,0.36 l=0.12,0.44,0.36 look=0,-24 grip=fist gripl=fist
        1.2/0.4 You grip=point gripl=point
        1.9/0.4 You grip=fist gripl=fist
        0 cam at=-0.72,1.2,0.72 to=0.15,1.32,0.12 f=42` },
      { set: 'road', at: 'L1$+0.2', spot: 'grid', play: `
        0 @You at=0,0,0 lights=1 rev=0.1
        0 @Halo at=-3.4,4.5,0
        0 @Kestrel at=0,-13,0 rev=0.25
        L1$+0.2~L2$-0.4 @Kestrel go=0,-4.7
        L2$-0.3 sfx creak
        0 #mirrorfull at=0.93,0.9,0.72,-8 on=@You scale=1.15
        L3-0.1 music play=drums
        L3-0.1 music level=0.8
        0 cam at=4.7,0.55,-1.0 to=-0.2,0.72,-1.9 f=46
        L1$+0.2~L3 cam at=4.4,0.55,-0.6
        L3"Don't let"~L3"let Kestrel get" cam at=1.36,0.98,-0.35
        L3"Don't let"~L3"let Kestrel get" cam to=1.06,0.9,0.72 f=26` }),
  ],
  'ep2-2': [
    shot({ gap: { 1: 0.9 }, tail: 1.3, live: true },
      { set: 'studio', play: `
        0 music play=studio
        0 Juno at=0,-0.75,0 tall face=tv look=#card_new holdl=card_new l=read r=out
        0 #cards at=0.62,1.02,0.05
        L1"When the clock"/0.5 Juno r=near
        L1"and there's" Juno face=smile
        L1"visual moment" Juno face=squint r=rest
        L1"visual moment" music level=0.4
        L1"That's all"-0.3/0.3 Juno r=0.08,0.42,0.34
        L1"That's all"-0.05/0.35 #card_new rot=0,180,0
        L1"That's all"-0.05 sfx paper
        L1"That's all"-0.05 music play=none
        L1"it says"/0.4 Juno l=0.12,0.86,0.3 look=#card_new r=rest
        L1"it says"+0.8/0.4 Juno l=read
        L1"it says"+0.8/0.35 #card_new rot=0,360,0
        L1"it says"+1.0 Juno look=cam face=blank
        L1"A visual moment"-0.35/0.3 Juno r=0.3,0.72,0.3 l=0.3,0.62,0.3 grip=two
        L1"A visual moment" Juno face=tv
        L1"A visual moment"+0.3/0.15 Juno r=0.3,0.66,0.3 grip=fist
        L1"A visual moment"+0.5/0.15 Juno r=0.3,0.72,0.3 grip=two
        L1"A visual moment"+0.7/0.15 Juno r=0.3,0.66,0.3 grip=fist
        L1$+0.3/0.5 Juno look=14,6 face=worry r=rest l=read
        0 cam at=0,1.62,2.75 to=0,1.42,-0.75 f=36
        0~E cam at=0,1.6,1.35` }),
    shot({ gap: { 1: 6.4 }, tail: 0.35, live: false },
      { set: 'road', spot: 'nine', play: `
        0 text big=0
        3 text big=1
        0 @Halo at=1.6,-46,0 lights=1
        0~2.0 @Halo go=1.4,-9
        1.3 @Halo lights=0
        1.3 sfx power
        ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2 + 0.4; return `0 #flares_${i} at=${(1.4 + Math.cos(a) * 2.6).toFixed(1)},0,${(-9 + Math.sin(a) * 3.6).toFixed(1)}`; }).join(NL)}
        3.0 sfx boom
        ${[0, 3, 6].map((i) => { const a = (i / 8) * Math.PI * 2 + 0.4; return `${3 + i * 0.03} fx at=${(1.4 + Math.cos(a) * 2.6).toFixed(1)},0.6,${(-9 + Math.sin(a) * 3.6).toFixed(1)} size=0.75 boom`; }).join(NL)}
        3.05 fx at=1.4,0.8,-9 size=5 smoke sparks
        3.4 fx at=0.6,0.8,-8 size=5 smoke
        3.9 fx at=2.4,0.8,-9 size=4 smoke
        4.4 sfx fire
        3.0/0.15 fx white=0.55
        3.15/0.5 fx white=0
        3.0/0.1 cam shake=2
        3.2/1.4 cam shake=0
        0 Halo at=3.1,-7.6,20 look=0,-14 vis=0 mood=still
        3.1 Halo vis=1
        3.1 #fire on=Halo.l k=1
        3.1 Halo l=0.2,0.36,0.3
        4.3 #fire k=1
        4.7/0.4 Halo r=-0.12,0.4,0.36 grip=flat look=Halo.l
        5.1 Halo pat
        5.9 Halo pat
        5.7/0.8 #fire k=0
        5.6 sfx whoosh
        L1+0.5 Halo look=cam
        L1"That's Halo"-0.3/0.6 Halo r=0.3,0.6,0.28 l=rest
        0 cam at=5.4,0.3,2 to=2.2,1.0,-9 f=30
        5.2~L1 cam f=22 to=2.95,1.3,-7.6` }),
    shot({ gap: { 1: 0.8, 2: 0.5 }, tail: 0.5 },
      { set: 'garage', light: 'bench', play: `
        ${BAY_CAR}
        0 sfx buzz
        3 sfx buzz
        9 sfx buzz
        15 sfx buzz
        0 #trucks at=0.4,0.955,-3.68
        0 #bottlecap at=0.4,0.988,-3.7
        0 #chopsticks at=0.92,0.99,-3.6,100 k=1
        0 You at=1.32,-2.62,205 look=#trucks hold=mug r=near
        0 Vega at=-0.75,-2.85,150 look=#trucks r=desk l=hip face=tired
        L1"Eleven"/0.6 Vega r=^0.24,1.02,-3.6 grip=point
        L1"I had the aerial"/0.5 Vega r=pointup look=You
        L1"I got a direction"/1.4 Vega go=-0.1,-2.85,160
        L1$-0.2/0.5 Vega r=^0.8,1.02,-3.55 look=#trucks
        2.6/0.6 You r=^0.52,1.06,-3.62
        3.2 #mug at=0.52,1.01,-3.62
        3.2 sfx tap
        3.25/0.5 You r=rest
        L2-0.45/0.3 Vega r=^0.6,1.04,-3.6
        L2-0.15/0.4 #mug go=0.98,0.99,-3.55
        L2-0.15/0.4 Vega r=^0.94,1.05,-3.5
        L2-0.15 sfx tap
        L2"It came from"/0.4 Vega r=^0.9,1.02,-3.56
        L2"our truck park"/0.5 #chopsticks go=0.62,1.0,-3.62,-68
        L2"our truck park"/0.5 Vega r=^0.62,1.03,-3.58
        L2"So it's" Vega look=You r=desk
        L2"four hundred"/0.4 Vega l=open
        L2"and one of them's"/0.4 Vega l=chest face=tight
        L2"for a laugh"-0.2 Vega face=sad turn=95 look=You
        0 cam at=1.02,2.42,-1.55 to=0.34,1.0,-3.6 f=36
        L2"So it's"~L2"for a laugh" cam to=-0.02,1.58,-2.9 at=1.0,1.85,-1.35 f=28
        L2"So it's" cam focus=Vega blur=0.4` }),
    shot({ gap: { 1: 1.1 }, tail: 1 },
      { set: 'garage', light: 'below', play: `
        0 #trucks at=0.4,0.955,-3.7
        0 #bottlecap at=0.4,0.988,-3.54
        0 light lamp=0.55,0.98,-3.1
        0 Vega at=0.42,-2.92,180 lean look=#bottlecap face=tired l=^0.05,1.0,-3.45 r=^0.42,1.04,-3.48 grip=point
        0.45/0.3 #bottlecap go=0.415,0.988,-3.54
        0.45/0.3 Vega r=^0.436,1.04,-3.48
        0.45 sfx tick
        L1"Because"-0.9/0.3 #bottlecap go=0.4,0.988,-3.54
        L1"Because"-0.9/0.3 Vega r=^0.42,1.04,-3.48
        L1"Because"-0.9 sfx tick
        L1"I don't know" Vega face=worry
        L1$+0.35/0.05 light dim=0.3
        L1$+0.45/0.05 light dim=1
        L1$+0.55/0.05 light dim=0.2
        L1$+0.35 sfx buzz
        0 cam at=0.62,1.14,-4.05 to=0.42,1.24,-3.35 f=64 focus=Vega blur=0.3` }),
  ],
  'ep2-3': [
    shot({ gap: { 1: 1.6, 2: 0.7 }, tail: 0.3, live: false },
      { set: 'road', spot: 'straight', play: `
        0 music play=none
        ${breathing(16)}
        0 @Kestrel at=0,-2.5,0 lights=0
        0 Kestrel at=-0.42,0,14 perch holdl=apple l=0.06,0.34,0.3 hold=knife r=0.02,0.36,0.3 look=0,-26 face=calm
        0~L1$ #apple k=1
        0 You at=0.85,2.0,205 look=Kestrel mood=still
        0.4 Kestrel stir
        L1"I've done eleven"/0.4 Kestrel look=You tilt
        L1"I've done eleven"+0.6 Kestrel look=30,-6
        L1"I've done eleven"+1.0/1.3 You go=0.62,0.35,180
        L1"I've done eleven"+2.3/0.5 You turn=0
        L1"I've done eleven"+2.7/0.5 You move=0.62,0.02 perch both=knee
        L1"I've done eleven"+3.0 sfx creak
        L1"That's eleven people" Kestrel look=0,-26
        L1"I go" Kestrel look=You
        L1"I bring"-0.3 Kestrel nod
        L1"I bring"-0.2 #slice at=-0.2,1.02,0.42 k=1
        L1"I bring"-0.2/0.6 #slice go=0.22,1.12,0.42
        L1"I bring"-0.2/0.6 Kestrel r=^0.1,1.1,0.38
        L1"I bring"+0.5/0.5 You r=^0.27,1.12,0.42 look=Kestrel
        L1$+0.15 You hold=slice
        L1$+0.15 #slice vis=0
        L1$+0.3/0.6 You r=near look=0,-28
        L1$+0.3/0.5 Kestrel r=0.02,0.36,0.3
        L2"Sable" Kestrel look=0,-20 face=sad
        L2"I had it"/0.5 You look=Kestrel
        0 cam at=1.65,1.85,3.5 to=0.0,1.4,0 f=34 focus=Kestrel blur=0.4
        L1"I've done eleven"+1.2~L1"I go" cam at=0.15,1.35,3.3
        L1"I've done eleven"+1.2~L1"I go" cam to=0.08,1.3,0 blur=0` }),
    shot({ gap: { 1: 3 }, tail: 2.2, live: false },
      { set: 'road', spot: 'straight', play: `
        0/3.2 light dim=0.28
        L1$+0.2/2 light dim=1.15
        0 sfx hum
        4 sfx hum
        0 @Kestrel at=0,-2.5,0 lights=0
        0 You at=0.62,0.02,0 perch hold=slice r=near l=knee look=Kestrel
        0 Kestrel at=-0.42,0,14 perch holdl=apple l=0.06,0.34,0.3 hold=knife r=0.02,0.4,0.32 look=0,-28 face=sad mood=still
        0.8/0.5 Kestrel r=0.02,0.46,0.3
        1.6/0.7 Kestrel both=side
        2.25 Kestrel drop dropl
        2.25 sfx clunk
        2.25 #apple at=-0.16,0.76,0.05
        2.25 #knife at=-0.72,0.75,0.05,90
        2.3/0.5 Kestrel both=lap
        L1-0.1 Kestrel look=6,-12
        L1$+0.6 Kestrel slowBlink
        0 cam at=0.12,1.6,1.7 to=-0.36,1.64,0 f=30 focus=Kestrel blur=0.5` }),
    shot({ gap: { 1: 0.7, 2: 0.6, 3: 0.7, 4: 0.9 }, tail: 0.5, live: false },
      { set: 'road', spot: 'straight', light: 'side', play: `
        ${breathing(12)}
        0 @Kestrel at=3.35,0,-90 lights=0
        0 #apple at=0.95,0.74,0.1
        0 #knife at=0.95,0.74,0.62
        0 Kestrel at=0.86,0.36,-90 perch both=lap look=0,-10 face=sad mood=still
        0 You at=0.88,-0.72,-90 perch hold=slice r=near l=knee look=Vega
        0 Vega at=-3.3,0.3,90 hold=gauge r=rest grip=fist face=blank look=Kestrel mood=still
        L1-0.4~L1$+0.3 Vega go=0.1,0.34
        L1 sfx steps
        L1"going to hit" Kestrel look=Vega
        L2 Kestrel nod
        L2$ You look=Kestrel
        L3 You look=Vega
        L3"funeral" Vega face=sad
        L3"You held my" Vega face=cry tremble
        L3"umbrella" Vega swallow
        L3"You held my"+0.4/0.6 Kestrel look=0,-34
        L4 Kestrel face=sad
        L4$+0.15/0.6 Kestrel lean look=Vega
        0 cam at=-0.95,1.4,3.75 to=0.25,1.36,0.2 f=33` }),
    shot({ gap: { 1: 1.0, 2: 0.4, 3: 0.9 }, tail: 1.5, live: false },
      { set: 'road', spot: 'straight', play: `
        0/2 light dim=1.1
        2/2 light dim=0.6
        4/2 light dim=1.1
        6/2 light dim=0.6
        8/2 light dim=1.1
        0 sfx hum
        4 sfx hum
        L1"they paid me"-3.6 sfx humup
        0 @Kestrel at=3.35,0,-90 lights=0
        0 #apple at=0.95,0.74,0.1
        0 #knife at=0.95,0.74,0.62
        0 #dad on=Kestrel.pocket rot=0,0,-8 scale=0.8
        0 Kestrel at=0.86,0.36,-90 perch both=lap look=Vega face=sad
        0 Vega at=-0.1,0.34,90 hold=gauge r=rest grip=fist face=tight look=Kestrel mood=still
        0 You at=0.05,-1.2,60 look=Kestrel mood=still
        0.2/0.8 Kestrel stand
        0.5 sfx creak
        L1"It's half before"-0.1/0.4 Kestrel r=0.1,0.5,0.34 grip=two
        L1"I never"/0.5 Kestrel tinyShake
        L1"three hundred" Kestrel nod
        L1"the other half"/0.3 Kestrel grip=point
        L1"the other half"+0.7/0.5 Kestrel r=rest
        L2 Vega lean
        L3"two kids"/0.5 Kestrel r=chest grip=flat look=0,-12
        L3"If I hand"/0.5 Kestrel r=rest look=Vega
        L3"in front of" You look=Kestrel
        L3"Nobody hires" Kestrel shrug
        L3"Then I've got"-0.4/0.7 Kestrel move=0.47,-0.36 turn=-153 look=You face=kind
        L3"Then I've got"+0.4/0.7 Kestrel r=^0.24,1.14,-0.8 grip=grip
        L3$/0.6 You r=^0.27,1.14,-0.76 grip=grip
        L3$+0.7/0.2 Kestrel r=^0.24,1.07,-0.8
        L3$+0.7/0.2 You r=^0.27,1.07,-0.76
        L3$+0.95/0.2 Kestrel r=^0.24,1.15,-0.8
        L3$+0.95/0.2 You r=^0.27,1.15,-0.76
        0 cam at=-1.3,1.6,-0.3 to=0.7,1.74,0.36 f=36 focus=Kestrel blur=0.4
        L1"I never"~L3"Then I've got" cam at=-0.95,1.72,-1.8
        L3$+0.1/0.7 cam at=1.1,1.32,-1.25 to=0.25,1.1,-0.78 f=30 focus=none blur=0` }),
  ],
};
