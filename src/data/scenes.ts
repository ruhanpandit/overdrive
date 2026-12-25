import type { CarId } from './cars';
import voiceLines from './voiceLines.json';
import { DRIVER_CARS, EPISODES, STORY_EVENTS, type Line } from './story';

/**
 * How a shot is filmed. The first car named is the star of the shot.
 * place: gliding over an empty road. grid: along a parked line-up. orbit: round a parked car.
 * face: two parked cars, side by side. front, side, chase: moving with the cars. pass: from the roadside.
 */
export type Cam = 'place' | 'grid' | 'orbit' | 'face' | 'front' | 'side' | 'chase' | 'pass';
export interface Shot {
  cam: Cam;
  cars: string[];
  line: Line;
  /** Shows who the star is. */
  intro?: boolean;
}
export interface Scene { id: string; title?: { over: string; name: string }; shots: Shot[] }

/** Everyone who speaks. Colours match their cars. */
export const CAST: Record<string, { role: string; body: string; visor: string; headset?: boolean }> = {
  Juno: { role: 'Your host', body: '#eceaf6', visor: '#c8102e', headset: true },
  Vega: { role: 'Your teammate', body: '#2c2838', visor: '#59ff3c' },
  Onyx: { role: 'Champion, four years running', body: '#5a1fd0', visor: '#f000f0' },
  Kestrel: { role: 'Leaves dents', body: '#b01030', visor: '#ffb43c' },
  Prism: { role: 'Does the maths', body: '#0d6e8c', visor: '#19f0f0' },
  Halo: { role: 'Few words', body: '#d07a12', visor: '#f000f0' },
  Sable: { role: 'Had your seat', body: '#8b879c', visor: '#ffffff' },
};
export const sceneCar = (name: string, player: CarId): CarId => (name === 'You' ? player : DRIVER_CARS[name] ?? 'zenra');

const s = (cam: Cam, cars: string, who: string, says: string, intro = false): Shot => ({ cam, cars: cars ? cars.split(' ') : [], line: [who, says], ...(intro && { intro }) });
const ALL = 'You Vega Onyx Kestrel Prism Halo';

/** Played on entering each episode for the first time, whichever event comes first. */
const OPENINGS: Shot[][] = [
  [
    s('place', '', 'Juno', 'One hour to air. Five drivers are strapped in. The sixth has just handed back the keys.'),
    s('side', 'Vega', 'Vega', 'Sable walked out. No note, no goodbye, and nobody upstairs will tell me why.', true),
    s('orbit', 'You', 'Vega', 'They wanted anybody in that seat. I said I knew somebody who could drive.'),
    s('front', 'Onyx Prism Kestrel', 'Juno', 'Whoever it is, this is what they are up against. Four seasons, four titles, one name.', true),
  ],
  [
    s('pass', 'Kestrel', 'Juno', 'Week two. The repair bill from Kestrel\'s last season was longer than the script.', true),
    s('chase', 'Kestrel Halo', 'Kestrel', 'I don\'t hit people. I arrive, and they are in the way.'),
    s('side', 'You Vega', 'Vega', 'Kestrel only leans on drivers who matter. Take it as a compliment, then take the inside line.'),
  ],
  [
    s('place', '', 'Juno', 'We packed up the whole show and pointed it at the most unreasonable roads we could find.'),
    s('pass', 'Halo', 'Halo', 'Nice view.', true),
    s('front', 'Prism', 'Prism', 'I have run this season eleven thousand times. You were not in any of them. I find that interesting.', true),
    s('orbit', 'You', 'Vega', 'I called Sable again last night. It rang twice, and then somebody hung up.'),
  ],
  [
    s('grid', 'Onyx Prism Kestrel Halo', 'Juno', 'A small change to the rules this week. Everybody gets a new engine. Well, almost everybody.'),
    s('side', 'Vega You', 'Vega', 'Two cars on the grid without one: yours and mine. That isn\'t bad luck. That is a list.'),
    s('orbit', 'Prism', 'Prism', 'Somebody has been editing my timing data. They are not very good at it.'),
  ],
  [
    s('place', '', 'Juno', 'One seat in the final belongs to Onyx. That leaves one, and two teammates who both want it.'),
    s('face', 'Vega You', 'Vega', 'I waited six years for this. I need you to know that before we start.'),
    s('pass', 'You', 'Sable', 'You don\'t know me. You have my seat. Look at who signed the engine orders.', true),
  ],
  [
    s('place', '', 'Juno', 'Good evening from a long way up. If you can see us from your garden, wave.'),
    s('front', 'Onyx', 'Onyx', 'New team. Same car as everybody else. I asked them to check it twice.'),
    s('grid', ALL, 'Juno', 'Six started this season. One of them was not even on the poster. Look where they are parked now.'),
    s('orbit', 'You', 'Vega', 'I\'m on your radio tonight. Somebody else wanted to listen in, too.'),
  ],
];

