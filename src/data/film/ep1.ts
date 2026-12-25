import { BAY_CAR, CRATE, PEG, ROADSIDE, SABLE_PEG, YARD } from './common';
import { shot, type Plan } from './lang';

export const ep1: Record<string, Plan[]> = {
  'ep1-open': [
    shot({ gap: { 1: 0.8 }, tail: 0.5, live: false },
      { set: 'road', drive: 62, grade: 'last', play: `
        0 music play=drive
        0 @Sable at=1.7,7,0
        0 @Onyx at=0,0,0
        0~3 @Onyx go=-1.8,0.5
        0 #mirror at=0.98,0.86,0.75 on=@Sable
        0 cam at=-1.4,0.55,-7.2 to=0.4,0.75,6 f=44 shake=0.7
        0~L1"Sable is leading" cam at=0.35,0.75,1.6 ease=smooth
        0~L1"Sable is leading" cam to=1.5,0.7,9
        0.2 sfx taps
        1.2 sfx taps
        2.2 sfx taps` },
      { set: 'road', at: 'L1"Sable is leading"-0.2', drive: 62, grade: 'last', play: `
        0 @Sable at=1.7,7,0
        0 @Onyx at=-0.4,0.6,0
        0 @Kestrel at=2,-58,0
        0 @Prism at=-1.5,-70,0
        0 @Halo at=1,-84,0
        0 #mirror at=0.98,0.86,0.75 on=@Sable
        0 cam at=5.0,1.45,8.4 to=0.9,0.65,5.2 f=46 shake=0.6
        L1"Sable is leading"~L1"Sable is leading"+1.3 @Onyx go=-1.5,2.6
        L1"Onyx"~E @Onyx go=-0.2,0.6
        L1"leading Onyx" sfx pass
        L1"Sable is leading" sfx taps
        L1$ sfx taps
        E-0.9~E cam at=3.7,1.15,8.7 to=@Sable.door` }),
    shot({ gap: { 1: 0.9, 2: 0.6, 3: 1.2 }, tail: 0.15, live: false },
      { set: 'cabin', grade: 'last', play: `
        0 Sable at=0,0,0 drive wear=hoodDown off=coat,skirt face=grin look=-2,2 r=0.02,0.42,0.5 grip=grip mood=heavy
        0 Sable l=^0.12,1.32,0.72 gripl=flat
        0.1 Sable scrub
        1.6 Sable scrub
        L2 Sable scrub
        L2"every single" Sable face=tv
        L3-0.75/0.35 Sable l=^0.2,1.0,0.8 gripl=fist
        L3-0.35 sfx taps
        L3-0.4 Sable look=^0.2,0.95,0.85
        L3+0.1 Sable look=-4,2 face=grin
        L3$-0.1/0.3 Sable l=^0.2,1.0,0.8
        0 #label_DONT at=-0.1,1.03,0.86,-125 rot=-35,0,0
        0 cam at=-0.6,1.62,0.42 to=0.1,1.3,0.42 f=52 shake=0.45
        0 sfx crackle
        L2-0.2 sfx crackle` }),
    shot({ gap: { 1: 1.1, 2: 2.2 }, tail: 0.1, live: false },
      { set: 'road', spot: 'nine', grade: 'last', play: `
        0 Grace at=8.7,-4.6,-20 look=^2,0.8,-60 both=mouth hold=flag gripl=loose
        0 #flag rot=70,0,80
        1.4 Grace breath
        3.4 Grace wipe
        5.4 Grace breath
        0 #beams at=1.5,0.8,-118
        0~E #beams go=1.5,0.8,-72
        0 ${ROADSIDE}
        L1<+2 sfx paper
        L1$+1.9 sfx click
        0 music level=0.5` }),
    shot({ gap: { 1: 5.4, 2: 0.3 }, tail: 3, live: false },
      { set: 'road', spot: 'nine', grade: 'last', play: `
        0 Grace at=8.7,-4.6,-20 look=@Sable r=rest l=chest hold=flag
        0 #flag rot=20,0,20
        0 #beams at=1.5,0.75,-72
        0~1.05 #beams go=1.5,0.75,-48
        1.05 #beams vis=0
        0 @Sable at=1.5,-72,0
        0~1.9 @Sable go=1.3,-27
        0~2.6 @Onyx at=1.8,-90,0
        0 ${ROADSIDE}
        1.9 fx white=1
        1.94/0.12 fx white=0
        1.92 @Sable boom
        1.92 fx at=1.2,1,-29 size=1.3 boom
        1.92 music play=none
        1.92/0.12 cam shake=2.4 roll=5
        2.1/1.2 cam shake=0.2
        1.92 fx speed=0.32
        3.4 fx speed=1
        1.95/0.2 Grace recoil
        2.05 Grace both=face crouch
        1.95 #wheel at=1.6,0.5,-27
        1.95/0.85 #wheel arc=2.4 go=3.6,0.35,-11
        2.8/0.55 #wheel arc=1 go=4.3,0.35,-2.5
        3.35/0.35 #wheel go=4.7,0.5,4
        2~3.6 #wheel rot=1500,0,0
        2.3 fx at=7.2,0.6,-8 size=5 smoke
        2.8 fx at=7.6,0.8,-6 size=6 smoke
        3.3 fx at=7.2,1,-5 size=6 smoke
        2.1~4.2 @Onyx go=1.0,-9
        3.7 fx at=0.9,0.2,-13 size=0.5 boom
        2.1 sfx fire
        4.25 fx freeze=1
        4.35/0.4 fx tear=1
        4.35 sfx static` },
      { set: 'road', at: '4.85', spot: 'nine', play: `
        0 cam at=0,30,0 to=0,60,-1
        0 fx black=1
        0 music play=none
        4.85 text big=1
        4.9 sfx static
        L1$+0.2 sfx static
        L2$+0.4 sfx static
        L2$+1.8 sfx static` }),
    shot({ gap: { 1: 0.45 }, tail: 0.9, live: true },
      { set: 'studio', play: `
        0 music play=studio
        0 sfx applause
        0 Juno at=0,-0.75,0 tall face=tv look=cam both=up grip=spread holdl=card
        0 #cards at=0.62,1.02,0.05
        L1"Good evening" Juno r=out l=out
        L1"Sit down"/0.3 Juno r=0.34,0.42,0.42 l=0.3,0.42,0.42 grip=flat
        L1"Sit down"+0.3 Juno pat
        L1"sit down everybody sit" Juno pat
        L1"sit down everybody sit"+0.9 Juno pat
        L1"I'm Juno"-0.15/0.3 Juno r=chest l=near face=grin
        L1"and this is"/0.4 Juno r=^2.4,2.6,-1 l=chest face=tv grip=flat turn=28
        L1"Overdrive Live" Juno look=30,-18
        L1"Overdrive Live"+0.7 Juno look=cam
        L1$ sfx cheer
        0 cam at=0.5,1.75,6.2 to=0.45,1.75,-2 f=42
        0~L1"I'm Juno" cam at=0.05,1.72,1.85 to=0.25,1.72,-0.75 f=40
        E-0.05 music play=none` }),
    shot({ gap: { 1: 1.6, 2: 0.3 }, tail: 0.1, live: false },
      { set: 'road', spot: 'nine', play: `
        0 music play=none
        0 sfx wind
        3 sfx wind
        6.2 sfx wind
        9.4 sfx wind
        0 #patch at=1,0,-3
        0 #barrier at=6.9,0,-4.4,90
        0 #post at=5.2,0,0.2 scale=0.8
        0 #strip at=5.2,0.95,0.2
        0 text title=0
        L1"The inquiry"-0.1 text title=1
        L2-0.5 text title=0
        0 cam at=1,1,15 to=1,0.35,-5 f=48
        0~L1"We miss" cam at=1,1,2.6
        L1"We miss"~L1$ cam to=1,0,-0.6
        L2/0.25 cam to=1,1.15,-14
        L2$-0.8 sfx rumble` }),
    shot({ gap: { 1: 2.4 }, tail: 0.6 },
      { set: 'garage', play: `
        ${BAY_CAR}
        0 Vega at=-1.72,0.15,-90 lie
        0 You at=-1.0,5.9,180 look=0
        0 Vega tap
        0.9~2.1 You go=-1.0,4.5,180
        1.5 sfx step
        0.3 sfx wrench
        1.9 sfx step
        2 Vega mood=still
        0 cam at=-2.35,0.2,-1.75 to=-1.25,0.72,3.4 f=42 hand=0
        0 #daylight at=0,0,8.6,180
        E-0.25 sfx squeak` }),
    shot({ gap: { 1: 0.7, 2: 0.5 }, tail: 1.9 },
      { set: 'garage', play: `
        ${BAY_CAR}
        ${CRATE}
        0 Vega at=-1.75,0.0,-72 lie face=calm
        0.1/0.6 Vega floor move=-1.5,0.0 face=shock look=You
        0.6 sfx squeak
        0 You at=-1.95,1.42,186 look=Vega
        0 music play=bay
        L1"You're not noodles"/0.8 Vega stand move=-1.95,0.05,8 turn=8 face=worry
        L1"Hi" Vega face=smile l=rest
        L1"Vega"-0.1/0.4 Vega r=offer grip=flat
        L1"They said four"-0.55 Vega look=Vega.r face=worry
        L1"They said four"-0.2/0.3 Vega r=belly
        L1"They said four" Vega wipe look=You
        L1"and then they said"/0.4 Vega l=back
        L1"and then this"-0.35 Vega holdl=form
        L1"and then this"-0.3/0.5 Vega l=0.02,0.5,0.34 r=-0.02,0.42,0.32 grip=flat face=squint look=#form
        L1"and then this" sfx paper
        L1"and where it says"/0.35 Vega r=0.02,0.52,0.4 grip=point
        L1"T.B.C." Vega face=worry look=You shrug
        L2 Vega face=smile r=near grip=loose
        L2"In my head"/0.4 Vega look=20,18
        L2"We can fix" Vega look=You nod
        L2$+0.4/0.5 Vega l=back r=rest
        L2$+0.9 Vega dropl
        L2$+0.4 sfx paper
        0 cam at=-5.4,1.42,0.75 to=-1.6,1.24,0.74 f=33
        0~E cam at=-5.2,1.44,0.72
        0 #form rot=0,48,0` }),
    shot({ gap: { 1: 1.6, 2: 0.9 }, tail: 1 },
      { set: 'garage', play: `
        ${BAY_CAR}
        ${SABLE_PEG}
        0 You at=2.72,-1.62,78 look=#label_SABLE hold=gloves r=near l=rest
        0 Vega at=3.0,-0.12,-160 look=You face=calm both=belly hold=rag
        0.3/0.7 You r=^3.22,1.5,-0.95 look=^3.35,1.45,-0.8
        1.2 sfx clunk
        1.25/0.5 You r=^3.08,1.52,-1.2 look=^3.35,1.5,-1.3
        1 Vega face=shock
        L1/0.3 Vega face=worry l=open
        L1"Please" Vega face=smile l=belly
        L1"it's been empty"/0.7 You r=^${PEG.sable}
        L1$-0.4 #gloves go=3.3,1.36,-1.35,-90
        L1$-0.3 You grip=loose
        L1$/0.6 You r=rest
        L1$ sfx swish
        L1$-0.2 Vega look=#gloves face=sad
        L2-0.2 You look=Vega
        L2"I did"-0.3 Vega look=0,28 face=tight
        L2"I'd sign it off" Vega look=You
        L2"It was a good" Vega look=20,24 face=sad
        0 cam at=1.15,1.9,-0.2 to=3.3,1.56,-1.22 f=31 blur=0.75 focus=#label_SABLE
        L2"People"~L2"I did" cam to=3.15,1.6,-0.85
        L2"People"-0.1 cam focus=Vega` }),
    shot({ gap: { 1: 2.6 }, tail: 1.9 },
      { set: 'garage', play: `
        ${BAY_CAR}
        0 #cardoor at=-0.78,0,1.05 on=@You
        0 Vega at=-1.75,0.75,-42 look=cam face=calm both=belly
        0.7 Vega eyes=0.4,0.3
        1.3 Vega eyes=0,0 blink
        1.9 Vega nod face=kind
        L1 Vega face=smile
        L1"Do you want"/0.5 Vega r=^-0.95,0.95,0.35 look=^-0.9,1.45,0.3
        L1"Do you want"+0.3/0.7 #cardoor k=1
        L1"Do you want"+0.35/0.5 light is=door
        L1"Do you want"+0.3 sfx door
        L1"sit in it" Vega look=cam
        0 cam at=-2.6,1.8,1.62 to=-1.64,1.74,0.72 f=25 hand=0
        E-1~E fx black=1
        E-0.7/0.6 music level=0` }),
  ],
  'ep1-1': [
    shot({ gap: { 1: 0.7, 2: 0.7 }, tail: 1.1 },
      { set: 'road', spot: 'grid', play: `
        0 music play=drums
        0 music level=0.6
        0 sfx murmur
        3 sfx murmur
        0 @Onyx at=0.2,-0.4,0 rev=0.2
        0 Onyx at=0,2.6,0 both=fold face=blank look=24,6 mood=still
        0 cam at=-0.55,0.45,5.6 to=0,1.24,2.6 f=36 blur=0.7 focus=Onyx
        0~L1"Kestrel" cam at=-0.45,0.47,5.1` },
      { set: 'road', at: 'L1"Kestrel"', spot: 'grid', play: `
        0 @Kestrel at=0.1,-0.3,0 rev=0.15
        0 Kestrel at=0.1,2.2,6 perch both=fold face=smile look=cam
        L1"Kestrel"+1.4 Kestrel wink face=kind
        L1"Kestrel"+2.3 Kestrel face=smile
        L1"deliberate"-0.3 Kestrel nod
        0 cam at=0.75,0.45,5.0 to=0.05,1.22,2.2 f=36 blur=0.7 focus=Kestrel
        L1"Kestrel"~L1"Vega's back" cam at=0.6,0.47,4.5` },
      { set: 'cabin', at: 'L1"Vega\'s back"', drive: 0, play: `
        0 Vega at=0,0,0 drive both=wheel grip=grip gripl=grip face=tight look=0,0 eyes=0,0 mood=still
        0 sfx murmur
        L1"very brave"-0.5 Vega swallow
        0 cam at=-0.62,1.12,1.35 to=0.02,1.22,0.1 f=36 blur=0.8 focus=Vega
        L1"Vega's back"~L2-0.05 cam at=-0.55,1.13,1.2` },
      { set: 'road', at: 'L2-0.05', spot: 'grid', play: `
        0 @Prism at=0.1,-0.4,0 rev=0.2
        0 Prism at=0,2.6,0 r=0.0,0.66,0.34 l=rest hold=camera grip=grip face=blank look=cam mood=still
        0 cam at=0.5,0.45,5.2 to=0,1.14,2.6 f=36 blur=0.7 focus=Prism
        L2~L2"And Halo" cam at=0.4,0.47,4.7` },
      { set: 'road', at: 'L2"And Halo"-0.05', spot: 'grid', play: `
        0 @Halo at=0.1,-0.4,0 rev=0.1
        0 Halo at=0,2.6,0 both=rest look=0,0 mood=still
        0 #moth at=0.6,2.3,3.1,20 k=1 scale=2
        L2"We did"-0.6/0.7 #moth go=0.04,1.75,2.83,0
        L2"We did"+0.1/0.2 #moth k=0
        0 cam at=-0.45,0.5,4.6 to=0,1.46,2.6 f=30 blur=0.7 focus=Halo
        L2"And Halo"~E cam at=-0.3,0.8,3.75 to=0.02,1.62,2.6` }),
    shot({ gap: { 1: 1.6, 2: 0.25, 3: 0.45 }, tail: 0.5 },
      { set: 'road', spot: 'grid', play: `
        0 @Onyx at=-2.6,-13,0 rev=0.1
        0 @Kestrel at=2.6,-10.5,0
        0 @Prism at=-2.6,-8,0
        0 @You at=2.6,-3.2,0 lights=1
        0 @Halo at=-2.6,-3.5,0
        0 #nameboard_ONYX at=-0.95,0,-11.6,12
        0 #nameboard_KESTREL at=0.95,0,-9.2,-12
        0 #nameboard_PRISM at=-1.0,0,-6.6,12
        0 #nameboard_HALO at=-1.35,0,-2.2,16
        0 #nameboard_YOU_tbc at=1.0,0,-2.1,-10 k=0
        0 You at=0.05,-6.0,0 look=0,4
        0~L1"it's"-0.9 You go=0.1,-0.1
        L1"it's"-1.5/1.2 #nameboard_YOU_tbc k=0.44
        L1"it's" #nameboard_YOU_tbc k=1
        L1"it's" sfx power
        L1"it's"-0.8/0.9 You turn=158 look=#nameboard_YOU_tbc
        0 cam at=-0.1,1.3,-2.9 to=0.1,1.3,-6 f=40 ease=none
        0~L1"it's"-0.9 cam at=-0.35,1.35,2.9
        0~L1"it's"-0.9 cam to=0.25,1.3,-0.2
        L1"it's"-0.9 cam ease=smooth
        L1"it's"-0.7/1.6 cam at=0.72,1.74,1.75
        L1"it's"-0.7/1.4 cam to=0.7,1.4,-2.1
        L1"it's"-0.3 cam focus=#nameboard_YOU_tbc blur=0.4
        0 sfx murmur
        5 sfx murmur
        L2"Is that how" You look=cam
        L3 You look=#nameboard_YOU_tbc
        L3$-0.35 sfx cheer` }),
    shot({ gap: { 1: 1.3, 2: 0.5, 3: 0.4 }, tail: 1.8, live: false },
      { set: 'control', play: `
        0 music level=0.25
        0 #screens say=mixed,vega k=0
        0 Vane at=0.42,-1.12,8 perch off=coat,skirt holdl=sandwich l=knee r=desk face=chew look=-14,-4
        0 #chair at=1.75,0,-0.15,150
        0 #coat at=1.72,1.0,0.12,150
        0 #chair_b at=-1.55,0,-0.55,180
        0 Pell at=-1.55,-0.6,180 sit both=desk look=0,-6
        0.1/1 Vane chew
        L1-0.6 Vane face=calm look=#screens
        L1-0.7 Vane look=^-1.2,1.7,-2.8
        L1$ Vane look=Pell
        L2"proper stamp" Pell look=Vane
        L2$ Pell look=0,-6
        L3 Vane face=smile
        L3"it's a nice car"-0.2 Vane look=^-0.3,1.6,-2.8
        L3"no sense" Vane r=0.0,0.36,0.2 look=0,30
        L3"no sense"+0.7 Vane r=desk look=Pell
        L3"What's Longshot" sfx tap
        L4"hundred" Pell look=Vane
        L4$ Pell look=0,-8
        L5"Put that" Vane nod
        L5"People love" Vane l=eat face=chew
        L5"And keep" Vane l=^1.15,1.62,-1.75 look=^1.29,1.82,-2.86 face=calm
        L5"All night" Vane l=knee look=Pell face=smile
        L5"Thanks" Vane look=cam
        L5$ Vane look=^1.29,1.82,-2.86
        L5$+0.2~E #screens k=1
        0 cam at=-0.7,1.72,2.35 to=-2.4,1.75,-2.8 f=38 blur=0.25
        0.3~L1 cam to=-0.35,1.35,-1.2
        0.5~L5"And keep" cam at=-0.2,1.55,1.1
        L5"And keep"-0.4/1.6 cam to=0.92,1.62,-1.6 at=0.3,1.6,0.75
        L5$~E cam to=1.25,1.78,-2.86 f=16
        L5$ cam focus=^1.29,1.82,-2.86` }),
  ],
  'ep1-2': [
    shot({ gap: { 1: 1 }, tail: 1.1, live: true },
      { set: 'studio', play: `
        0 music play=studio
        0 music level=0.35
        0 Juno at=0,0.9,0,0.5 sit face=tv look=cam r=out l=lap
        0 Juno kick
        0.8 Juno kick
        1.6 Juno kick
        2.4 Juno kick
        L1-0.9 Juno holdl=card
        0 #cards at=0.7,1.02,0.1
        L1/0.4 Juno r=open
        0 Runner at=2.1,0.95,-90 l=rest hold=card_new r=near look=Juno
        L1"does two laps"/0.6 Runner move=1.46,0.95 r=^0.72,1.36,1.02
        L1"all alone"/0.4 Juno l=^0.62,1.34,1.05
        L1"all alone"+0.45 Juno dropl
        L1"all alone"+0.45 Runner drop
        L1"all alone"+0.45 Juno holdl=card_two
        L1"all alone"+0.45 sfx paper
        L1"all alone"+0.5/0.6 Runner move=2.6,0.95 r=rest
        L1"all alone"+0.6/0.4 Juno l=read look=#card_two
        L1"so that the" Juno face=tv r=open
        L1"so that the"$+0.1 Juno face=squint r=rest
        L1"so that the insurance" Juno face=blank look=#card_two
        L1"That can't"-0.2 Juno look=cam face=worry
        L1"Is there" Juno look=-52,4 r=open
        L1$+0.2 Juno face=tight
        L1$+0.35 Juno look=-52,4 blink
        0 cam at=-0.1,1.55,4.15 to=-0.28,1.58,0.7 f=26
        0~L1"so that the"$ cam at=-0.12,1.55,3.25
        E-0.55 text logo=1
        E-0.55 sfx whoosh
        E-0.4 music play=none` }),
    shot({ gap: { 1: 0.9, 2: 0.7 }, tail: 0.5, live: false },
      { set: 'road', spot: 'infield', light: 'day', play: `
        0 music play=none
        0 #records at=-7.4,-0.5,-1.6,90
        0 You at=0,-0.95,-90 look=^-7.4,4.6,-1.6 wear=loose
        0 Vega at=0.05,0.55,-90 look=^-7.4,4.6,-1.6 r=hip l=belly holdl=rag
        0 Sable at=-51.4,24,75,9.85 wear=hood both=near hold=hose
        0 #hose k=1
        0 sfx hose
        0.4 sfx bird
        1.6 sfx hose
        3.6 sfx bird
        L1"See the gap"/0.4 Vega r=^-1.2,2.3,-0.1 grip=point
        L1"That was Sable"/0.7 Vega r=rest grip=loose
        L1"That was Sable"+0.45 #hose k=0
        L1"Thirty"+0.7 #hose k=1
        L1"Thirty"+0.7 sfx hose
        L1"Thirty"+2.3 sfx hose
        L2 sfx hose
        L2+1.8 sfx hose
        L2+3.6 sfx hose
        L2+2.6 sfx bird
        L2"next morning." Vega look=0,-16
        L2"I was still"/0.5 Vega l=chest
        0 cam at=6.4,0.8,0.1 to=-7,3.95,1.1 f=40 hand=0 blur=0.35 focus=#records` }),
    shot({ gap: { 1: 0.8 }, tail: 1.3, live: false },
      { set: 'road', spot: 'infield', light: 'day', play: `
        0 #records at=-7.4,-0.5,-1.6,90
        0 You at=0,0,90 look=0 wear=loose
        0 Vega at=0.66,0.06,-90 look=^-7.4,5.2,-1.6 face=calm both=rest
        0 sfx hose
        L1-0.35 Vega look=You eyes=0,-0.5
        L1/0.6 Vega r=^0.16,1.46,-0.03 l=^0.16,1.46,0.09
        L1"out of respect"+0.1 Vega face=tight
        L1"out of respect"$-0.1 You off=loose wear=strap
        L1"out of respect"$+0.35 Vega pull
        L1"out of respect"$+0.4 sfx zip
        L1"out of respect"$+0.45 You nod
        L1"Go on"-0.45/0.35 Vega r=^0.02,2.0,0.0 grip=flat l=rest
        L1"Go on"/0.13 Vega r=^0.02,1.87,0.0
        L1"Go on"+0.12 You nod
        L1"Go on"+0.12 sfx tap
        L1"Go on"+0.45/0.4 Vega r=rest look=You face=kind
        L1$+0.1/0.7 You turn=0
        L1$+0.75/1.2 You go=-0.5,1.6
        L1$+0.35 Vega look=^-7.4,4.8,-1.6 face=sad
        L1$+0.9 music play=bay
        0 cam at=-0.42,1.72,-1.0 to=0.42,1.6,0.05 f=34 hand=0 focus=Vega blur=0.7` }),
  ],
  'ep1-3': [
    shot({ gap: { 1: 0.8, 2: 0.7 }, tail: 1.8, live: false },
      { set: 'road', spot: 'quay', play: `
        0 music play=none
        0 sfx murmur
        0 #walkway at=7.6,4.6,24,180
        0 #mortars at=-5.6,0,20
        0 CrewA at=7.6,24.2,200,4.6 r=^7.7,5.72,23.5 l=^7.4,5.72,23.5 look=^7.5,5.7,23.5 wear=hood
        0 cam at=0.4,1.5,-6 to=2.6,3.2,26 f=50 ease=none
        0~L1"give it back" cam at=0.4,1.5,4
        L1"give it back"-0.15 sfx boom
        L1"give it back"-0.15 fx at=-11,6,34 size=2.8 firework
        L1"give it back" fx sparks
        L1"give it back"+0.3 fx at=-9,10,36 size=1.8 firework
        L1"give it back"-0.12 fx white=0.7
        L1"give it back"-0.1/0.5 fx white=0
        L1"give it back"-0.15 cam shake=2
        L1"give it back"/1.2 cam shake=0
        L1"give it back"/0.2 CrewA prone both=head look=0,-20
        L1"give it back"+0.9 fx at=-7.5,0.2,16 steam
        L1"give it back"+1.2 sfx crackle
        L2~L2$ cam to=7.6,5.5,24 f=11 ease=smooth
        L2$-1.0/0.5 CrewA stand r=^7.2,6.7,23.6 look=cam
        L2$-0.9 CrewA grip=fist
        L2$+0.4 sfx dog
        L2$+1.1 sfx dog
        E-0.3 sfx dog` }),
    shot({ gap: { 1: 0.9, 2: 0.7 }, tail: 0.05, live: false },
      { set: 'road', spot: 'quay', play: `
        0 sfx wind
        5 sfx wind
        10 sfx wind
        0 @You at=-2.0,-2.3,-38 lights=1
        0 #six at=0.99,0.62,0.0,90 on=@You
        0 You at=0.16,1.0,184 look=Onyx
        0 Onyx at=0.12,-0.95,8 look=#six both=behind face=blank mood=still
        L1"I did not"-0.2 Onyx tinyShake
        L1"I did not" text plate=0
        L2-0.5/0.8 Onyx look=0,-8
        L2"There was no time"/0.8 Onyx both=fold
        L2"I drove"-0.3 Onyx look=30,-14
        0 cam at=-0.42,1.74,1.95 to=0.0,1.36,-0.95 f=36 focus=Onyx blur=0.6 hand=0.3
        0~E cam at=-0.4,1.73,1.8` }),
    shot({ gap: { 1: 0.6, 2: 0.8 }, tail: 2.4, live: false },
      { set: 'road', spot: 'quay', light: 'side', play: `
        0 Onyx at=0.12,-0.95,8 r=0.17,0.46,0.3 grip=fist l=rest look=30,-14 face=blank mood=still
        L1-0.1/0.8 Onyx look=cam
        L1"It weighed"/1.6 Onyx grip=flat
        L1"It weighed"+0.6 Onyx eyes=-0.3,-0.6
        L1$-0.2 Onyx eyes=0,0 blink
        L2-0.4/0.6 Onyx r=rest grip=loose
        L2$+0.3/2.2 Onyx go=-2.6,-1.8
        L2$+0.4 sfx steps
        5 sfx wind
        0 cam at=0.3,1.72,0.42 to=0.12,1.67,-0.95 f=30 focus=Onyx blur=0.5` }),
    shot({ gap: { 1: 1.1, 2: 0.6 }, tail: 0.5, live: false },
      { set: 'road', spot: 'quay', play: `
        0 music play=bay
        0 You at=0.8,0,-90 look=^0,1.5,-14
        0 Onyx at=0,-6,180
        0~E Onyx go=0.1,-17
        0 Vega at=-3,0.35,90 hold=gauge holdl=rag r=0.05,0.36,0.32 l=-0.02,0.4,0.36 look=^0,1.5,-14 face=worry
        0~L1+0.6 Vega go=-0.8,0,90
        0.6 Vega wipe
        2.6 Vega wipe
        L1"Did they say" Vega look=You
        L2"Because" Vega look=^0,1.5,-14 face=tired
        L2"I've said hello" Vega look=You face=worry
        L2"about sixty times"-0.2/0.4 Vega r=0.3,0.86,0.3 look=^0,1.5,-14 face=smile
        L2"about sixty times"+0.2 Vega wave
        0 cam at=0.02,1.5,3.1 to=0,1.42,-1 f=33` }),
  ],
  'ep1-end': [
    shot({ gap: { 1: 1, 2: 1.9 }, tail: 1.2, live: true },
      { set: 'stage', play: `
        0 music play=drive
        0 sfx cheer
        0 sfx applause
        2.2 sfx murmur
        0 #bedsheet at=2.75,1.35,-4.7,-14
        0 CrewB at=3.95,-4.95,-10 r=^3.85,1.9,-4.75 l=rest face=grin look=You
        0 CrewC at=1.4,-5.0,8 l=^1.62,1.95,-4.7 r=rest face=grin look=You
        0 You at=0.72,-3.95,-14,0.6 look=^0.5,0.5,-2.6 r=rest l=rest
        0 Juno at=-0.12,-3.3,38,0.4 hold=mic r=mouth l=out face=tv look=cam
        L1"And how" Juno look=You l=open
        L1"do you feel"-0.1/0.5 Juno r=^0.42,2.08,-3.62 face=smile
        L1"do you feel"+0.2/0.7 You look=^0.4,2.1,-3.5
        L1"feel"+0.6/0.8 You bow
        L1$+0.9/0.8 You stand
        L1"feel"+0.6 sfx murmur
        L1$+0.4 Juno face=worry
        L1$+1.2 Juno face=smile bigNod
        L2-0.15/0.4 Juno r=mouth turn=10 look=cam face=tv
        L2 Juno l=up
        L2 sfx cheer
        L2"Goodnight" Juno l=wheel
        L2"Goodnight"/0.3 Juno l=high
        L2+0.5 You look=0,-20
        0 cam at=0.55,1.95,0.6 to=0.7,1.75,-3.8 f=40
        0~L1"feel"+0.8 cam at=0.3,2.1,-2.45
        0~L1"feel"+0.8 cam to=0.46,2.08,-3.75 f=34
        L2-0.05/0.45 cam at=0.5,1.95,0.2
        L2-0.05/0.45 cam to=0.5,1.75,-3.8 f=40
        E-0.02 music play=none` }),
    shot({ gap: { 1: 4.2, 2: 0.5 }, tail: 0.5 },
      { set: 'garage', outside: true, play: `
        0 music play=none
        ${BAY_CAR}
        ${CRATE}
        0 #label_SABLE at=3.41,1.66,-1.35,-90
        0 #handset at=3.2,1.95,-1.75,-60 k=0
        0 #gloves at=3.3,1.36,-1.35,-90
        0 #rain at=-1,0,8.4 k=0
        2 #rain k=1
        0 light second=2.9,2.1,-1.6
        0 light dim=1
        0 You at=2.85,0.75,-60 slump both=knee look=^1.9,0.4,2.2 hold=napkin
        0 Vega at=1.55,1.95,30 floor holdl=noodles hold=chopsticks l=0.08,0.36,0.3 r=0.05,0.42,0.34 face=chew look=^2.4,0.6,3.2
        0.2 Vega chew
        1.7 Vega chew
        1.6/0.6 You r=^2.2,0.72,1.45
        1.9/0.5 Vega r=^2.12,0.72,1.55
        2.45 You drop
        2.5/0.5 You r=knee
        2.55/0.6 Vega r=mouth
        3.2/0.6 Vega r=0.05,0.42,0.34
        0 sfx drip
        1.1 sfx drip
        2.2 sfx drip
        L1-0.9 #handset k=1
        L1-0.9 sfx static
        L1-0.4/0.2 Vega look=#handset face=calm
        L1-0.2 You look=#handset
        L1"Ours is" Vega r=^2.2,1.05,0.7
        L1"That's..." Vega face=shock r=near
        L2$-0.3/1 Vega stand
        L2$-0.2 sfx static
        ${YARD}` }),
    shot({ gap: { 1: 0.8, 2: 1.7 }, tail: 2.4 },
      { set: 'garage', play: `
        ${BAY_CAR}
        0 music play=none
        0 #handset at=3.26,1.95,-1.62,196 k=1
        0 Vega at=1.9,1.5,150 holdl=noodles hold=chopsticks l=0.08,0.38,0.3 r=0.08,0.6,0.3 face=shock look=#handset
        0 #chopsticks k=0
        0.2~1.6 Vega go=2.55,0.55,168
        0 sfx static
        1.6 sfx crackle
        L1"Somebody's" sfx crackle
        L1"Say no" sfx crackle
        L2-0.3 sfx crackle
        L2"weather"+0.1/0.7 #chopsticks k=1
        L2$-0.1/1.2 Vega face=fear
        L2$+0.35 #handset k=0
        L2$+0.35 sfx click
        L2$+0.4/0.5 light dim=0.35
        L2$+0.5 sfx hum
        L1$ text big=0
        0 cam at=2.86,2.08,-2.24 to=3.17,2.09,-1.62 f=27 blur=0.9 focus=#handset
        0~L1$ cam at=2.88,2.08,-2.16
        L1$+0.2/0.9 cam focus=Vega to=2.66,1.62,0.55
        L1$+0.2/1.4 cam f=20` }),
    shot({ gap: { 1: 3.4, 2: 1.3 }, tail: 2.1 },
      { set: 'garage', play: `
        ${BAY_CAR}
        ${SABLE_PEG}
        0 #gloves at=3.3,1.36,-1.35,-90
        0 #handset at=3.24,1.95,-2.2,-90 k=0
        0 You at=2.62,-0.85,202 look=Vega
        0 Vega at=1.75,-2.92,176 both=near holdl=noodles look=^1.6,1,-3.6
        0 #drawer at=1.1,0.74,-3.47
        0.1/0.8 Vega l=^1.62,1.07,-3.42 r=^1.78,1.04,-3.42
        0.85 #noodles at=1.7,1.0,-3.5
        0.9 sfx tap
        1.0/0.25 Vega r=^1.8,1.03,-3.48
        1.0/0.25 #noodles at=1.7,1.0,-3.5,20
        1.25/0.2 #noodles go=1.7,1.0,-3.5,0
        1.5/0.7 Vega go=2.55,-2.5,110 r=^3.2,2.0,-2.2 look=#handset
        2.3 Vega hold=handset
        2.35 sfx clunk
        2.4/0.8 Vega go=1.3,-2.88,180 r=0.06,0.38,0.34 look=#handset
        3.1/0.4 Vega l=0.02,0.4,0.36
        L1"the news"+0.1 Vega pull
        L1"the news"+0.3 sfx click
        L1"the news"+0.2 Vega holdl=battery
        L1"How's the weather"/0.5 #drawer k=1
        L1"How's the weather" sfx creak
        L1"They played it"-0.3/0.5 Vega l=^1.05,0.85,-3.2 look=^1.05,0.8,-3.2
        L1"They played it"+0.3 Vega dropl
        L1"They played it"+0.35 sfx clunk
        L1"They played it"+0.7/0.5 Vega r=^1.5,1.04,-3.5
        L1"Anybody" #handset at=1.62,0.96,-3.55,150
        L1"Anybody"/0.6 Vega r=^1.15,0.8,-3.06 l=^0.95,0.8,-3.06
        L1$+0.1/0.45 #drawer k=0
        L1$+0.1/0.45 Vega r=^1.2,0.76,-3.4 grip=flat
        L1$+0.5 sfx clunk
        L1$+0.6 Vega l=rest look=0,-24
        L2 Vega sigh
        L2$-0.3 Vega tremble
        0 cam at=2.35,1.76,0.4 to=1.5,1.24,-2.95 f=31 blur=0.35 focus=Vega.back hand=0
        E-0.03 fx black=1` }),
    shot({ gap: { 1: 3 }, tail: 1.7 },
      { set: 'truck', play: `
        0 sfx hum
        0.5 sfx drip
        0 Kestrel at=0,0,0 drive look=^0.2,0.95,1 hold=cash holdl=envelope r=0.02,0.32,0.5 l=0.06,0.28,0.44 face=calm
        0 #dad at=0.02,1.76,0.46,0 rot=18,0,-4 scale=1.15
        0 #wetglass at=0,1.45,1.55
        0.4 Kestrel count
        1.4 Kestrel count
        1.2 sfx paper
        2.2 sfx paper
        L1-0.5/0.4 Kestrel r=^-0.34,1.02,0.95
        L1-0.05 Kestrel drop
        L1 #cash_b at=-0.34,0.96,0.96
        L1"Half when" Kestrel r=^0.36,1.03,0.94 grip=point look=^0.36,0.95,1
        L1"Half when"+0.4 sfx tap
        L1"it's done" sfx tap
        L1$+0.3/0.5 Kestrel r=^-0.34,1.0,0.95 look=^-0.6,0.8,0.9 grip=grip
        L1$+0.8 #cash_b vis=0
        L1$+0.8/0.4 Kestrel r=^-0.6,0.85,0.95
        E-0.15 sfx click
        1 text big=0
        E-1.2 text big=1
        0 cam at=-0.35,1.7,3.1 to=0.03,1.74,0.42 f=12 blur=0.8 focus=#dad
        1.2~2.8 cam to=0.02,1.38,0.3 at=-0.25,1.5,3.2 f=24
        1.4 cam focus=Kestrel
        E-0.03 fx black=1` }),
  ],
};
