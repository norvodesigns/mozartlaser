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
  /** The most of the story that goes by in a second, where it is a film (film-plans): hurried along it looks it. */
  onwards?: number;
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

/** Pieces that are live and get a better page: the new story's name, and its folder's. It is only told at the preview address until Caleb has said yes. */
export const REDONE: Record<string, string> = { 'lamp-post-bookmark': 'lamp-post-film' };

export const TOLD: Record<string, Told> = {
  'lamp-post-film': {
    lines: [{ from: 0.5, to: 1.3, words: ['Its light is the bare', ['wood.']], night: true }, { from: 1.6, to: 2.2, words: ['One lamp, lit in the', ['snow.']], night: true }, { from: 2.5, to: 3.25, words: ['Three firs, burnt into', ['poplar.']], night: true }, { from: 3.5, to: 3.97, words: ['Stained and finished by', ['hand.']], night: true }, { from: 4.1, to: 99, words: ['For reading by', ['lamplight.']] }],
    drawn: [[0.3, 1.15], [1.5, 1.75], [2.3, 2.45], [3.3, 3.85]], end: 4.4, heavy: 0, onwards: 0.8, computer: true,
    alt: 'lying in an open book: a lit lamp-post among snowy firs, engraved in warm brown poplar.',
    also: ['christmas-carol-bookmark', 'wanderer-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'wanderer-bookmark': {
    lines: [{ from: 0.45, to: 1.08, words: ['Mountains under a full', ['moon.']] }, { from: 1.35, to: 2.3, words: ['Every ridge is a burnt', ['line.']], night: true }, { from: 3.15, to: 3.75, words: ['Poplar, sanded by', ['hand.']] }, { from: 3.95, to: 99, words: ['It keeps your', ['place.']] }],
    drawn: [[0.4, 0.9], [1.2, 2.25], [3.05, 3.45]], end: 4.4, heavy: 2.1,
    alt: 'lying in an open book: a full moon over mountains and a lake, engraved in warm brown poplar.',
    also: ['adventurers-bookmark', 'moon', 'historia-bookmark', 'dragon-coin'],
  },
  'historia-bookmark': {
    lines: [{ from: 0.5, to: 1.45, words: ['The sea the ancients', ['sailed.']] }, { from: 2.75, to: 3.6, words: ['Every city burned into', ['poplar.']], night: true }, { from: 3.95, to: 99, words: ['The old world, in your', ['hand.']] }],
    drawn: [[0.4, 1.1], [1.8, 2.1], [2.65, 3.35]], end: 4.5, heavy: 1.4,
    alt: 'lying in an open book: a map of the ancient Mediterranean with its ships and cities, engraved in golden poplar.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'ship'],
  },
  'lamp-post-bookmark': {
    lines: [{ from: 0.75, to: 1.5, words: ['One lamp, lit in the', ['snow.']], night: true }, { from: 1.55, to: 2.45, words: ['Its light is the bare', ['wood.']], night: true }, { from: 2.9, to: 3.6, words: ['Stained and finished by', ['hand.']], night: true }, { from: 3.9, to: 99, words: ['For reading by', ['lamplight.']] }],
    drawn: [[0.3, 1.0], [1.52, 2.3], [2.8, 3.25]], end: 4.4, heavy: 2.3, computer: true,
    alt: 'lying in an open book: a lit lamp-post among snowy firs, engraved in warm brown poplar.',
    also: ['christmas-carol-bookmark', 'wanderer-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'leaf-bookmark': {
    lines: [{ from: 0.45, to: 1.25, words: ['One leaf, in natural', ['poplar.']] }, { from: 1.65, to: 2.2, words: ['Cut with light, not a', ['blade.']] }, { from: 2.45, to: 3.0, words: ['Then finished by', ['hand.']] }, { from: 3.85, to: 99, words: ['And the page shows', ['through.']] }],
    drawn: [[0.4, 1.0], [1.55, 2.1], [2.35, 2.75], [3.1, 3.4]], end: 4.5, heavy: 2.1,
    alt: 'lying in an open book: a leaf cut right through the wood, with engraved leaves in the corners.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'jane-austen-bookmark', 'dragon-coin'],
  },
  'rune-name-bookmark': {
    lines: [{ from: 0.65, to: 1.4, words: ['A name, in Old English', ['runes,']], night: true }, { from: 1.45, to: 2.35, words: ['older than any printed', ['page.']], night: true }, { from: 2.85, to: 3.55, words: ['Made one at a', ['time.']], night: true }, { from: 3.95, to: 99, words: ['It could only be', ['yours.']] }],
    drawn: [[0.3, 1.35], [1.42, 2.1], [2.7, 3.2]], end: 4.4, heavy: 2.0, computer: true,
    alt: 'lying in an open book: a name in runes, with the same name in small letters beside it, engraved in warm brown poplar.',
    also: ['ex-libris-bookmark', 'adventurers-bookmark', 'dragon-coin', 'historia-bookmark'],
  },
  'ex-libris-bookmark': {
    lines: [{ from: 0.6, to: 1.25, words: ['An old custom among', ['readers.']], night: true }, { from: 1.4, to: 2.35, words: ['The owner’s name, in', ['poplar.']], night: true }, { from: 3.85, to: 99, words: ['Put', ['yours'], 'on it.'] }],
    drawn: [[0.3, 0.95], [1.32, 1.95], [2.7, 3.2]], end: 4.3, heavy: 1.9, computer: true,
    alt: 'lying in an open book: Ex Libris, from the library of Eleanor Hart, engraved in warm brown poplar.',
    also: ['rune-name-bookmark', 'jane-austen-bookmark', 'adventurers-bookmark', 'dragon-coin'],
  },
  'christmas-carol-bookmark': {
    lines: [{ from: 1.0, to: 1.9, words: ['Dickens wrote it in', ['1843.']], night: true }, { from: 2.3, to: 3.2, words: ['We set it in natural', ['poplar.']], night: true }, { from: 4.0, to: 99, words: ['And you keep it', ['all year.']] }],
    drawn: [[0.5, 1.5], [2.2, 2.8], [3.3, 3.4]], end: 4.5, heavy: 2.8, computer: true,
    alt: 'lying in an open book: a line from A Christmas Carol under a star, engraved in warm brown poplar.',
    also: ['lamp-post-bookmark', 'jane-austen-bookmark', 'ex-libris-bookmark', 'dragon-coin'],
  },
  'jane-austen-bookmark': {
    lines: [{ from: 0.45, to: 1.08, words: ['Austen, in a frame of', ['roses.']] }, { from: 1.4, to: 2.5, words: ['Her words, burned into', ['poplar.']], night: true }, { from: 3.1, to: 99, words: ['Good books end too', ['soon.']] }],
    drawn: [[0.4, 0.8], [1.25, 1.75], [2.55, 3.3]], end: 4.4, heavy: 1.8,
    alt: 'lying in an open book: a line by Jane Austen in a frame of roses and books, engraved in poplar.',
    also: ['ex-libris-bookmark', 'leaf-bookmark', 'tolkien-bookmark', 'dragon-coin'],
  },
  'tolkien-bookmark': {
    lines: [{ from: 0.65, to: 1.35, words: ['A quill, an ink pot, a', ['moon,']] }, { from: 1.42, to: 2.25, words: ['drawn into dark', ['walnut.']] }, { from: 2.8, to: 3.65, words: ['Stained and sealed by', ['hand.']], night: true }, { from: 3.98, to: 99, words: ['For a book you’ll read', ['again.']] }],
    drawn: [[0.4, 1.15], [1.4, 1.95], [2.7, 3.35]], end: 4.5, heavy: 1.6,
    alt: 'lying in an open book: a quill in its ink pot under a full moon, with a quotation below, engraved in dark brown wood.',
    also: ['adventurers-bookmark', 'wanderer-bookmark', 'dragon-coin', 'lamp-post-bookmark'],
  },
  moon: {
    title: ['Moon', 'Plaque'],
    lines: [{ from: 0.5, to: 0.98, words: ['The moon, cut into', ['poplar.']], night: true }, { from: 1.5, to: 2.2, words: ['The craters have real', ['depth.']], night: true }, { from: 2.42, to: 2.98, words: ['Run a finger over', ['them.']], night: true }, { from: 3.45, to: 99, words: ['It changes with the', ['light.']] }],
    drawn: [[0.3, 0.75], [1.1, 1.72], [2.3, 2.9]], end: 3.8, heavy: 1.7,
    alt: 'standing on a shelf: the half moon and its craters, engraved in relief in dark stained poplar.',
    also: ['stone-steel-and-sky', 'wanderer-bookmark', 'big-ben-plaque', 'golden-gate-bridge'],
  },
  'golden-gate-bridge': {
    title: ['Golden Gate', 'Bridge'],
    lines: [{ from: 0.42, to: 1.02, words: ['The Golden Gate, in', ['poplar.']], night: true }, { from: 1.34, to: 1.94, words: ['Every cable is drawn', ['in.']], night: true }, { from: 2.2, to: 2.95, words: ['The sky is the wood’s own', ['grain.']], night: true }, { from: 3.5, to: 99, words: ['Hand-finished in', ['California.']] }],
    drawn: [[0.3, 0.72], [1.1, 1.72], [2.05, 2.45]], end: 3.9, heavy: 1.35,
    alt: 'standing on a white shelf among cedar branches: the bridge, the bay and the hills of San Francisco, engraved in warm poplar.',
    also: ['stone-steel-and-sky', 'big-ben-plaque', 'catalina', 'moon'],
  },
  catalina: {
    title: ['Avalon', 'Bay'],
    lines: [{ from: 0.42, to: 1.02, words: ['Avalon Bay, in golden', ['poplar.']], night: true }, { from: 1.4, to: 2.05, words: ['Boats, palms and the', ['casino,']], night: true }, { from: 2.35, to: 3.0, words: ['all of it in fine burnt', ['line.']], night: true }, { from: 3.55, to: 99, words: ['For anyone who knows the', ['bay.']] }],
    drawn: [[0.3, 0.72], [1.15, 1.85], [2.2, 2.85]], end: 3.9, heavy: 1.8,
    alt: 'leaning on a white candle in front of a lit tree: Avalon Bay with its boats, its palms and the round casino, engraved in golden poplar.',
    also: ['golden-gate-bridge', 'ship', 'moon', 'dove'],
  },
  'big-ben-plaque': {
    title: ['Big Ben', 'Plaque'],
    lines: [{ from: 0.42, to: 1.0, words: ['Big Ben, at', ['two o’clock.']] }, { from: 1.42, to: 2.08, words: ['Drawn tier by', ['tier,']], night: true }, { from: 2.28, to: 2.92, words: ['down to the hands of the', ['clock.']], night: true }, { from: 3.5, to: 99, words: ['No two share the same', ['grain.']] }],
    drawn: [[0.3, 0.72], [1.2, 1.96], [2.18, 2.48]], end: 4.05, heavy: 2.05,
    alt: 'standing on a shelf against a gilded frame under a pine branch: the clock tower seen from below, both its dials at two o’clock, engraved in pale poplar.',
    also: ['golden-gate-bridge', 'stone-steel-and-sky', 'moon', 'train'],
  },
  train: {
    title: ['Classic', 'Train'],
    lines: [{ from: 0.42, to: 1.0, words: ['Engine 482, in natural', ['poplar.']] }, { from: 1.36, to: 1.98, words: ['Every pipe and rivet is', ['there.']], night: true }, { from: 2.3, to: 2.92, words: ['Then it is finished by', ['hand.']], night: true }, { from: 3.5, to: 99, words: ['For a desk, or a', ['workshop.']] }],
    drawn: [[0.3, 0.54], [1.2, 1.6], [2.2, 2.62]], end: 4.0, heavy: 1.8,
    alt: 'standing on a dark table in front of a lantern: steam engine 482 with every pipe and rivet, engraved in golden poplar.',
    also: ['big-ben-plaque', 'golden-gate-bridge', 'ship', 'moon'],
  },
  dove: {
    title: ['Dove', 'Plaque'],
    lines: [{ from: 0.42, to: 0.99, words: ['A dove, in pale natural', ['pine.']] }, { from: 1.12, to: 1.52, words: ['Cut feather by', ['feather.']] }, { from: 1.96, to: 2.86, words: ['With the words of Psalm', ['46.']], night: true }, { from: 3.5, to: 99, words: ['“She will not', ['fall.”']] }],
    drawn: [[0.3, 0.72], [1.2, 1.32], [1.86, 2.35]], end: 4.15, heavy: 2.35,
    alt: 'standing on a white shelf among cedar branches: a dove in flight under the words of Psalm 46:5, in a frame of roses and swallows, engraved in pale pine.',
    also: ['rose-on-cross', 'moon', 'celtic-cross', 'catalina'],
  },
  'animal-plaque': {
    title: ['Animal', 'Plaque'],
    lines: [{ from: 0.42, to: 0.94, words: ['Drawn from a', ['photograph.']] }, { from: 1.2, to: 1.86, words: ['In fine lines, on pale', ['pine.']], night: true }, { from: 2.38, to: 2.9, words: ['The look they give only', ['you.']], night: true }, { from: 3.4, to: 99, words: ['Send us a photo of', ['yours.']] }],
    drawn: [[0.3, 0.7], [1.2, 1.5], [2.2, 2.62]], end: 3.9, heavy: 1.6,
    alt: 'standing on a white shelf between cedar branches: a small dog with a shaggy face, engraved in pale pine.',
    also: ['custom-coaster', 'dove', 'moon', 'train'],
  },
  'stone-steel-and-sky': {
    title: ['Stone, Steel,', 'and Sky'],
    lines: [{ from: 0.46, to: 1.16, words: ['First the moon, in', ['relief.']], night: true }, { from: 1.58, to: 2.14, words: ['Then the Golden', ['Gate.']], night: true }, { from: 2.48, to: 2.98, words: ['And then Big', ['Ben.']], night: true }, { from: 3.2, to: 3.76, words: ['Each one finished by', ['hand.']], night: true }, { from: 4.02, to: 99, words: ['Hang all three, or give', ['one.']] }],
    drawn: [[0.3, 0.94], [1.5, 1.98], [2.42, 2.76], [3.1, 3.24]], end: 4.2, heavy: 0.5,
    alt: 'standing side by side on a white hearth: the moon in dark stained poplar, the Golden Gate Bridge, and Big Ben, each engraved on a plaque of its own.',
    also: ['moon', 'golden-gate-bridge', 'big-ben-plaque', 'catalina'],
  },
  'custom-coaster': {
    title: ['Custom', 'wood coaster'],
    lines: [{ from: 0.46, to: 1.02, words: ['It can begin as a', ['drawing.']] }, { from: 1.3, to: 1.84, words: ['Or the name of your', ['place.']], night: true }, { from: 2.12, to: 2.66, words: ['Or two initials and a', ['date.']], night: true }, { from: 2.94, to: 3.48, words: ['Or a house by the', ['lake.']], night: true }, { from: 3.94, to: 99, words: ['Tell us what', ['yours'], 'is.'] }],
    drawn: [[0.3, 0.84], [1.2, 1.56], [1.95, 2.38], [2.8, 3.18]], end: 4.3, heavy: 2.0,
    alt: 'leaning on a mug on a kitchen table: a round pine coaster engraved with a wildflower, beside the pencil drawing it was made from.',
    also: ['landmarks-of-aviation', 'np-coasters', 'animal-plaque', 'moon'],
  },
  'walden-plaque': {
    title: ['Walden', 'Plaque'],
    lines: [{ from: 0.5, to: 1.02, words: ['Thoreau kept three', ['chairs.']] }, { from: 1.1, to: 1.6, words: ['“One for', ['solitude,']] }, { from: 1.76, to: 2.34, words: ['two for', ['friendship,']] }, { from: 2.52, to: 3.1, words: ['three for', ['society.”']], night: true }, { from: 3.7, to: 99, words: ['His own words, in', ['poplar.']] }],
    drawn: [[0.4, 1.32], [1.7, 2.1], [2.44, 2.86]], end: 4.05, heavy: 1.3, computer: true,
    alt: 'standing on the rush seat of a plain wooden chair in the morning sun: a line from Walden over a row of small pines, engraved in poplar.',
    also: ['ex-libris-bookmark', 'jane-austen-bookmark', 'celtic-cross', 'dragon-coin'],
  },
  'ship-plaque': {
    title: ['The Swan Ship', 'Plaque'],
    lines: [{ from: 0.48, to: 1.1, words: ['A swan’s neck for a', ['prow.']] }, { from: 1.2, to: 1.74, words: ['Every rope is', ['drawn,']] }, { from: 1.84, to: 2.38, words: ['and every fold of the', ['sails.']] }, { from: 2.6, to: 3.24, words: ['Then it is finished by', ['hand.']] }, { from: 3.7, to: 99, words: ['For the one who loves the', ['sea.']] }],
    drawn: [[0.4, 0.98], [1.6, 2.15], [2.5, 2.86]], end: 4.05, heavy: 1.7, computer: true,
    alt: 'standing on the sill of an open window by a misty sea, with a spyglass and a white feather: a tall ship with a swan’s neck for a prow, engraved in poplar.',
    also: ['ship', 'walden-plaque', 'historia-bookmark', 'golden-gate-bridge'],
  },
  'round-door-plaque': {
    title: ['A Home in', 'the Ground'],
    lines: [{ from: 0.54, to: 1.12, words: ['A round door in a grassy', ['hill.']], night: true }, { from: 1.22, to: 1.8, words: ['An oak above, roses', ['below.']], night: true }, { from: 1.94, to: 2.54, words: ['Drawn down to the last', ['stone.']], night: true }, { from: 2.7, to: 3.26, words: ['Finished by hand, on', ['poplar.']], night: true }, { from: 3.7, to: 99, words: ['Add the year you moved', ['in.']] }],
    drawn: [[0.62, 1.42], [2.02, 2.5], [2.76, 3.14]], end: 4.05, heavy: 1.7, computer: true,
    alt: 'on the shelf over a hearth beside a jug of foxgloves and roses, in the last sun through a round window: a round door in a grassy hill, with an old oak, a garden gate and lanterns, engraved in poplar.',
    also: ['walden-plaque', 'lamp-post-bookmark', 'rose-on-cross', 'custom-coaster'],
  },
  'winter-sky-coaster-set': {
    title: ['Winter Sky', 'Coasters'],
    lines: [{ from: 0.40, to: 0.98, words: ['Four skies, on natural', ['pine.']], night: true }, { from: 1.08, to: 1.62, words: ['Every star where it', ['belongs.']], night: true }, { from: 1.74, to: 2.32, words: ['From here, they make a', ['hunter.']], night: true }, { from: 2.48, to: 3.04, words: ['The Pleiades, close', ['together.']], night: true }, { from: 3.68, to: 99, words: ['Sealed by hand, for your', ['cup.']] }],
    drawn: [[0.46, 1.1], [1.74, 1.95], [2.44, 2.9]], end: 4.1, heavy: 1.7, computer: true,
    alt: 'standing on a snowy porch table under the stars: four round pine coasters engraved with Orion, Cassiopeia, the Big Dipper and the Pleiades, and a mug on a spare one beside them.',
    also: ['moon', 'slate-winter-sky-coasters', 'np-coasters', 'walden-plaque'],
  },
  'slate-winter-sky-coasters': {
    title: ['Winter Sky', 'Slate'],
    lines: [{ from: 0.36, to: 0.92, words: ['Four winter skies, on', ['slate.']], night: true }, { from: 1.02, to: 1.50, words: ['The Dipper points to the', ['north.']], night: true }, { from: 1.60, to: 2.16, words: ['Pale stars, on dark', ['stone.']], night: true }, { from: 2.28, to: 2.88, words: ['The edges are split by', ['hand.']], night: true }, { from: 3.46, to: 99, words: ['For your table, for', ['years.']] }],
    drawn: [[0.36, 0.7], [1.02, 2.1], [2.28, 2.78], [3.41, 3.44]], end: 3.95, heavy: 1.7, computer: true,
    alt: 'standing on stone steps by candlelight, under the Big Dipper: four slate coasters engraved with Orion, Cassiopeia, the Big Dipper and the Pleiades, and a glass of mulled wine on a spare one.',
    also: ['winter-sky-coaster-set', 'slate-monogram-coasters', 'moon', 'stone-steel-and-sky'],
  },
  'slate-monogram-coasters': {
    title: ['Monogram', 'Slate'],
    lines: [{ from: 0.40, to: 0.92, words: ['Slate splits like a', ['book.']] }, { from: 1.04, to: 1.50, words: ['No two edges are', ['alike.']] }, { from: 1.66, to: 2.12, words: ['A laurel wreath, and a', ['letter.']] }, { from: 2.22, to: 2.84, words: ['Any one, from A to', ['Z.']], hold: 3.2 }, { from: 3.46, to: 99, words: ['Four places, one', ['name.']] }],
    drawn: [[0.34, 0.86], [1.00, 1.36], [1.58, 2.10], [3.41, 3.44]], end: 3.95, heavy: 1.9, computer: true,
    alt: 'on a linen table in a garden, against a jug of laurel: four slate coasters engraved with a letter H in a laurel wreath, and a glass of lemonade on a spare one.',
    also: ['slate-winter-sky-coasters', 'custom-coaster', 'round-door-plaque', 'celtic-cross'],
  },
  'christmas-coin-2026': {
    title: ['Christmas', '2026'],
    lines: [{ from: 0.44, to: 1.10, words: ['A star, in natural', ['poplar.']] }, { from: 1.56, to: 2.02, words: ['A name can go on the', ['back.']] }, { from: 2.26, to: 2.64, words: ['It’s put away in', ['January,']] }, { from: 2.90, to: 3.26, words: ['and comes out every', ['year.']] }, { from: 3.52, to: 99, words: ['One Christmas, to', ['keep.']] }],
    drawn: [[0.36, 0.84], [1.24, 1.92], [2.12, 2.55], [2.78, 3.05], [3.47, 3.50]], end: 3.9, heavy: 1.9, computer: true,
    alt: 'leaning on an open box of glass balls in front of a small lit tree and a window on a snowy night: a two inch poplar coin engraved with a star, the word Christmas and MMXXVI.',
    also: ['dragon-coin', 'christmas-carol-bookmark', 'winter-sky-coaster-set', 'round-door-plaque'],
  },
  'dragon-coin': {
    title: ['Book Dragon', 'coin'],
    lines: [{ from: 0.46, to: 0.98, words: ['Two inches of natural', ['poplar.']], night: true }, { from: 1.16, to: 1.62, words: ['A dragon, drawn line by', ['line.']], night: true }, { from: 1.76, to: 2.28, words: ['His name is on the', ['back.']], night: true }, { from: 2.52, to: 3.0, words: ['Sanded and sealed by', ['hand.']], night: true }, { from: 3.42, to: 99, words: ['For whoever reads', ['late.']] }],
    drawn: [[0.3, 0.72], [1.1, 1.36], [1.7, 1.9], [2.36, 2.8], [3.1, 3.6]], end: 3.85, heavy: 1.9,
    alt: 'standing in the gutter of an open book under a reading lamp: a two inch poplar coin engraved with a round, friendly dragon sitting down.',
    also: ['adventurers-bookmark', 'ex-libris-bookmark', 'custom-coaster', 'moon'],
  },
  'celtic-cross': {
    title: ['Celtic cross', 'cutting board'],
    lines: [{ from: 0.42, to: 1.0, words: ['A cross, from edge to', ['edge.']] }, { from: 1.16, to: 1.62, words: ['The knot goes over and', ['under,']] }, { from: 1.78, to: 2.36, words: ['with ivy, oak and', ['acorns.']] }, { from: 2.62, to: 3.12, words: ['Hardwood, finished by', ['hand.']] }, { from: 3.5, to: 99, words: ['For bread, or for the', ['wall.']] }],
    drawn: [[0.3, 0.82], [1.1, 1.42], [1.7, 1.86], [2.2, 2.3], [2.56, 3.0]], end: 3.95, heavy: 1.42, film: true,
    alt: 'leaning on a whitewashed wall beside a jug of ivy: a hardwood cutting board engraved from edge to edge with a Celtic cross, its knotwork, ivy, oak leaves and acorns.',
    also: ['ship', 'rose-on-cross', 'dove', 'custom-coaster'],
  },
  ship: {
    title: ['Cutting board', 'with ship'],
    lines: [{ from: 0.42, to: 0.96, words: ['A board of natural', ['acacia.']] }, { from: 1.12, to: 1.62, words: ['The grain runs like a', ['sea.']], night: true }, { from: 1.76, to: 2.24, words: ['No two boards are', ['alike.']], night: true }, { from: 2.42, to: 2.96, words: ['Safe for food, finished by', ['hand.']], night: true }, { from: 3.42, to: 99, words: ['Made to be used every', ['day.']] }],
    drawn: [[0.3, 0.8], [1.05, 1.42], [1.7, 2.0], [2.34, 2.66]], end: 3.92, heavy: 2.0,
    alt: 'lying on a dark kitchen table by candlelight, with a chef’s knife beside it and rain on the window: an acacia cutting board with a sailing ship engraved over all of it.',
    also: ['celtic-cross', 'custom-coaster', 'catalina', 'np-coasters'],
  },
  'landmarks-of-aviation': {
    title: ['Landmarks', 'of Aviation'],
    lines: [{ from: 0.44, to: 1.0, words: ['The Wright Flyer, of', ['1903.']] }, { from: 1.4, to: 2.0, words: ['The 747, across every', ['ocean.']], night: true }, { from: 2.08, to: 2.5, words: ['Concorde, faster than', ['sound.']], night: true }, { from: 2.62, to: 3.04, words: ['All three, in real', ['pine.']], night: true }, { from: 3.84, to: 99, words: ['Sealed by hand, for your', ['glass.']] }],
    drawn: [[0.3, 0.74], [1.2, 1.4], [1.85, 1.92], [2.1, 2.16], [2.64, 2.78]], end: 4.24, heavy: 2.0,
    alt: 'lying in the window of a control tower, over a sea of cloud at sunset: the Wright Flyer, Concorde and the 747-400, engraved on round pine coasters, with a glass of water on a spare one.',
    also: ['np-coasters', 'custom-coaster', 'train', 'moon'],
  },
  'np-coasters': {
    title: ['National Parks', 'Coasters'],
    lines: [{ from: 0.42, to: 1.02, words: ['Zion, before', ['sunrise.']] }, { from: 1.96, to: 2.44, words: ['The Grand Canyon, at', ['noon.']] }, { from: 2.78, to: 3.3, words: ['Yosemite, after', ['dark.']], night: true }, { from: 3.6, to: 4.18, words: ['Yellowstone, in the', ['morning.']], hold: 2 }, { from: 4.44, to: 99, words: ['Four parks, sealed by', ['hand.']] }],
    drawn: [[0.3, 0.86], [1.15, 1.5], [1.86, 2.3], [2.7, 3.16], [3.54, 3.94]], end: 4.62, heavy: 2.62,
    alt: 'leaning in a row on a porch step above Zion’s valley at sunrise: Yosemite, Yellowstone, the Grand Canyon and Zion, engraved on round wooden coasters, with a mug of coffee on a spare one beside them.',
    also: ['landmarks-of-aviation', 'custom-coaster', 'golden-gate-bridge', 'moon'],
  },
  'rose-on-cross': {
    title: ['Cross with', 'John 14:27'],
    lines: [{ from: 0.42, to: 0.94, words: ['An old cross, and one', ['rose.']] }, { from: 1.4, to: 1.98, words: ['Cut into natural', ['pine.']], night: true }, { from: 2.24, to: 2.9, words: ['Sanded and sealed by', ['hand.']], night: true }, { from: 3.5, to: 99, words: ['“Peace I leave with', ['you.”']] }],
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
  heavy: t.heavy, onwards: t.onwards,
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

/** What each piece that is suggested is, in one line. */
export const WHY: Record<string, string> = {
  'adventurers-bookmark': 'A mountain, its contour lines and a compass, in natural poplar.',
  'wanderer-bookmark': 'Mountains and a lake under a full moon, in natural poplar.',
  'historia-bookmark': 'The ancient Mediterranean, mapped with its ships and cities.',
  'lamp-post-bookmark': 'A lamp-post in the snow, its light left as bare wood.',
  'leaf-bookmark': 'A leaf cut right through the wood, so the page shows behind it.',
  'rune-name-bookmark': 'A name in Old English runes, made for one reader.',
  'ex-libris-bookmark': 'A bookplate in poplar, with the owner’s name on it.',
  'christmas-carol-bookmark': 'Dickens’ promise to keep Christmas all the year.',
  'jane-austen-bookmark': 'Jane Austen on good books, in a frame of roses.',
  'tolkien-bookmark': 'A quill, an ink pot and a moon, in dark stained wood.',
  'dragon-coin': 'Two inches of sanded poplar, to sit beside your book.',
  moon: 'The craters of the moon in relief, which you can feel.',
  ship: 'A ship under full sail, on an acacia board for the kitchen.',
  'stone-steel-and-sky': 'The moon, the Golden Gate and Big Ben, as a set of three.',
  'big-ben-plaque': 'The clock tower, tier by tier, in pale poplar.',
  'golden-gate-bridge': 'The bridge, the bay and the hills, in golden poplar.',
  catalina: 'Avalon Bay with its boats, its palms and the casino.',
  train: 'A steam engine with every pipe and rivet drawn.',
  dove: 'A dove in deep relief, with a line from Psalm 46.',
  'rose-on-cross': 'A cross, a rose and the words of John 14:27.',
  'animal-plaque': 'Your own animal, engraved from a photograph you send.',
  'np-coasters': 'Yosemite, Yellowstone, the Grand Canyon and Zion.',
  'landmarks-of-aviation': 'The Wright Flyer, the 747 and Concorde, in sealed pine.',
  'custom-coaster': 'One coaster with a design of your own.',
  'celtic-cross': 'Knotwork from edge to edge, on a hardwood board.',
  'ship-plaque': 'A tall ship with a swan’s neck for a prow.',
  'round-door-plaque': 'A round door in a hill, with smoke from the chimney.',
  'christmas-coin-2026': 'A star and the year, with your name on the back if you like.',
  'slate-monogram-coasters': 'Your initial in a laurel wreath, on four pieces of slate.',
  'slate-winter-sky-coasters': 'Four winter constellations, pale on dark slate.',
  'winter-sky-coaster-set': 'Orion, Cassiopeia, the Big Dipper and the Pleiades, in pine.',
  'walden-plaque': 'Thoreau’s reason for going to the woods, over small pines.',
};
