// What is said on the way through each piece's page, where in its story, and which pieces are suggested under it. On its
// own, so the page can read it without fetching the 3D. What happens there is in piece-worlds, at the same places.

import type { Line, Story } from './stage-engine';

type Words = Line['words'];
export type Told = {
  /**
   * From where to where in the story each line is said, what it says, and how many seconds it takes to read. `night`: the
   * strip it stands on is dark there (`dim` in piece-worlds), so the words are light. The last one is said over the photograph.
   */
  lines: { from: number; to: number; words: Words; hold?: number; night?: boolean }[];
  /** Where the 3D can't run: from which place in the story each picture is shown, and at which place it was drawn (web-3d/lab/stills.js). The
   *  photograph comes back for the last line, unless the last of these is shown with it: a story may end somewhere else than it began. */
  drawn: [from: number, at: number][];
  /** Where it lies in the photograph again: `end` in piece-worlds. */
  end: number;
  /** The place with the most to draw. */
  heavy: number;
  /** The pictures of it on the site were made on a computer, so the page doesn't call them photographs. */
  computer?: boolean;
  /** Its product video is among the photographs, and film.jpg in its folder is a still of it. */
  film?: boolean;
  /** What it is called on the first screen, where its full name would take three lines; the last word in italics. */
  title?: [string, string];
  /** What is in the first picture, for somebody who can't see it. */
  alt: string;
  also: string[];
};

const PLACE: Words = ['It keeps your', ['place.']];

