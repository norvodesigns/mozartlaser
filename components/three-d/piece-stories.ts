// What is said on the way through each piece's page, and which pieces are suggested under it. On its own,
// so the page can read it without fetching the 3D. The world it is said in is in piece-worlds.

import { BEATS, SCROLL } from './beats';
import type { Line, Story } from './stage-engine';

type Words = Line['words'];
export type Told = {
  /** Over its own world, one after the other; then back in the hand; then back in the book. */
  fly: [Words, Words];
  real: Words;
  end: Words;
  /** On a wide screen the words go beside the piece, not over it. */
  beside?: boolean;
  /** The world is so light that the words on it are dark. */
  light?: boolean;
  /** The pictures of it on the site were made on a computer, so the page doesn't call them photographs. */
  drawn?: boolean;
  /** What is in the first picture, for somebody who can't see it. */
  alt: string;
  also: string[];
};

const PLACE: Words = ['It keeps your', ['place.']];

export const TOLD: Record<string, Told> = {
  'wanderer-bookmark': {
    fly: [['Take the', ['long way.']], ['The book will', ['wait.']]],
    real: ['Then come back to your', ['page.']], end: PLACE,
    alt: 'lying in an open book: a full moon over mountains and a lake, engraved in warm brown poplar.',
    also: ['adventurers-bookmark', 'moon', 'historia-bookmark', 'dragon-coin'],
  },
  'historia-bookmark': {
    fly: [['Sail right off the', ['map.']], ['Be home by', ['bedtime.']]],
    real: ['The old world, in your', ['hand.']], end: PLACE, light: true,
    alt: 'lying in an open book: a map of the ancient Mediterranean with its ships and cities, engraved in golden poplar.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'ship'],
  },
  'lamp-post-bookmark': {
    fly: [['Somebody left a light', ['on,']], ['so you could find the way', ['back.']]],
    real: ['Back into the', ['story.']], end: PLACE, drawn: true,
    alt: 'lying in an open book: a lit lamp-post among snowy firs, engraved in warm brown poplar.',
    also: ['christmas-carol-bookmark', 'wanderer-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'leaf-bookmark': {
    fly: [['Hold it up to the', ['sun.']], ['The light comes', ['through.']]],
    real: ['Light is what', ['cut it.']], end: ['A leaf among the', ['leaves.']], beside: true,
    alt: 'lying in an open book: a leaf cut right through the wood, with engraved leaves in the corners.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'jane-austen-bookmark', 'dragon-coin'],
  },
  'rune-name-bookmark': {
    fly: [['Your name, in letters', ['older']], ['than any book you', ['own.']]],
    real: ['Made for one', ['reader.']], end: PLACE, drawn: true,
    alt: 'lying in an open book: a name in runes, with the same name in small letters beside it, engraved in warm brown poplar.',
    also: ['ex-libris-bookmark', 'adventurers-bookmark', 'dragon-coin', 'historia-bookmark'],
  },
  'ex-libris-bookmark': {
    fly: [['A library begins', ['somewhere.']], ['This one begins with a', ['name.']]],
    real: ['Put', ['yours'], 'on it.'], end: PLACE, drawn: true,
    alt: 'lying in an open book: Ex Libris, from the library of Eleanor Hart, engraved in warm brown poplar.',
    also: ['rune-name-bookmark', 'jane-austen-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'christmas-carol-bookmark': {
    fly: [['Read it every', ['December.']], ['Keep it', ['all year.']]],
    real: ['Something to', ['hold on'], 'to.'], end: PLACE, drawn: true,
    alt: 'lying in an open book: a line from A Christmas Carol under a star, engraved in warm brown poplar.',
    also: ['lamp-post-bookmark', 'jane-austen-bookmark', 'ex-libris-bookmark', 'dragon-coin'],
  },
  'jane-austen-bookmark': {
    fly: [['One more', ['chapter.']], ['Then one', ['more.']]],
    real: ['The good ones end too', ['soon.']], end: PLACE,
    alt: 'lying in an open book: a line by Jane Austen in a frame of roses and books, engraved in poplar.',
    also: ['ex-libris-bookmark', 'leaf-bookmark', 'tolkien-bookmark', 'dragon-coin'],
  },
  'tolkien-bookmark': {
    fly: [['Every long story starts', ['small,']], ['with one drop of', ['ink.']]],
    real: ['Make time for the', ['long ones.']], end: PLACE,
    alt: 'lying in an open book: a quill in its ink pot under a full moon, with a quotation below, engraved in dark brown wood.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'lamp-post-bookmark'],
  },
};

export const tell = (t: Told): Story => ({
  lines: [
    { from: 0.5, to: 0.92, hold: 1.4, on: 'bench', words: ['It starts as plain', ['wood.']] },
    { from: 0.92, to: 2.04, hold: 1.7, on: 'bench', words: ['The laser burns every', ['line.']] },
    { from: 2.28, to: 2.66, hold: 1.4, on: t.light ? 'sky' : 'bench', words: t.fly[0], high: !t.beside },
    { from: 2.66, to: 3.14, hold: 1.6, on: t.light ? 'sky' : 'bench', words: t.fly[1], high: !t.beside },
    { from: 3.46, to: 4.2, hold: 1.5, on: 'paper', words: t.real },
    { from: 4.2, to: 99, hold: 0, on: 'paper', words: t.end },
  ],
  scroll: SCROLL,
  pictures: [0.4, 0.92, 2.24, 2.7, BEATS.real - 0.14],
});

/** One plain reason for each piece that is suggested. */
export const WHY: Record<string, string> = {
  'adventurers-bookmark': 'A mountain, a map and a compass, for the next book on the pile.',
  'wanderer-bookmark': 'Mountains under a moon, for the next book on the pile.',
  'historia-bookmark': 'The ancient Mediterranean, mapped with its ships and cities.',
  'lamp-post-bookmark': 'One lamp lit in the snow, for a story that begins in winter.',
  'leaf-bookmark': 'A leaf cut right through the wood, so the page shows behind it.',
  'rune-name-bookmark': 'A name written in runes, for somebody who would love that.',
  'ex-libris-bookmark': 'For the shelf that has somebody’s name on it.',
  'christmas-carol-bookmark': 'The promise from the last chapter, to keep all the year.',
  'jane-austen-bookmark': 'Jane Austen on books that end too soon, in a frame of roses.',
  'tolkien-bookmark': 'A quill, a moon, and a line worth reading twice.',
  'dragon-coin': 'Two inches of poplar to sit beside whatever you are reading.',
  moon: 'The craters of the moon in real relief, for the wall by the chair.',
  ship: 'A ship under full sail, on a board for the kitchen.',
};
