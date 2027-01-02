// The story of The Last Tape in short texts, and the last drive. Pure words and numbers.
import { OLD, isFound, whole } from './tape.js';
import { STEMS } from './song.js';
const OPEN = {
    title: 'The last tape',
    text: 'Mara Quill made one record. A week before it was due the studio was dark, the kettle was still warm and the master was gone. So was Mara. Now five old cars stand round Downtown, and people swear they hear music in them.',
  },
  END = {
    title: 'On the air',
    text: 'The song ends and the road does not. Then the radio clicks, and a voice you know by now says: “You took the long way. Good.” It gives a frequency, 106.1, and starts the song again from the top.',
  };
/** One text for each old car. */
const TAPES = {
  raijin: {
    title: 'Drums',
    text: 'Rain on the studio roof, under the cymbals. Somebody asks if they should stop and wait for it to pass. “No,” says Mara. “Leave the tape running.”',
  },
  pony: {
    title: 'Bass',
    text: 'A note is taped to the case. “They want it shorter, brighter and by Friday. I want it to sound like the drive home.” The last words are underlined twice.',
  },
  marquise: {
    title: 'Chords',
    text: 'Before the first chord a lighter clicks, and a chair creaks. She plays it eleven times. On the twelfth she stops counting, and that is the one on the tape.',
  },
  hoshi: {
    title: 'Melody',
    text: 'The label says “For the tunnel, lights off.” On the back is a list of five cars, and next to each of them a street. She did not lose the record. She parked it.',
  },
  elster: {
    title: 'Voice',
    text: 'There are no words. At the end she leans in close: “If you have all five, you did not buy this, and nobody sent it to you. You went and looked. So do not play it in a room.”',
  },
};
/** What may be read by now: the opening, a text for each tape that was found, and the ending once the song was on the air. */
export const toRead = tapes => [
  { id: 'open', ...OPEN },
  ...Object.keys(OLD)
    .filter(id => isFound(tapes, id))
    .map(id => ({ id, ...TAPES[id] })),
  ...(tapes.aired ? [{ id: 'end', ...END }] : []),
];
/** The last drive: the places in their order, and how long each is, in metres. */
export const LAST = { title: 'The Last Tape', seq: [0, 1, 3, 5, 4, 2], len: 2900 };
/** The order in which the stems come in. */
const ORDER = ['chords', 'bass', 'drums', 'melody', 'voice'];
/** What the screen says in each place of the last drive. */
export const JOINS = ['The chords', 'The bass joins in', 'The drums join in', 'The melody joins in', 'And the voice', 'The whole song'];
export const legAt = s => Math.min(LAST.seq.length - 1, Math.max(0, Math.floor(s / LAST.len)));
export const mayDrive = tapes => whole(tapes);
/** The stems one hears this far into the last drive. */
export const stemsAt = s => ORDER.slice(0, Math.min(STEMS.length, legAt(s) + 1));
export const isOver = s => s >= LAST.seq.length * LAST.len;
/** Puts the song on the air when the last place is behind the player. True only the first time. */
export function finish(tapes, s) {
  if (tapes.aired || !mayDrive(tapes) || !isOver(s)) return false;
  return (tapes.aired = true);
}