export const TOLD: Record<string, Told> = {
  'wanderer-bookmark': {
    lines: [{ from: 0.45, to: 1.08, words: ['Take the', ['long way.']] }, { from: 1.35, to: 2.3, words: ['The book will', ['wait.']], night: true }, { from: 3.15, to: 3.75, words: ['Be back by', ['morning.']] }, { from: 3.95, to: 99, words: PLACE }],
    drawn: [[0.4, 0.9], [1.2, 2.25], [3.05, 3.45]], end: 4.4, heavy: 2.1,
    alt: 'lying in an open book: a full moon over mountains and a lake, engraved in warm brown poplar.',
    also: ['adventurers-bookmark', 'moon', 'historia-bookmark', 'dragon-coin'],
  },
  'historia-bookmark': {
    lines: [{ from: 0.5, to: 1.45, words: ['Sail right off the', ['map.']] }, { from: 2.75, to: 3.6, words: ['Be home by', ['bedtime.']], night: true }, { from: 3.95, to: 99, words: ['The old world, in your', ['hand.']] }],
    drawn: [[0.4, 1.1], [1.8, 2.1], [2.65, 3.35]], end: 4.5, heavy: 1.4,
    alt: 'lying in an open book: a map of the ancient Mediterranean with its ships and cities, engraved in golden poplar.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'ship'],
  },
  'lamp-post-bookmark': {
    lines: [{ from: 0.75, to: 1.5, words: ['Somebody left a light', ['on,']], night: true }, { from: 1.55, to: 2.45, words: ['so you could find the way', ['back.']], night: true }, { from: 2.9, to: 3.6, words: ['It was in your book', ['all along.']], night: true }, { from: 3.9, to: 99, words: PLACE }],
    drawn: [[0.3, 1.0], [1.52, 2.3], [2.8, 3.25]], end: 4.4, heavy: 2.3, computer: true,
    alt: 'lying in an open book: a lit lamp-post among snowy firs, engraved in warm brown poplar.',
    also: ['christmas-carol-bookmark', 'wanderer-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'leaf-bookmark': {
    lines: [{ from: 0.45, to: 1.25, words: ['A leaf for every', ['season.']] }, { from: 1.65, to: 2.2, words: ['Light is what', ['cut it.']] }, { from: 2.45, to: 3.0, words: ['This one never', ['falls.']] }, { from: 3.85, to: 99, words: ['A leaf among the', ['leaves.']] }],
    drawn: [[0.4, 1.0], [1.55, 2.1], [2.35, 2.75], [3.1, 3.4]], end: 4.5, heavy: 2.1,
    alt: 'lying in an open book: a leaf cut right through the wood, with engraved leaves in the corners.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'jane-austen-bookmark', 'dragon-coin'],
  },
  'rune-name-bookmark': {
    lines: [{ from: 0.65, to: 1.4, words: ['Your name, in letters', ['older']], night: true }, { from: 1.45, to: 2.35, words: ['than any book you', ['own.']], night: true }, { from: 2.85, to: 3.55, words: ['Made for one', ['reader.']], night: true }, { from: 3.95, to: 99, words: ['It knows whose it', ['is.']] }],
    drawn: [[0.3, 1.35], [1.42, 2.1], [2.7, 3.2]], end: 4.4, heavy: 2.0, computer: true,
    alt: 'lying in an open book: a name in runes, with the same name in small letters beside it, engraved in warm brown poplar.',
    also: ['ex-libris-bookmark', 'adventurers-bookmark', 'dragon-coin', 'historia-bookmark'],
  },
  'ex-libris-bookmark': {
    lines: [{ from: 0.6, to: 1.25, words: ['A library begins', ['somewhere.']], night: true }, { from: 1.4, to: 2.35, words: ['This one begins with a', ['name.']], night: true }, { from: 3.85, to: 99, words: ['Put', ['yours'], 'on it.'] }],
    drawn: [[0.3, 0.95], [1.32, 1.95], [2.7, 3.2]], end: 4.3, heavy: 1.9, computer: true,
    alt: 'lying in an open book: Ex Libris, from the library of Eleanor Hart, engraved in warm brown poplar.',
    also: ['rune-name-bookmark', 'jane-austen-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'christmas-carol-bookmark': {
    lines: [{ from: 1.0, to: 1.9, words: ['Give it a', ['shake.']], night: true }, { from: 2.3, to: 3.2, words: ['Read it every', ['December.']], night: true }, { from: 4.0, to: 99, words: ['Keep it', ['all year.']] }],
    drawn: [[0.5, 1.5], [2.2, 2.8], [3.3, 3.4]], end: 4.5, heavy: 2.8, computer: true,
    alt: 'lying in an open book: a line from A Christmas Carol under a star, engraved in warm brown poplar.',
    also: ['lamp-post-bookmark', 'jane-austen-bookmark', 'ex-libris-bookmark', 'dragon-coin'],
  },
  'jane-austen-bookmark': {
    lines: [{ from: 0.45, to: 1.08, words: ['One more', ['chapter.']] }, { from: 1.4, to: 2.5, words: ['Then one', ['more.']], night: true }, { from: 3.1, to: 99, words: ['The good ones end too', ['soon.']] }],
    drawn: [[0.4, 0.8], [1.25, 1.75], [2.55, 3.3]], end: 4.4, heavy: 1.8,
    alt: 'lying in an open book: a line by Jane Austen in a frame of roses and books, engraved in poplar.',
    also: ['ex-libris-bookmark', 'leaf-bookmark', 'tolkien-bookmark', 'dragon-coin'],
  },
  'tolkien-bookmark': {
    lines: [{ from: 0.65, to: 1.35, words: ['Every long story starts', ['small,']] }, { from: 1.42, to: 2.25, words: ['with one drop of', ['ink.']] }, { from: 2.8, to: 3.65, words: ['Make time for the', ['long ones.']], night: true }, { from: 3.98, to: 99, words: PLACE }],
    drawn: [[0.4, 1.15], [1.4, 1.95], [2.7, 3.35]], end: 4.5, heavy: 1.6,
    alt: 'lying in an open book: a quill in its ink pot under a full moon, with a quotation below, engraved in dark brown wood.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'lamp-post-bookmark'],
  },
  moon: {
    title: ['Moon', 'Plaque'],
    lines: [{ from: 0.5, to: 0.98, words: ['Close enough to', ['touch.']], night: true }, { from: 1.5, to: 2.2, words: ['No footprints since', ['1972.']], night: true }, { from: 2.42, to: 2.98, words: ['Run a finger over the', ['craters.']], night: true }, { from: 3.45, to: 99, words: ['It looks good from here', ['too.']] }],
    drawn: [[0.3, 0.75], [1.1, 1.72], [2.3, 2.9]], end: 3.8, heavy: 1.7,
    alt: 'standing on a shelf: the half moon and its craters, engraved in relief in dark stained poplar.',
    also: ['stone-steel-and-sky', 'wanderer-bookmark', 'big-ben-plaque', 'golden-gate-bridge'],
  },
  'golden-gate-bridge': {
    title: ['Golden Gate', 'Bridge'],
    lines: [{ from: 0.42, to: 1.02, words: ['Give the fog a', ['minute.']], night: true }, { from: 1.34, to: 1.94, words: ['There it', ['is.']], night: true }, { from: 2.2, to: 2.95, words: ['Nobody else is', ['up yet.']], night: true }, { from: 3.5, to: 99, words: ['San Francisco, on your', ['shelf.']] }],
    drawn: [[0.3, 0.72], [1.1, 1.72], [2.05, 2.45]], end: 3.9, heavy: 1.35,
    alt: 'standing on a white shelf among cedar branches: the bridge, the bay and the hills of San Francisco, engraved in warm poplar.',
    also: ['stone-steel-and-sky', 'big-ben-plaque', 'catalina', 'moon'],
  },
  catalina: {
    title: ['Avalon', 'Bay'],
    lines: [{ from: 0.42, to: 1.02, words: ['The last boat has', ['gone.']], night: true }, { from: 1.4, to: 2.05, words: ['The lights come', ['on.']], night: true }, { from: 2.35, to: 3.0, words: ['And you don’t have to', ['leave.']], night: true }, { from: 3.55, to: 99, words: ['Avalon, any', ['evening.']] }],
    drawn: [[0.3, 0.72], [1.15, 1.85], [2.2, 2.85]], end: 3.9, heavy: 1.8,
    alt: 'leaning on a white candle in front of a lit tree: Avalon Bay with its boats, its palms and the round casino, engraved in golden poplar.',
    also: ['golden-gate-bridge', 'ship', 'moon', 'dove'],
  },
  'big-ben-plaque': {
    title: ['Big Ben', 'Plaque'],
    lines: [{ from: 0.42, to: 1.0, words: ['Two o’clock in', ['London.']] }, { from: 1.42, to: 2.08, words: ['Blink, and it’s', ['evening.']], night: true }, { from: 2.28, to: 2.92, words: ['The hours go', ['by.']], night: true }, { from: 3.5, to: 99, words: ['Here it stays', ['two o’clock.']] }],
    drawn: [[0.3, 0.72], [1.2, 1.96], [2.18, 2.48]], end: 4.05, heavy: 2.05,
    alt: 'standing on a shelf against a gilded frame under a pine branch: the clock tower seen from below, both its dials at two o’clock, engraved in pale poplar.',
    also: ['golden-gate-bridge', 'stone-steel-and-sky', 'moon', 'train'],
  },
  train: {
    title: ['Classic', 'Train'],
    lines: [{ from: 0.42, to: 1.0, words: ['Every bolt is', ['in there.']] }, { from: 1.36, to: 1.98, words: ['You can almost', ['hear it.']], night: true }, { from: 2.3, to: 2.92, words: ['Somebody is going', ['home.']], night: true }, { from: 3.5, to: 99, words: ['Next stop, your', ['desk.']] }],
    drawn: [[0.3, 0.54], [1.2, 1.6], [2.2, 2.62]], end: 4.0, heavy: 1.8,
    alt: 'standing on a dark table in front of a lantern: steam engine 482 with every pipe and rivet, engraved in golden poplar.',
    also: ['big-ben-plaque', 'golden-gate-bridge', 'ship', 'moon'],
  },
  dove: {
    title: ['Dove', 'Plaque'],
    lines: [{ from: 0.42, to: 0.99, words: ['She looks ready to', ['go.']] }, { from: 1.12, to: 1.52, words: ['So let her', ['fly.']] }, { from: 1.96, to: 2.86, words: ['There is a', ['river.']], night: true }, { from: 3.5, to: 99, words: ['She will not', ['fall.']] }],
    drawn: [[0.3, 0.72], [1.2, 1.32], [1.86, 2.35]], end: 4.15, heavy: 2.35,
    alt: 'standing on a white shelf among cedar branches: a dove in flight under the words of Psalm 46:5, in a frame of roses and swallows, engraved in pale pine.',
    also: ['rose-on-cross', 'moon', 'celtic-cross', 'catalina'],
  },
  'animal-plaque': {
    title: ['Animal', 'Plaque'],
    lines: [{ from: 0.42, to: 0.94, words: ['You know that', ['look.']] }, { from: 1.2, to: 1.86, words: ['It’s a long', ['day.']], night: true }, { from: 2.38, to: 2.9, words: ['And then, your', ['keys.']], night: true }, { from: 3.4, to: 99, words: ['Send us a photo of', ['yours.']] }],
    drawn: [[0.3, 0.7], [1.2, 1.5], [2.2, 2.62]], end: 3.9, heavy: 1.6,
    alt: 'standing on a white shelf between cedar branches: a small dog with a shaggy face, engraved in pale pine.',
    also: ['custom-coaster', 'dove', 'moon', 'train'],
  },
  'stone-steel-and-sky': {
    title: ['Stone, Steel,', 'and Sky'],
    lines: [{ from: 0.46, to: 1.1, words: ['First, the', ['sky.']], night: true }, { from: 1.6, to: 2.1, words: ['Then,', ['steel.']], night: true }, { from: 2.44, to: 2.92, words: ['And then,', ['stone.']], night: true }, { from: 3.12, to: 3.6, words: ['One moon over all', ['three.']], night: true }, { from: 3.92, to: 99, words: ['Keep all three, or give', ['one.']] }],
    drawn: [[0.3, 0.96], [1.5, 1.92], [2.4, 2.72]], end: 4.1, heavy: 2.0,
    alt: 'standing side by side on a white hearth: the moon in dark stained poplar, the Golden Gate Bridge, and Big Ben, each engraved on a plaque of its own.',
    also: ['moon', 'golden-gate-bridge', 'big-ben-plaque', 'catalina'],
  },
  'custom-coaster': {
    title: ['Custom', 'wood coaster'],
    lines: [{ from: 0.46, to: 1.02, words: ['The drawing on the', ['fridge.']] }, { from: 1.3, to: 1.84, words: ['The name on your', ['door.']], night: true }, { from: 2.12, to: 2.66, words: ['The day you said', ['yes.']], night: true }, { from: 2.94, to: 3.48, words: ['The lake, every', ['summer.']], night: true }, { from: 3.94, to: 99, words: ['Now, your', ['turn.']] }],
    drawn: [[0.3, 0.84], [1.2, 1.56], [1.95, 2.38], [2.8, 3.18]], end: 4.3, heavy: 2.0,
    alt: 'leaning on a mug on a kitchen table: a round pine coaster engraved with a child’s drawing of a house and a family, beside the same drawing in crayon.',
    also: ['landmarks-of-aviation', 'np-coasters', 'animal-plaque', 'moon'],
  },
  'walden-plaque': {
    title: ['Walden', 'Plaque'],
    lines: [{ from: 0.5, to: 1.02, words: ['Go to the', ['woods.']] }, { from: 1.1, to: 1.6, words: ['One chair for', ['solitude.']] }, { from: 1.76, to: 2.34, words: ['Two for', ['friendship.']] }, { from: 2.52, to: 3.1, words: ['Three for', ['society.']], night: true }, { from: 3.7, to: 99, words: ['Keep one for', ['yourself.']] }],
    drawn: [[0.4, 1.32], [1.7, 2.1], [2.44, 2.86]], end: 4.05, heavy: 1.3, computer: true,
    alt: 'standing on the rush seat of a plain wooden chair in the morning sun: a line from Walden over a row of small pines, engraved in poplar.',
    also: ['ex-libris-bookmark', 'jane-austen-bookmark', 'celtic-cross', 'dragon-coin'],
  },
  'ship-plaque': {
    title: ['The Swan Ship', 'Plaque'],
    lines: [{ from: 0.48, to: 1.1, words: ['You’d take her for a', ['swan.']] }, { from: 1.2, to: 1.74, words: ['Until the mist', ['lifts.']] }, { from: 1.84, to: 2.38, words: ['Then she is all', ['sail.']] }, { from: 2.6, to: 3.24, words: ['West, until the sea runs', ['out.']] }, { from: 3.7, to: 99, words: ['For whoever looks out to', ['sea.']] }],
    drawn: [[0.4, 0.98], [1.6, 2.15], [2.5, 2.86]], end: 4.05, heavy: 1.7, computer: true,
    alt: 'standing on the sill of an open window by a misty sea, with a spyglass and a white feather: a tall ship with a swan’s neck for a prow, engraved in poplar.',
    also: ['ship', 'walden-plaque', 'historia-bookmark', 'golden-gate-bridge'],
  },
  'round-door-plaque': {
    title: ['A Home in', 'the Ground'],
    lines: [{ from: 0.54, to: 1.12, words: ['The gate is', ['open.']], night: true }, { from: 1.22, to: 1.8, words: ['Mind the', ['roses.']], night: true }, { from: 1.94, to: 2.54, words: ['Somebody’s put the kettle', ['on.']], night: true }, { from: 2.7, to: 3.26, words: ['Come in, sit', ['down.']], night: true }, { from: 3.7, to: 99, words: ['You’re', ['home.']] }],
    drawn: [[0.62, 1.42], [2.02, 2.5], [2.76, 3.14]], end: 4.05, heavy: 1.7, computer: true,
    alt: 'on the shelf over a hearth beside a jug of foxgloves and roses, in the last sun through a round window: a round door in a grassy hill, with an old oak, a garden gate and lanterns, engraved in poplar.',
    also: ['walden-plaque', 'lamp-post-bookmark', 'rose-on-cross', 'custom-coaster'],
  },
  'winter-sky-coaster-set': {
    title: ['Winter Sky', 'Coasters'],
    lines: [{ from: 0.40, to: 0.98, words: ['Look up in', ['winter.']], night: true }, { from: 1.08, to: 1.62, words: ['Eight stars make a', ['hunter.']], night: true }, { from: 1.74, to: 2.32, words: ['Step aside, and he’s', ['gone.']], night: true }, { from: 2.48, to: 3.04, words: ['The sisters keep', ['together.']], night: true }, { from: 3.68, to: 99, words: ['A sky to put your cup', ['on.']] }],
    drawn: [[0.46, 1.1], [1.74, 1.95], [2.44, 2.9]], end: 4.1, heavy: 1.7, computer: true,
    alt: 'on a snowy porch table under the stars, beside a mug of cocoa: four round wooden coasters engraved with Orion, Cassiopeia, the Big Dipper and the Pleiades.',
    also: ['moon', 'slate-winter-sky-coasters', 'np-coasters', 'walden-plaque'],
  },
  'slate-winter-sky-coasters': {
    title: ['Winter Sky', 'Slate'],
    lines: [{ from: 0.36, to: 0.92, words: ['Stay a little', ['longer.']], night: true }, { from: 1.02, to: 1.50, words: ['One star stays', ['put.']], night: true }, { from: 1.60, to: 2.16, words: ['All the others draw', ['rings.']], night: true }, { from: 2.28, to: 2.88, words: ['Until it gets', ['light.']], night: true }, { from: 3.46, to: 99, words: ['And then there’s', ['coffee.']] }],
    drawn: [[0.36, 0.7], [1.02, 2.1], [2.28, 2.78], [3.41, 3.44]], end: 3.95, heavy: 1.7, computer: true,
    alt: 'on stone steps by candlelight, under the Big Dipper: four slate coasters engraved with Orion, Cassiopeia, the Big Dipper and the Pleiades, and a glass of mulled wine.',
    also: ['winter-sky-coaster-set', 'slate-monogram-coasters', 'moon', 'stone-steel-and-sky'],
  },
  'slate-monogram-coasters': {
    title: ['Monogram', 'Slate'],
    lines: [{ from: 0.40, to: 0.92, words: ['Slate opens like a', ['book.']] }, { from: 1.04, to: 1.50, words: ['No two edges are', ['alike.']] }, { from: 1.66, to: 2.12, words: ['A wreath, and one', ['letter.']] }, { from: 2.22, to: 2.84, words: ['Which one is', ['yours?']], hold: 3.2 }, { from: 3.46, to: 99, words: ['Four places, one', ['name.']] }],
    drawn: [[0.34, 0.86], [1.00, 1.36], [1.58, 2.10], [3.41, 3.44]], end: 3.95, heavy: 1.9, computer: true,
    alt: 'on a linen table in a garden, against a jug of laurel, with lemons and a glass of lemonade: four slate coasters engraved with a letter H in a laurel wreath.',
    also: ['slate-winter-sky-coasters', 'custom-coaster', 'round-door-plaque', 'celtic-cross'],
  },
  'christmas-coin-2026': {
    title: ['Christmas', '2026'],
    lines: [{ from: 0.44, to: 1.10, words: ['The star goes on', ['last.']] }, { from: 1.56, to: 2.02, words: ['On the back, your', ['name.']] }, { from: 2.26, to: 2.64, words: ['Then it’s put', ['away.']] }, { from: 2.90, to: 3.26, words: ['And next year,', ['found.']] }, { from: 3.52, to: 99, words: ['One Christmas, to', ['keep.']] }],
    drawn: [[0.36, 0.84], [1.24, 1.92], [2.12, 2.55], [2.78, 3.05], [3.47, 3.50]], end: 3.9, heavy: 1.9, computer: true,
    alt: 'leaning on an open box of glass balls in front of a small lit tree and a window on a snowy night: a two inch poplar coin engraved with a star, the word Christmas and MMXXVI.',
    also: ['dragon-coin', 'christmas-carol-bookmark', 'winter-sky-coaster-set', 'round-door-plaque'],
  },
  'dragon-coin': {
    title: ['Book Dragon', 'coin'],
    lines: [{ from: 0.46, to: 0.98, words: ['Somebody’s still', ['up.']], night: true }, { from: 1.16, to: 1.62, words: ['Some dragons keep', ['gold.']], night: true }, { from: 1.76, to: 2.28, words: ['This one keeps', ['books.']], night: true }, { from: 2.52, to: 3.0, words: ['One more', ['chapter.']], night: true }, { from: 3.42, to: 99, words: ['Up all night', ['again.']] }],
    drawn: [[0.3, 0.72], [1.1, 1.36], [1.7, 1.9], [2.36, 2.8], [3.1, 3.6]], end: 3.85, heavy: 1.9,
    alt: 'standing in the gutter of an open book under a reading lamp: a two inch poplar coin engraved with a round, friendly dragon sitting down.',
    also: ['adventurers-bookmark', 'ex-libris-bookmark', 'custom-coaster', 'moon'],
  },
  'celtic-cross': {
    title: ['Celtic cross', 'cutting board'],
    lines: [{ from: 0.42, to: 1.0, words: ['Put a finger on the', ['line.']] }, { from: 1.16, to: 1.62, words: ['Over, and', ['under.']] }, { from: 1.78, to: 2.36, words: ['Out, and back', ['again.']] }, { from: 2.62, to: 3.12, words: ['It never', ['ends.']] }, { from: 3.5, to: 99, words: ['All the way', ['home.']] }],
    drawn: [[0.3, 0.82], [1.1, 1.42], [1.7, 1.86], [2.2, 2.3], [2.56, 3.0]], end: 3.95, heavy: 1.42, film: true,
    alt: 'leaning on a whitewashed wall beside a jug of ivy: a hardwood cutting board engraved from edge to edge with a Celtic cross, its knotwork, ivy, oak leaves and acorns.',
    also: ['ship', 'rose-on-cross', 'dove', 'custom-coaster'],
  },
  ship: {
    title: ['Cutting board', 'with ship'],
    lines: [{ from: 0.42, to: 0.96, words: ['There’s weather', ['coming.']] }, { from: 1.12, to: 1.62, words: ['The whole board', ['rolls.']], night: true }, { from: 1.76, to: 2.24, words: ['She’s seen', ['worse.']], night: true }, { from: 2.42, to: 2.96, words: ['And then it’s', ['calm.']], night: true }, { from: 3.42, to: 99, words: ['All hands to', ['supper.']] }],
    drawn: [[0.3, 0.8], [1.05, 1.42], [1.7, 2.0], [2.34, 2.66]], end: 3.92, heavy: 2.0,
    alt: 'lying on a dark kitchen table by candlelight, with a chef’s knife beside it and rain on the window: an acacia cutting board with a sailing ship engraved over all of it.',
    also: ['celtic-cross', 'custom-coaster', 'catalina', 'np-coasters'],
  },
  'landmarks-of-aviation': {
    title: ['Landmarks', 'of Aviation'],
    lines: [{ from: 0.44, to: 1.0, words: ['First, twelve', ['seconds.']] }, { from: 1.4, to: 2.0, words: ['Then, across the', ['ocean.']], night: true }, { from: 2.08, to: 2.5, words: ['Faster than', ['sound.']], night: true }, { from: 2.62, to: 3.04, words: ['And once,', ['together.']], night: true }, { from: 3.84, to: 99, words: ['Cleared to', ['land.']] }],
    drawn: [[0.3, 0.74], [1.2, 1.4], [1.85, 1.92], [2.1, 2.16], [2.64, 2.78]], end: 4.24, heavy: 2.0,
    alt: 'lying beside a glass of water in the window of a control tower, over a sea of cloud at sunset: the Wright Flyer, Concorde and the 747-400, engraved on round pine coasters.',
    also: ['np-coasters', 'custom-coaster', 'train', 'moon'],
  },
  'np-coasters': {
    title: ['National Parks', 'Coasters'],
    lines: [{ from: 0.42, to: 1.02, words: ['Up before the', ['sun.']] }, { from: 1.96, to: 2.44, words: ['The canyon by', ['noon.']] }, { from: 2.78, to: 3.3, words: ['In camp by', ['dark.']], night: true }, { from: 3.6, to: 4.18, words: ['Old Faithful, on', ['time.']], hold: 2 }, { from: 4.44, to: 99, words: ['Your coffee’s still', ['warm.']] }],
    drawn: [[0.3, 0.86], [1.15, 1.5], [1.86, 2.3], [2.7, 3.16], [3.54, 3.94]], end: 4.62, heavy: 2.62,
    alt: 'leaning on a porch above Zion’s valley at sunrise, beside a mug of coffee: Zion, the Grand Canyon and Yellowstone, engraved on round wooden coasters, with the fourth one under the mug.',
    also: ['landmarks-of-aviation', 'custom-coaster', 'golden-gate-bridge', 'moon'],
  },
  'rose-on-cross': {
    title: ['Cross with', 'John 14:27'],
    lines: [{ from: 0.42, to: 0.94, words: ['Old wood, and one', ['rose.']] }, { from: 1.4, to: 1.98, words: ['Some nights are', ['long.']], night: true }, { from: 2.24, to: 2.9, words: ['And then,', ['morning.']], night: true }, { from: 3.5, to: 99, words: ['Peace, left with', ['you.']] }],
    drawn: [[0.3, 0.72], [1.2, 1.74], [2.16, 2.56]], end: 4.0, heavy: 2.5,
    alt: 'standing on a white shelf among cedar branches: an old wooden cross with a rose where its timbers meet, over the words of John 14:27, engraved in pale pine.',
    also: ['dove', 'celtic-cross', 'moon', 'golden-gate-bridge'],
  },
};

/**
 * How far has to be scrolled, in screens, to reach each place in the story. A line to read gets most of a screen, the
 * ground between two of them less.
 */
const paced = ({ lines, end }: Told): Story['scroll'] => {
  const at: Story['scroll'] = [[0, 0]];
  let screens = 0, place = 0;
  const go = (to: number, by: number) => { screens += by; place = to; at.push([Math.round(screens * 100) / 100, to]); };
  for (const { from, to } of lines) {
    go(from, Math.max(0.12, (from - place) * (place ? 0.75 : 0.9)));
    go(Math.min(to, end), Math.max(0.75, Math.min(to, end) - from));
  }
  return at;
};

const closes = (t: Told) => t.lines[t.lines.length - 1].from - 0.05, elsewhere = (t: Told) => t.drawn[t.drawn.length - 1][0] >= closes(t);

export const tell = (t: Told): Story => ({
  lines: t.lines.map(({ from, to, words, hold, night }) => ({ from, to, words, hold: to > t.end ? 0 : hold ?? 1.6, on: night ? 'bench' : 'paper', high: to < t.end })),
  scroll: paced(t),
  pictures: [...t.drawn.map(([from]) => from), ...(elsewhere(t) ? [] : [closes(t)])],
  heavy: t.heavy,
});

/**
 * What the words over a drawn picture stand on: the page's own colour, which the stylesheet lays over it, or the night's,
 * which is in the picture. Nothing, where nothing is said over it.
 */
export const under = (t: Told, i: number): 'paper' | 'night' | undefined => {
  const [from] = t.drawn[i], to = t.drawn[i + 1]?.[0] ?? (elsewhere(t) ? 99 : closes(t));
  const line = t.lines.find((l) => l.from < to - 0.05 && l.to > from + 0.05);
  return line && (line.night ? 'night' : 'paper');
};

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
  'stone-steel-and-sky': 'The same moon with the Golden Gate and Big Ben, a set of three.',
  'big-ben-plaque': 'Every tier of the tower, and both of its clocks.',
  'golden-gate-bridge': 'The bridge, the bay and the hills, in golden poplar.',
  catalina: 'Avalon Bay with its boats, its palms and the pavilion.',
  train: 'A steam engine with every bolt and pipe drawn in.',
  dove: 'A dove in deep relief, with a line from Psalm 46.',
  'rose-on-cross': 'A cross, a rose, and the words of John 14:27.',
  'animal-plaque': 'Your own animal, from a photograph you send.',
  'np-coasters': 'Yosemite, Yellowstone, the Grand Canyon and Zion.',
  'landmarks-of-aviation': 'The Wright Flyer, Concorde and the 747, under your coffee.',
  'custom-coaster': 'Four coasters with a design of your own.',
  'celtic-cross': 'One endless knot, on a board for the kitchen.',
  'ship-plaque': 'A tall ship with a swan’s neck for a prow, under full sail.',
  'round-door-plaque': 'A round door in a hill, with smoke from the chimney.',
  'christmas-coin-2026': 'A star, the year in Roman numerals, and your family’s name on the back if you like.',
  'slate-monogram-coasters': 'Your initial in a laurel wreath, on four pieces of slate split by hand.',
  'slate-winter-sky-coasters': 'The same four constellations, pale on dark stone.',
  'winter-sky-coaster-set': 'Orion, Cassiopeia, the Big Dipper and the Pleiades, one to a cup.',
  'walden-plaque': 'Thoreau’s reason for going to the woods, over a row of small pines.',
};
