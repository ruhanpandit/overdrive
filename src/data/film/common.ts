/** Pieces that are the same every time, because the script asks for the same framing or the same objects. */
/** Bolted down at turn nine, 30 cm off the ground. Used for the explosion, for Halo and for the last lap. */
export const ROADSIDE = 'cam at=5.4,0.3,2 to=2.6,1.3,-42 f=40';
/** Coat pegs on the right wall, and what is written over them. */
export const PEG = { vega: '3.3,1.45,-2.45', dell: '3.3,1.45,-1.9', sable: '3.3,1.45,-1.35', blank: '3.3,1.45,-0.8', extra: '3.3,1.45,-0.25' } as const;
export const SABLE_PEG = '0 #label_SABLE at=3.41,1.66,-1.35,-90';
/** Your car in Bay 6, its nose to the door. */
export const BAY_CAR = '0 @You at=0.2,0.5,0 lights=0';
/** Your seat, from the first episode to the last. */
export const CRATE = '0 #crate at=2.75,0,0.75,8';
/** Bay 6 from across the yard, at two in the morning. The first episode ends with this shot, and so does the last. */
export const YARD = '0 cam at=-3.1,1.55,12.6 to=0.75,1.22,3 f=20 hand=0';