const BEFORE: Record<string, Shot[]> = {
  '1-1': [
    s('grid', ALL, 'Juno', 'Cameras up. Tyres warm. And at the very back, a car with no name on it.'),
    s('side', 'You', 'Vega', 'Radio check. Good. Don\'t be a hero in the first corner. Be one in the last.'),
  ],
  '1-2': [
    s('place', '', 'Juno', 'Forty thousand empty seats. The network would like proof before it prints the tickets.'),
    s('orbit', 'You', 'Vega', 'No traffic, no excuses. Just drive it like nobody is watching. Everybody is watching.'),
  ],
  '1-3': [
    s('pass', 'Onyx', 'Juno', 'The harbour is shut, the ships are holding, and the champion has been out here since noon.'),
    s('face', 'Onyx You', 'Onyx', 'You are parked in Sable\'s space. Did they tell you what happened to Sable?'),
    s('front', 'You Vega Kestrel', 'Vega', 'Ignore that. Top three keeps the seat. We can ask questions once you have it.'),
  ],
  '2-1': [
    s('chase', 'Kestrel You', 'Kestrel', 'Lots of sand out here. Soft. You\'ll hardly feel it.'),
    s('front', 'You Kestrel', 'Vega', 'Kestrel is right behind you, and is waving. That is not a friendly wave.'),
  ],
  '2-2': [
    s('place', '', 'Juno', 'Somebody in the office asked what would happen if we just kept removing the slowest car.'),
    s('grid', ALL, 'Prism', 'The answer is that five of us have a bad evening.'),
  ],
  '2-3': [
    s('pass', 'Kestrel', 'Juno', 'Beneath the city there is a road that goes round a reactor. Naturally, we booked it.'),
    s('face', 'Kestrel You', 'Kestrel', 'I had this fight with Sable once. Best race of my life. Then Sable got told to lose it.'),
    s('orbit', 'You', 'Vega', 'Told? Told by whom? Kestrel. Kestrel! And that\'s the radio gone. Go and win this.'),
  ],
  '3-1': [
    s('place', '', 'Juno', 'Please do not touch the plants. Some of them are worth more than the cars.'),
    s('side', 'Prism', 'Prism', 'The record stands because I braked eleven centimetres later than anybody else. You may borrow that.'),
  ],
  '3-2': [
    s('place', '', 'Juno', 'Our lawyers asked for guard rails. Our director asked for fewer guard rails. We met in the middle.'),
    s('chase', 'Halo Prism Onyx', 'Halo', 'It\'s only a long way down if you stop.'),
  ],
  '3-3': [
    s('pass', 'Onyx Prism', 'Juno', 'Forty below, and the whole sky is on fire. Television does not get better than this.'),
    s('side', 'Onyx', 'Onyx', 'Every year there is a new one. Fast, popular, gone by winter. It is winter.'),
    s('orbit', 'You', 'Vega', 'I found Sable\'s last race on tape. Two laps to go, leading, and then lifts off. On purpose.'),
  ],
  '4-1': [
    s('side', 'Vega', 'Vega', 'They read us the engine memo out loud. "Not all entries are eligible." We are the not all.'),
    s('front', 'Onyx Kestrel Prism', 'Juno', 'I have a card here that says "level playing field". I am going to put the card down.'),
  ],
  '4-2': [
    s('orbit', 'Prism', 'Prism', 'The edits to my data come from inside the show. I have a name. I would like to be sure of you first.'),
    s('face', 'Prism You', 'Prism', 'One of us has to be faster. I genuinely do not know which. This is the best day of my year.'),
  ],
  '4-3': [
    s('face', 'Onyx You', 'Onyx', 'Somebody told Prism to slow you down for my sake. Say it to my face if you think I knew.'),
    s('side', 'You', 'Vega', 'I believe it. Did you see those hands? Shaking. The champion has just found out.'),
    s('grid', ALL, 'Juno', 'The producers would like you all to know that everything is fine. Start the clock.'),
  ],
  '5-1': [
    s('place', '', 'Juno', 'Clear air, empty road, and one number between you and the final.'),
    s('orbit', 'You', 'Vega', 'I\'ve set my time already. No, I\'m not telling you what it is. It\'s good, though.'),
  ],
  '5-2': [
    s('chase', 'Kestrel Halo Prism', 'Kestrel', 'None of us can make the final from here. So we took a vote on who we would rather watch.'),
    s('pass', 'You Kestrel', 'Halo', 'We voted you. Don\'t slip.'),
  ],
  '5-3': [
    s('grid', 'You Vega', 'Juno', 'Two cars from one garage. The mechanics have asked not to be interviewed.'),
    s('face', 'Vega You', 'Vega', 'If you lift off to be kind, I will never speak to you again. I have seen what that looks like.'),
    s('side', 'You Vega', 'Juno', 'Forty thousand seats. This time, there is not an empty one in the place.'),
  ],
  '6-1': [
    s('chase', ALL, 'Juno', 'One full grid, one last time. Nobody is racing for points. Try telling them that.'),
    s('side', 'Kestrel You', 'Kestrel', 'No hard contact today. It\'s a long walk home.'),
  ],
  '6-2': [
    s('place', '', 'Juno', 'Back where it started. Same street, same lights. Slightly more people shouting your name.'),
    s('orbit', 'You', 'Vega', 'You sat right here with no name on the car. I\'d just like to say I was right about you.'),
  ],
  '6-3': [
    s('pass', 'Onyx', 'Onyx', 'I went and found Sable. I apologised. It was not my order, but it was my trophy.'),
    s('orbit', 'You', 'Sable', 'Hello, late entry. They asked me to slow down for the champion once. So do me a favour.', true),
    s('front', 'You Onyx', 'Sable', 'Don\'t.'),
    s('face', 'Onyx You', 'Juno', 'Two cars. Three laps. No script. I threw it out myself.'),
  ],
};

