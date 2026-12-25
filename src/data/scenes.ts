import type { CarId } from './cars';
import voiceLines from './voiceLines.json';
import { DRIVER_CARS, EPISODES, STORY_EVENTS, type Line } from './story';

/**
 * The story. A year ago Sable was about to win the final when the car exploded on live television.
 * Vane, the producer, did it: Sable meant to use the champion's sixty uncut seconds to say that the show is fixed.
 * You take the empty seat, find out why it was empty, turn the other drivers one at a time, and win those sixty seconds.
 */

/** Where a shot happens. Everything but the road is a set built away from the track. */
export type Place = 'road' | 'studio' | 'garage' | 'control' | 'stage';
/**
 * How a shot is filmed. The first person or car named is the star.
 * Cars. place: gliding over an empty road. grid: along a parked line-up. orbit: round a parked car.
 * face: two parked cars. front, side, chase: moving with the cars. pass: from the roadside.
 * People. talk: close. low: heroic, from the knee. two: a pair side on. over: past the second person's shoulder.
 * walk: coming toward the camera. crew: everybody in a row. desk: the host at work, or anybody standing at the front of a set.
 */
export type CarCam = 'place' | 'grid' | 'orbit' | 'face' | 'front' | 'side' | 'chase' | 'pass';
export type PeopleCam = 'talk' | 'low' | 'two' | 'over' | 'walk' | 'crew' | 'desk';
export type Cam = CarCam | PeopleCam;
export const PEOPLE_CAMS: readonly Cam[] = ['talk', 'low', 'two', 'over', 'walk', 'crew', 'desk'];
export interface View { cam: Cam; at: Place; cars: string[]; people: string[] }
export interface Shot extends View {
  /** Nobody speaks if left out. */
  line?: Line;
  /** Shows who the star is. */
  intro?: boolean;
  /** Words slammed across the picture. */
  big?: string;
  /** Shows the episode's title. */
  title?: boolean;
  /** Something explodes: the star's car, or the roadside if nobody is in shot. */
  boom?: boolean;
  /** More angles, cut to at even intervals while the line is spoken. */
  cuts?: View[];
}
export interface Scene { id: string; title?: { over: string; name: string }; shots: Shot[] }

/** Everyone who appears. Colours match their cars. */
export const CAST: Record<string, { role: string; body: string; visor: string }> = {
  You: { role: 'The late entry', body: '#cfccdf', visor: '#19f0f0' },
  Juno: { role: 'Host of Overdrive Live', body: '#c8102e', visor: '#ffffff' },
  Vega: { role: 'Your teammate', body: '#2c2838', visor: '#59ff3c' },
  Onyx: { role: 'Champion, four years running', body: '#5a1fd0', visor: '#f000f0' },
  Kestrel: { role: 'Leaves dents', body: '#b01030', visor: '#ffb43c' },
  Prism: { role: 'Records everything', body: '#0d6e8c', visor: '#19f0f0' },
  Halo: { role: 'Few words', body: '#d07a12', visor: '#f000f0' },
  Sable: { role: 'Had your seat', body: '#8b879c', visor: '#ffffff' },
  Vane: { role: 'The producer. Runs the show', body: '#15131c', visor: '#c8102e' },
  Unknown: { role: 'Signal not recognised', body: '#15131c', visor: '#8b879c' },
};
export const sceneCar = (name: string, player: CarId): CarId => (name === 'You' ? player : DRIVER_CARS[name] ?? 'zenra');

const list = (names: string) => (names ? names.split(' ') : []);
const view = (cam: Cam, who: string, at: Place = 'road', cars = ''): View =>
  PEOPLE_CAMS.includes(cam) ? { cam, at, people: list(who), cars: list(cars) } : { cam, at, people: [], cars: list(who) };
type Extra = Partial<Pick<Shot, 'intro' | 'big' | 'title' | 'boom' | 'cuts'>>;
/** A spoken shot. */
const say = (v: View, who: string, says: string, extra: Extra = {}): Shot => ({ ...v, line: [who, says], ...extra });
/** A silent one. */
const show = (v: View, extra: Extra): Shot => ({ ...v, ...extra });
const DRIVERS = 'You Vega Onyx Kestrel Prism Halo';

