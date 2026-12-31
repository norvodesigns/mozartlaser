// The words beside the button on a piece's own page: what it is, what it is made of, and what to know before ordering.
// They stand in for the shop's own description there, and state nothing the shop's listing doesn't. A size is on the
// material line and nowhere else.

const WOOD = 'Engraved in a one-person studio in California, then sanded, sealed and finished by hand';
const SLATE = 'Engraved and finished by hand in a one-person studio in California';
const PROOF = 'We email you a proof before anything is cut';

export const COPY: Record<string, { text: string; facts: string[] }> = {
  'wanderer-bookmark': {
    text: 'A full moon over a ridge of mountains, a lake below, and one line of verse: “Not all those who wander are lost.” It is engraved into natural poplar, then sanded and finished by hand, so the wood is smooth where your thumb rests. The cord tassel finds the page for you.',
    facts: ['Natural poplar, thin enough to close a book on', 'Cord tassel', 'The grain is different in every one', WOOD],
  },
  'historia-bookmark': {
    text: 'A map of the ancient Mediterranean, with its harbours, its ships and the Library of Alexandria, under the Greek word Ιστορία. A timeline runs along the lower edge. The lines are cut deep enough into natural poplar to feel, and a blue tassel hangs from the end.',
    facts: ['Cities, ships and landmarks of the classical world', 'A timeline along the edge', 'Blue tassel', WOOD],
  },
  'lamp-post-bookmark': {
    text: 'An old lamp-post in a snowy wood, with fir trees close around it and the snow still falling. The poplar is stained, and only the glass of the lantern is left bare, so the light you see is the wood itself. Each one is made to order.',
    facts: ['Stained natural poplar', 'Made to order, one at a time', 'The grain is different in every one', WOOD],
  },
  'leaf-bookmark': {
    text: 'One large leaf, cut right through the bookmark, with smaller leaves engraved around it. Lay it on a page and the paper shows through. It is natural poplar, thin enough to close a book on, and finished by hand.',
    facts: ['A leaf cut through the wood, not only drawn on it', 'Natural poplar', WOOD],
  },
  'rune-name-bookmark': {
    text: 'A name in the runes of Old English, the letters that were carved into stone and wood in England more than a thousand years ago, with the same name set small beside it in plain letters. It is engraved into stained poplar for one reader. The name in the pictures is an example.',
    facts: ['Any name, in runes and in plain letters', PROOF, WOOD],
  },
  'ex-libris-bookmark': {
    text: 'Ex libris means “from the library of”. Readers have marked their books with those words for centuries, on small printed plates inside the cover. This one is engraved into natural poplar, with the owner’s name set large in a classical serif. The name in the pictures is an example.',
    facts: ['Any name, laid out like a bookplate', PROOF, WOOD],
  },
  'christmas-carol-bookmark': {
    text: '“I will honour Christmas in my heart, and try to keep it all the year.” Dickens wrote that promise in 1843. It runs the length of a natural poplar bookmark in a quiet italic, signed and dated beneath. A small gift that goes inside another one.',
    facts: ['Dickens, A Christmas Carol, 1843', 'Natural poplar, made to order', 'The grain is different in every one', WOOD],
  },
  'jane-austen-bookmark': {
    text: 'Jane Austen on good books, which she always found too short, in a frame of roses and books. The line is engraved into natural poplar, then stained, sealed and finished by hand. It is for somebody who reads her again every few years.',
    facts: ['Natural poplar, stained and sealed', 'Thin enough to close a book on', WOOD],
  },
  'tolkien-bookmark': {
    text: 'A quill in its ink pot under a full moon, with a line from The Lord of the Rings below. The wood is stained dark and the drawing darker still. It is for long books, and for the people who go back to them.',
    facts: ['Stained and sealed by hand', 'Thin enough to close a book on', 'The grain is different in every one', WOOD],
  },
  moon: {
    text: 'The surface of the moon in relief, its craters and ridges cut to different depths in natural poplar. The light in the room does the rest: the same plaque looks one way in the morning and another by lamplight. Each one is made on its own.',
    facts: ['Real depth, which you can feel with a finger', 'Natural poplar, with the grain showing through', WOOD],
  },
  'golden-gate-bridge': {
    text: 'The Golden Gate Bridge, with the bay and the hills behind it. The towers and cables are engraved, and the grain of the poplar carries on through the sky and the water. It comes ready for the wall, from a workbench in the same state.',
    facts: ['Natural poplar, with the grain showing through', 'Ready for the wall', WOOD],
  },
  catalina: {
    text: 'Avalon Bay on Catalina Island, with the boats at their moorings, the palms along the shore and the round casino at the end of the harbour. It is engraved into natural poplar and finished by hand, for anyone who has come in on the ferry and would like to keep the view.',
    facts: ['Natural poplar, with the grain showing through', 'Ready for the wall', WOOD],
  },
  'big-ben-plaque': {
    text: 'The clock tower at Westminster, seen from below, with every tier drawn up to the spire and both dials at two o’clock. The poplar is left pale, so its grain runs up through the stone. No two of these plaques have the same.',
    facts: ['Natural poplar, with the grain showing through', 'The grain is different in every one', WOOD],
  },
  train: {
    text: 'Steam engine 482, with its pipes, rods and rivets all in place. The drawing is exact. The poplar around it has a grain of its own, and that is what keeps it warm. It suits a desk, a workshop or a room with a few old things in it.',
    facts: ['Natural poplar, with the grain showing through', 'The grain is different in every one', WOOD],
  },
  dove: {
    text: 'A dove in flight, cut in deep relief under the words of Psalm 46:5: “God is within her, she will not fall.” Roses and swallows frame it. It is engraved into pale natural pine and finished by hand, to keep or to give.',
    facts: ['Natural pine, with the grain showing through', 'Ready for the wall', WOOD],
  },
  'rose-on-cross': {
    text: 'An old wooden cross with a rose where its timbers meet, over the words of John 14:27, which begin “Peace I leave with you”. It is engraved into pale natural pine and finished by hand, for a wall you pass every day.',
    facts: ['Natural pine, with the grain showing through', 'Ready for the wall', WOOD],
  },
  'animal-plaque': {
    text: 'Your own animal, engraved into natural pine from a photograph you send. A clear picture against a plain background works best. You can add a name, a date or a few words underneath. The dog in the pictures is an example.',
    facts: ['Made from your photograph', 'A name, a date or a few words, if you like', WOOD],
  },
  'stone-steel-and-sky': {
    text: 'Three plaques that belong together: the moon in relief, the Golden Gate Bridge and Big Ben. Each is engraved into natural poplar and finished on its own. Hang them as a row, or keep one and give the others.',
    facts: ['Three plaques in natural poplar', 'Less than the three bought one by one', WOOD],
  },
  'custom-coaster': {
    text: 'One coaster with a design of your own: a drawing, the name of a place, two initials and a date, a house you go back to. Send us a picture or describe it in words. We engrave it into natural pine and seal it for daily use. The designs on this page are examples.',
    facts: ['Your drawing, words or logo', 'Natural pine, sealed for daily use', 'Priced for one, so order as many as you need', WOOD],
  },
  'walden-plaque': {
    text: '“I went to the woods because I wished to live deliberately.” Thoreau’s sentence from Walden, published in 1854, set in a classical italic inside a double border, over a row of small pines. It is engraved into natural poplar and made to order, for a study, a cabin or a wall you see every morning.',
    facts: ['Thoreau, Walden, 1854', 'Natural poplar, made to order', 'The grain is different in every one', WOOD],
  },
  'ship-plaque': {
    text: 'A tall ship under full sail, with a prow that curves like a swan’s neck. The ropes, the planks and the folds of the sails are drawn in fine lines, so it reads like an old engraving you can run a finger over. Made to order in natural poplar, for a study or a corner with books.',
    facts: ['Natural poplar, made to order', 'A name, a date or a short line beneath the ship, if you like', WOOD],
  },
  'round-door-plaque': {
    text: 'A round wooden door in a grassy hill, with an old oak over it, smoke from a stone chimney and a cobbled path between foxgloves and roses. Every stone and leaf is a fine line burned into natural poplar. Made to order, for a wall by the front door.',
    facts: ['Natural poplar, made to order', 'A family name or the year you moved in, if you like', WOOD],
  },
  'winter-sky-coaster-set': {
    text: 'Orion, Cassiopeia, the Big Dipper and the Pleiades, one to a coaster and named beneath. The stars stand where they stand in the sky, plotted from astronomical data. Natural pine, sealed for a cup every day.',
    facts: ['Set of four', 'Star positions from real astronomical data', 'Natural pine, sealed for daily use', WOOD],
  },
  'slate-winter-sky-coasters': {
    text: 'Orion, Cassiopeia, the Big Dipper and the Pleiades, each inside the ring of a star chart and plotted from real star positions. On dark slate the engraving comes up pale, the way stars look away from the city. Made one stone at a time, to sit on a table for years.',
    facts: ['Set of four', 'Star positions from real astronomical data', 'Natural slate with hand-split edges', SLATE],
  },
  'slate-monogram-coasters': {
    text: 'One initial in a flowing script inside a laurel wreath, cut into natural slate, where it comes up a soft pale grey. Every tile is split from real stone, so no two edges are the same. The luxury is in the time: each set is made at the workbench one coaster after another. The letter in the pictures is an example.',
    facts: ['Set of four, with your initial', PROOF, 'Natural slate with hand-split edges', SLATE],
  },
  'christmas-coin-2026': {
    text: 'A coin of natural poplar to mark this Christmas, with a star and the word Christmas on the front and MMXXVI beneath. It comes plain, or with your family’s name on the back. It goes in the box with the ornaments and is there again next year.',
    facts: ['Natural poplar, engraved on both sides if you add a name', 'The grain is different in every one', WOOD],
  },
  'dragon-coin': {
    text: 'A round, friendly dragon on the front of a poplar coin and the words Book Dragon on the back. It is cut from the plank, sanded until the edge is soft to hold, and sealed. It sits on a desk, on a shelf or beside whatever you are reading.',
    facts: ['Natural poplar, engraved on both sides', 'A smooth, sanded edge', WOOD],
  },
  'celtic-cross': {
    text: 'A Celtic cross engraved over the whole of a hardwood cutting board, its knotwork set about with ivy, oak leaves and acorns. It is safe for food and made to be cut on, and it looks well on a shelf or against the wall in between.',
    facts: ['Hardwood, with a food-safe finish', 'For the kitchen or for the wall', WOOD],
  },
  ship: {
    text: 'A ship under sail, engraved over the whole of an acacia cutting board. Acacia has a warm, moving grain, and no two boards are alike. It is finished by hand in a food-safe finish and made to be used every day, for bread, for cheese, for supper.',
    facts: ['Natural acacia, with a food-safe finish', 'The grain is different in every board', WOOD],
  },
  'landmarks-of-aviation': {
    text: 'Three aircraft that changed how far a person could go: the Wright Flyer, the Boeing 747-400 and Concorde. Each is engraved into real pine, then sealed against water and daily wear.',
    facts: ['Set of three', 'Natural pine, sealed for daily use', 'The grain is different in every one', WOOD],
  },
  'np-coasters': {
    text: 'Yosemite, Yellowstone, the Grand Canyon and Zion, one to a coaster. Each is engraved into hardwood and sealed by hand, so it can sit on the table every day and be there for years.',
    facts: ['Set of four', 'Hardwood, with a food-safe seal', WOOD],
  },
};