/** Played on leaving the results of a main event that was won for the first time. */
const AFTER: Shot[][] = [
  [
    s('orbit', 'You', 'Juno', 'Paint the name on the car. The late entry is staying.'),
    s('pass', 'Onyx', 'Onyx', 'One good night. Sable had plenty of those.'),
  ],
  [
    s('face', 'Kestrel You', 'Kestrel', 'You really want to know about Sable? Ask who profits when the champion keeps winning.'),
    s('side', 'Vega You', 'Vega', 'That was nearly a whole sentence of help. From Kestrel. Now I\'m worried.'),
  ],
  [
    s('pass', 'You Onyx', 'Juno', 'Did you see that? Somebody finished within sight of Onyx and did not apologise for it.'),
    s('side', 'Onyx', 'Onyx', 'Who told my team I needed help with this one?'),
    s('orbit', 'You', 'Vega', 'Sable didn\'t quit. Sable was told to lose, and said no. We are not letting that go.'),
  ],
  [
    s('orbit', 'Onyx', 'Onyx', 'My manager gave the order. Every year, for four years. I never asked why it got easy.'),
    s('face', 'Onyx You', 'Onyx', 'I would hand back the trophies, but I would rather find out if I deserved them. Reach the final.'),
  ],
  [
    s('side', 'Vega You', 'Vega', 'Six years. And I lose it to the person I recommended. That is so like me.'),
    s('orbit', 'You', 'Vega', 'All right. I\'m done being sad. You need a voice on the radio, and I know every trick Onyx has.'),
  ],
  [
    s('front', 'You Onyx', 'Juno', 'Ladies and gentlemen, there is a new name on the board. And this time, we can all spell it.'),
    s('face', 'Onyx You', 'Onyx', 'That was the first real race I have had in four years. Thank you. I want it back next season.'),
    s('grid', ALL, 'Vega', 'Look at them all. Even Kestrel\'s crying. Kestrel says it\'s the helmet.'),
    s('orbit', 'You', 'Sable', 'Keep the seat. It suits you. I have a car of my own coming.'),
    s('place', '', 'Juno', 'From Overdrive Live, goodnight. Leave the lights on. We are not finished.'),
  ],
];

export const openingOf = (episode: number): Scene => ({ id: `open-${episode + 1}`, title: { over: `Episode ${episode + 1}`, name: EPISODES[episode]!.name }, shots: OPENINGS[episode]! });
export const beforeEvent = (id: string): Scene => ({ id: `before-${id}`, shots: BEFORE[id]! });
export const afterEpisode = (episode: number): Scene => ({ id: `after-${episode + 1}`, shots: AFTER[episode]! });
export const SCENES: Scene[] = [...EPISODES.map((_, i) => openingOf(i)), ...STORY_EVENTS.map((e) => beforeEvent(e.id)), ...EPISODES.map((_, i) => afterEpisode(i))];

/** Name of the recording for a line. */
export const clipOf = (scene: string, index: number): string => `${scene}-${index}`;
/** Seconds a shot stays up by itself: unhurried reading speed, and never less than the spoken line needs. */
export function shotSeconds(shot: Shot, clip: string): number {
  const spoken = (voiceLines as Record<string, { seconds: number } | undefined>)[clip]?.seconds ?? 0;
  return Math.max(4.2, 2 + shot.line[1].split(' ').length * 0.32, spoken + 1.1);
}