/** Played on entering each episode for the first time, whichever event comes first. */
const OPENINGS: Shot[][] = [
  [
    say(view('chase', 'Sable Onyx'), 'Juno', 'Last lap of the final, and Sable leads the champion by half a second!', { big: 'Last season', cuts: [view('side', 'Sable Onyx'), view('front', 'Sable Onyx')] }),
    say(view('front', 'Sable Onyx'), 'Juno', 'Four years nobody could do this. Sable is going to win it!', { cuts: [view('pass', 'Sable')] }),
    show(view('pass', 'Sable'), { boom: true, big: 'Signal lost' }),
    say(view('desk', 'Juno', 'studio'), 'Juno', 'Good evening. I\'m Juno, I\'m your host, and one year later, this is Overdrive Live!', { intro: true, big: 'One year later' }),
    say(view('place', ''), 'Juno', 'Nobody ever explained that explosion. Sable was never found. Tonight, somebody new takes the empty seat.', { title: true }),
    say(view('two', 'Vega You', 'garage', 'You'), 'Vega', 'I\'m Vega. I was Sable\'s teammate, and now I\'m yours. So here is the truth. That was no accident.', { intro: true }),
    say(view('over', 'Vega You', 'garage', 'You'), 'Vega', 'Keep the seat, and we can find out who did it. Trust nobody upstairs.'),
  ],
  [
    say(view('pass', 'Sable'), 'Juno', 'Previously, on Overdrive Live. A leader vanished, a stranger took the seat, and a dead radio started talking.', { big: 'Previously', cuts: [view('low', 'You', 'garage', 'You'), view('talk', 'Vega', 'garage', 'You')] }),
    say(view('chase', 'Kestrel Halo'), 'Juno', 'Tonight: hot sand, long bends, and the hardest bumper in racing.', { title: true, cuts: [view('pass', 'Kestrel')] }),
    say(view('desk', 'Vane Kestrel', 'control'), 'Vane', 'The audience likes the new driver. So I want the new driver in a wall. On camera.', { intro: true }),
    say(view('over', 'Kestrel Vane', 'control'), 'Kestrel', 'Same price as last time?', { intro: true }),
    say(view('over', 'Vane Kestrel', 'control'), 'Vane', 'Same as last time.'),
  ],
  [
    say(view('over', 'Kestrel Vane', 'control'), 'Juno', 'Previously. Kestrel was paid to wreck a rival, and the money led all the way upstairs.', { big: 'Previously', cuts: [view('front', 'Kestrel You'), view('low', 'Vane', 'control')] }),
    say(view('place', ''), 'Juno', 'This week we leave the city behind. Gardens, clouds, and ice. Bring a coat.', { title: true }),
    say(view('talk', 'Prism', 'garage', 'Prism'), 'Prism', 'I record everything. One year ago, somebody sent a command to Sable\'s car. It came from our own control room.', { intro: true }),
    say(view('over', 'Vega Prism', 'garage', 'Prism'), 'Vega', 'Can you prove it?'),
    say(view('over', 'Prism Vega', 'garage', 'Prism'), 'Prism', 'I could, until this morning. Somebody took my files.'),
  ],
  [
    say(view('walk', 'Sable'), 'Juno', 'Previously. The explosion was planned, the champion was protected, and somebody we buried walked back in.', { big: 'Previously', cuts: [view('low', 'Onyx', 'road', 'Onyx'), view('low', 'Vane', 'control')] }),
    say(view('grid', 'Onyx Prism Kestrel Halo'), 'Juno', 'New week, new rules. For the record, I did not write them.', { title: true }),
    say(view('talk', 'Sable', 'garage', 'You'), 'Sable', 'The champion gets sixty seconds on air. Live. Nobody can cut it. I was going to use mine to tell everyone.', { intro: true }),
    say(view('over', 'Vega Sable', 'garage', 'You'), 'Vega', 'Tell them what?'),
    say(view('crew', 'Vega Sable You', 'garage', 'You'), 'Sable', 'That Vane picks the winner. So win the final, and hand me the microphone.'),
  ],
  [
    say(view('low', 'Onyx', 'road', 'Onyx'), 'Juno', 'Previously. The champion found out the titles were fixed, Prism got the proof, and Vane ran out of friends.', { big: 'Previously', cuts: [view('talk', 'Prism', 'garage', 'Prism'), view('low', 'Vane', 'control')] }),
    say(view('place', ''), 'Juno', 'One seat left in the final. Two teammates. Some nights I really hate this job.', { title: true }),
    say(view('over', 'Vane Vega', 'control'), 'Vane', 'Beat your friend, and the final is yours. All you have to do is forget about Sable.'),
    say(view('over', 'Vega Vane', 'control'), 'Vega', 'And if I say no?'),
    say(view('low', 'Vane', 'control'), 'Vane', 'Then I finish what I started last year.'),
  ],
  [
    say(view('crew', DRIVERS), 'Juno', 'Previously. Five drivers who could not stand each other became a team. Nobody told the producer.', { big: 'Previously', cuts: [view('two', 'Vega You', 'garage', 'You'), view('low', 'Kestrel', 'road', 'Kestrel')] }),
    say(view('place', ''), 'Juno', 'Live from orbit! Tonight is the final night of Overdrive Live!', { title: true, cuts: [view('desk', 'Juno', 'studio')] }),
    say(view('desk', 'Vane', 'control'), 'Vane', 'If the new driver leads on the last lap, push the button. Same as last year.'),
    say(view('crew', 'Prism Kestrel Sable Halo You', 'garage'), 'Sable', 'Prism finds the bombs. Kestrel holds the door. Halo gets me to the stage. You just have to win.'),
  ],
];

const BEFORE: Record<string, Shot[]> = {
  '1-1': [
    say(view('low', 'Onyx', 'road', 'Onyx'), 'Juno', 'Onyx, four times champion. Kestrel, who leaves dents. Prism, who records everything. Halo, who says nothing.', { cuts: [view('low', 'Kestrel', 'road', 'Kestrel'), view('low', 'Prism', 'road', 'Prism'), view('low', 'Halo', 'road', 'Halo')] }),
    say(view('walk', 'You', 'road', 'You Vega'), 'Juno', 'And at the very back of the grid, a car with no name on it.', { intro: true }),
    say(view('desk', 'Vane', 'control'), 'Vane', 'New driver, same show. Put a camera on them. If they crash, I want it in close-up.', { intro: true }),
  ],
  '1-2': [
    say(view('desk', 'Juno', 'studio'), 'Juno', 'The network wants proof that our new driver can drive. One car, one clock, and nobody to hide behind.'),
    say(view('two', 'Vega You', 'garage', 'You'), 'Vega', 'Sable had the fastest lap here. It was wiped from the records the next morning. Give them a new one to worry about.'),
  ],
  '1-3': [
    say(view('place', ''), 'Juno', 'The whole port is wired for tonight. Cranes, fuel, fireworks. What could possibly go wrong?', { boom: true }),
    say(view('over', 'Onyx You', 'road', 'Onyx'), 'Onyx', 'You are sitting in a dead driver\'s seat. Leave while it\'s still warm.', { intro: true }),
    say(view('two', 'Vega You', 'road', 'You'), 'Vega', 'Was that a threat or a warning? Finish in the top three, and we get to stay and find out.'),
  ],
  '2-1': [
    say(view('low', 'Kestrel', 'road', 'Kestrel'), 'Kestrel', 'Nothing personal, rookie. There\'s a bonus with your name on it.'),
    say(view('side', 'You Kestrel'), 'Vega', 'Kestrel is coming for you. Don\'t fight in the bends. Get in front and stay there.'),
  ],
  '2-2': [
    say(view('desk', 'Juno', 'studio'), 'Juno', 'New rule, straight from the producer. When the clock hits zero, whoever is last is out of the show.', { cuts: [view('pass', 'Halo')] }),
    show(view('pass', 'Halo'), { boom: true, big: 'Last car out' }),
    say(view('over', 'Vega You', 'garage', 'You'), 'Vega', 'That voice on Sable\'s radio? I traced it. The signal moves when we move. Somebody is travelling with the show.'),
  ],
  '2-3': [
    say(view('over', 'Kestrel You', 'road', 'Kestrel'), 'Kestrel', 'I was paid to hit Sable in that final. I never got there. The car blew up first.'),
    say(view('two', 'Vega Kestrel', 'road', 'You'), 'Vega', 'Paid by who? Kestrel. Who?'),
    say(view('low', 'Kestrel', 'road', 'Kestrel'), 'Kestrel', 'I don\'t give things away. Beat me, and I\'ll hand you the envelope.'),
  ],
  '3-1': [
    say(view('talk', 'Prism', 'road', 'Prism'), 'Prism', 'My files are on the timing computer, at the end of this garden. I need two minutes, and nobody looking at me.'),
    say(view('desk', 'Juno', 'studio'), 'Juno', 'Hot lap in the Glasshouse! Every camera on the car, please. Every single one.', { cuts: [view('orbit', 'You')] }),
  ],
  '3-2': [
    say(view('desk', 'Vane', 'control'), 'Vane', 'Prism has been in the computer. Fine. Up here, there is a very long way to fall.'),
    say(view('low', 'Halo', 'road', 'Halo'), 'Halo', 'They wired the bridge. Don\'t be last.', { intro: true }),
    show(view('chase', 'Halo'), { boom: true, big: 'Lights out' }),
  ],
  '3-3': [
    say(view('place', ''), 'Juno', 'Forty below, and the ice is already cracking. Drivers, please be careful. Actually, don\'t.', { boom: true }),
    say(view('over', 'Onyx You', 'road', 'Onyx'), 'Onyx', 'You\'ve been telling people my titles were bought. Say it to my face.'),
    say(view('two', 'Vega You', 'road', 'You'), 'Vega', 'Onyx doesn\'t know. All these years, and nobody ever told the champion.'),
  ],
  '4-1': [
    say(view('desk', 'Vane', 'control'), 'Vane', 'Give everybody a new engine this morning. Everybody except those two.'),
    say(view('two', 'Vega You', 'garage', 'You'), 'Vega', 'We\'re down on power, and Vane is watching every move. Fine. So we out-drive them.'),
  ],
  '4-2': [
    say(view('over', 'Prism You', 'road', 'Prism'), 'Prism', 'Vane wants me to slow you down, and Vane is watching. So race me properly. It has to look real.'),
    say(view('desk', 'Juno', 'studio'), 'Juno', 'Whoever wins this drives home with the secret. The win. I meant to say the win.'),
  ],
  '4-3': [
    say(view('over', 'Onyx Vane', 'control'), 'Onyx', 'Four titles. Did I win any of them?'),
    say(view('over', 'Vane Onyx', 'control'), 'Vane', 'I made you a star. Stars don\'t ask.'),
    say(view('walk', 'Onyx', 'road', 'Onyx Prism'), 'Onyx', 'No more orders. Tonight every car out there gets a fair race. Even yours.'),
  ],
  '5-1': [
    say(view('talk', 'Sable', 'garage', 'You'), 'Sable', 'One lap gets you to the door of the final. I did it with a wheel hanging off. You\'ll be fine.'),
    say(view('over', 'Vega You', 'garage', 'You'), 'Vega', 'There\'s something I have to tell you. It can wait until after the lap.'),
  ],
  '5-2': [
    say(view('walk', 'Kestrel Halo', 'road', 'Kestrel Halo'), 'Kestrel', 'Somebody put charges under the ice. Halo and I dug up six of them last night.'),
    say(view('talk', 'Halo', 'road', 'Halo'), 'Halo', 'There were seven.'),
    show(view('place', ''), { boom: true, big: 'Seven' }),
  ],
  '5-3': [
    say(view('over', 'Vega You', 'road', 'You Vega'), 'Vega', 'Vane offered me your place in the final. I said yes, so they would stop looking for Sable.'),
    say(view('two', 'Vega You', 'road', 'You Vega'), 'Vega', 'But I\'m not going to let you win. You\'d never forgive me, and neither would I.'),
    say(view('grid', 'You Vega'), 'Juno', 'Two friends. One seat. Forty thousand people, and not one of them sitting down.'),
  ],
  '6-1': [
    say(view('low', 'Prism', 'road', 'Prism'), 'Prism', 'Every lap we drive, I find another bomb. Nine so far. Please keep moving.'),
    say(view('chase', DRIVERS), 'Juno', 'One full grid, one last time! Look at them go. You would almost think they were looking for something.'),
  ],
  '6-2': [
    say(view('desk', 'Juno', 'studio'), 'Juno', 'A surprise from our producer. Everybody back to Neon City, right now, for one more knockout.'),
    say(view('talk', 'Vega', 'garage', 'You'), 'Vega', 'Vane is trying to split us up. Good. The off switch is in that control room. Keep the cameras on you.'),
    say(view('low', 'Halo', 'control'), 'Halo', 'I\'m in.'),
  ],
  '6-3': [
    say(view('over', 'Onyx You', 'road', 'Onyx You'), 'Onyx', 'No orders. No fixed finish. Whoever wins hands Sable the microphone. Agreed?'),
    say(view('low', 'You', 'road', 'You'), 'Vega', 'This is it. Three laps. They stopped Sable right here. They are not going to stop you.'),
    say(view('grid', 'You Onyx'), 'Juno', 'For the title! The champion! The late entry! All cameras on, and this time, they stay on!', { cuts: [view('face', 'Onyx You')] }),
  ],
};

/** Played on leaving the results of a main event that was won for the first time. */
const AFTER: Shot[][] = [
  [
    say(view('desk', 'You Juno', 'stage'), 'Juno', 'The late entry is staying! Somebody paint a name on that car!'),
    say(view('over', 'Vega You', 'garage', 'You'), 'Vega', 'You need to hear this. Sable\'s old radio just switched itself on.'),
    say(view('orbit', 'You', 'garage'), 'Unknown', 'If you can hear this, listen. They will offer you an easy win. Do not take it.', { big: 'Unknown signal' }),
    say(view('chase', 'Kestrel You'), 'Kestrel', 'Nobody told me to hit you. They paid me to.', { big: 'Next time', cuts: [view('low', 'Kestrel', 'road', 'Kestrel')] }),
  ],
  [
    say(view('over', 'Kestrel You', 'garage', 'Kestrel'), 'Kestrel', 'You earned it. Every payment, every race. All signed by the same person.'),
    say(view('talk', 'Vega', 'garage', 'Kestrel'), 'Vega', 'Vane. The producer. The one who decides what everybody sees.'),
    say(view('low', 'Vane', 'control'), 'Vane', 'Somebody has been talking. Pack up the show. Take it somewhere with longer drops.'),
    say(view('front', 'Prism'), 'Prism', 'Sable\'s car did not fail. It was told to explode.', { big: 'Next time', cuts: [view('talk', 'Prism', 'garage', 'Prism')] }),
  ],
  [
    say(view('talk', 'Prism', 'road', 'Prism'), 'Prism', 'I have the files. The car was blown up by remote control. And the driver\'s seat was empty.'),
    say(view('walk', 'Sable'), 'Sable', 'I jumped out one corner before. It hurt.', { intro: true }),
    say(view('two', 'Vega Sable', 'road', 'You'), 'Vega', 'You let me think you were dead. For a year!'),
    say(view('over', 'Sable Vega', 'road', 'You'), 'Sable', 'They were watching you. They still are.'),
    say(view('low', 'Onyx', 'road', 'Onyx'), 'Onyx', 'Did I win any of them?', { big: 'Next time', cuts: [view('low', 'Vane', 'control')] }),
  ],
  [
    say(view('over', 'Onyx You', 'road', 'Onyx You'), 'Onyx', 'Four titles, and none of them real. Get to the final. Let me lose one honestly, or win one.'),
    say(view('desk', 'Juno', 'studio'), 'Juno', 'Are we off air? Good. They handed me a card tonight that said Sable is dead. I kept the card.'),
    say(view('low', 'Vane', 'control'), 'Vane', 'There is one seat left in the final. Offer it to Vega.', { big: 'Next time' }),
  ],
  [
    say(view('two', 'Vega You', 'stage'), 'Vega', 'Go and win it. I\'ll be on your radio, and Sable will be under the stage.'),
    say(view('desk', 'Vane', 'control'), 'Vane', 'Vega lied to me. They all did. Put a bomb under every corner of that ring.'),
    say(view('desk', 'Juno', 'studio'), 'Juno', 'Next time. The last race. And, if I have anything to do with it, the truth.', { big: 'Next time', cuts: [view('chase', 'Onyx You'), view('walk', 'Sable')] }),
  ],
  [
    say(view('front', 'You Onyx'), 'Juno', 'Last lap, and the late entry leads the champion! We have been here before!', { cuts: [view('side', 'You Onyx')] }),
    say(view('desk', 'Vane', 'control'), 'Vane', 'Push the button. Push it! Why is nothing happening?'),
    say(view('talk', 'Prism', 'road', 'Prism'), 'Prism', 'I switched it off an hour ago. I do like to be early.'),
    say(view('pass', 'You Onyx'), 'Juno', 'The late entry wins! There is a new champion!', { big: 'Champion' }),
    say(view('desk', 'You Juno', 'stage'), 'Juno', 'Champion, you have sixty seconds. Nobody can cut you off. I have locked the door myself.'),
    say(view('walk', 'Sable', 'stage'), 'Sable', 'My name is Sable. One year ago, Vane blew up my car to fix a race. Here is the proof.', { cuts: [view('crew', 'You Vega Onyx Kestrel Prism Halo', 'stage')] }),
    say(view('low', 'Vane', 'control'), 'Vane', 'Cut the feed. Juno, cut the feed!'),
    say(view('talk', 'Juno', 'studio'), 'Juno', 'No.'),
    say(view('over', 'Onyx You', 'stage'), 'Onyx', 'That was my first real race in four years. I lost, and I loved it. See you next season.'),
    say(view('crew', 'You Juno Vega Sable Onyx Kestrel Prism Halo', 'stage'), 'Juno', 'From everybody at Overdrive Live, under new management, goodnight!'),
    show(view('desk', '', 'control'), { big: 'Somebody is still watching' }),
  ],
];

export const openingOf = (episode: number): Scene => ({ id: `ep${episode + 1}-open`, title: { over: `Episode ${episode + 1}`, name: EPISODES[episode]!.name }, shots: OPENINGS[episode]! });
export const beforeEvent = (id: string): Scene => ({ id: `ep${id}`, shots: BEFORE[id]! });
export const afterEpisode = (episode: number): Scene => ({ id: `ep${episode + 1}-end`, shots: AFTER[episode]! });
export const SCENES: Scene[] = [...EPISODES.map((_, i) => openingOf(i)), ...STORY_EVENTS.map((e) => beforeEvent(e.id)), ...EPISODES.map((_, i) => afterEpisode(i))];

/** Name of the recording for a line. */
export const clipOf = (scene: string, index: number): string => `${scene}-${index}`;
/** Seconds a shot stays up by itself: quick, like television, but always long enough to read the line and to hear all of it. */
export function shotSeconds(shot: Shot, clip: string): number {
  if (!shot.line) return 3;
  const spoken = (voiceLines as Record<string, { seconds: number } | undefined>)[clip]?.seconds ?? 0;
  return Math.max(2, 0.6 + shot.line[1].split(' ').length / 3, spoken + 0.6);
}
