// The booking module's manager portal is the CMS: a business adds a product
// there and it appears here through the public catalogue API. This module
// fetches that API and falls back to the hand-checked static list below when
// the API is unreachable or returns nothing, so the storefront never goes
// blank because of a network hiccup or an empty catalogue.

import { imageSize } from './image-sizes';

export type Wood = 'acacia' | 'poplar' | 'pine';

/** A single gallery image with the real dimensions Next/Image needs. */
export type ProductImage = {
  src: string;
  width: number;
  height: number;
  /** What the photograph shows, where the manager portal says. */
  alt?: string | null;
};

export type Product = {
  /** URL segment: /products/<slug> */
  slug: string;
  name: string;
  category: string;
  price: number;
  /** Struck-through original price, where the piece is on sale. */
  compareAtPrice: number | null;
  /** Stripe Price id. Null means checkout charges `price` itself. */
  stripePriceId: string | null;
  /** Line-item name sent to Stripe — kept as the old site sent it. */
  checkoutName: string;
  /** Swatch colour. Null where the real wood is outside the system's three. */
  wood: Wood | null;
  /** Material line: material · dimension · finish */
  material: string;
  description: string;
  bullets: string[];
  /** Ordered front → side → back → in-use → display. First is the hero shot. */
  images: ProductImage[];
  /** Made to order through the custom flow rather than added to the cart. */
  custom: boolean;
  /** Price to personalise this piece, set per product in Norvo. Falls back to
   *  `personalizePrices` in lib/custom.ts, then PERSONALIZE_FALLBACK. */
  personalizePrice?: number | null;
};

type StaticProduct = Omit<Product, 'images'> & { images: string[] };

const staticCatalogue: StaticProduct[] = [
  {
    "slug": "adventurers-bookmark",
    "name": "Adventurer's Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Adventurer's Bookmark",
    "wood": "poplar",
    "material": "poplar · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "Mountain contours and a compass design laser-cut from natural poplar and finished by hand. The kind of bookmark you don't lose because you actually want to keep it. Rich dark grain makes the engraving stand out.",
    "bullets": [
      "Natural poplar — rich dark grain",
      "Mountain contours and compass design",
      "Perfect gift for readers and adventurers"
    ],
    "images": [
      "/products/adventurers-bookmark/front-view.png",
      "/products/adventurers-bookmark/display.jpg",
      "/products/adventurers-bookmark/held-view.png"
    ],
    "custom": false
  },
  {
    "slug": "catalina",
    "name": "Avalon Bay, Catalina Island Plaque",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Avalon Bay, Catalina Island Laser Engraved Plaque",
    "wood": "poplar",
    "material": "poplar wood · Hand-finished · Wall-ready",
    "description": "The tranquil beauty of Catalina Island's Avalon Bay, marked into natural poplar. Rolling hills, the iconic waterside pavilion, swaying palms — every detail of this coastal scene engraved and finished by hand. A natural gift for anyone with a connection to California's coast.",
    "bullets": [
      "Avalon Bay scene — pavilion, palms, and rolling hills",
      "Natural poplar grain visible through the engraving",
      "Hand-finished in California — wall-ready"
    ],
    "images": [
      "/products/catalina/front-view.png",
      "/products/catalina/side-view.jpg",
      "/products/catalina/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "big-ben-plaque",
    "name": "Big Ben Plaque",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Big Ben Plaque",
    "wood": "poplar",
    "material": "Poplar wood · Hand-finished · ~8x10 in",
    "description": "A detailed engraving of Big Ben in natural poplar, finished by hand. The grain gives each piece its own variation — it doesn't look mass-produced, because it's not. Classic without being boring.",
    "bullets": [
      "Detailed Big Ben — every tier rendered",
      "Natural poplar grain makes each piece unique",
      "Classic, timeless gift — no explanation needed"
    ],
    "images": [
      "/products/big-ben-plaque/front-view.png",
      "/products/big-ben-plaque/side-view.jpg",
      "/products/big-ben-plaque/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "dragon-coin",
    "name": "Book Dragon Coin",
    "category": "Coins",
    "price": 6,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Dragon Coin",
    "wood": "poplar",
    "material": "Poplar Wood · 2\" diameter · Double-sided",
    "description": "Laser-engraved into natural poplar with a friendly dragon on the front and Book Dragon on the reverse, then cut from the plank, sanded and sealed by hand. The laser-cut edges are smooth and soft to hold. A small handmade companion for your desk, your shelf, or the books beside it.",
    "bullets": [
      "Dragon engraving front — Book Dragon reverse",
      "Laser-cut edges — buttery smooth finish",
      "For bookish people, desks, and shelves"
    ],
    "images": [
      "/products/dragon-coin/front-view.png",
      "/products/dragon-coin/back-view.png",
      "/products/dragon-coin/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "celtic-cross",
    "name": "Celtic Cross Cutting Board",
    "category": "Cutting boards",
    "price": 60,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Laser Engraved Celtic Cross Wooden Cutting Board",
    "wood": null,
    "material": "Hardwood · Food-safe · ~12x9 in",
    "description": "A detailed Celtic cross laser-engraved across a full hardwood cutting board. Intricate knotwork, engraved and finished by hand — at home as an everyday kitchen board or as a display piece.",
    "bullets": [
      "Full-surface Celtic knotwork — precisely engraved",
      "Food-safe hardwood — works as a real cutting board",
      "Striking as wall decor or shelf display"
    ],
    "images": [
      "/products/celtic-cross/front-view.png",
      "/products/celtic-cross/side-view.png",
      "/products/celtic-cross/display.mp4"
    ],
    "custom": false
  },
  {
    "slug": "rose-on-cross",
    "name": "Cross Design with John 14:27",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Cross Design with John 14:27",
    "wood": "pine",
    "material": "Pine wood · Hand-finished · Wall-ready",
    "description": "An ornate wooden cross with a rose wrapping around it and John 14:27 engraved beneath. Cut and engraved in natural pine and finished by hand — the kind of piece that carries meaning every time you see it.",
    "bullets": [
      "Ornate cross with rose design and John 14:27",
      "Precision laser engraving on natural pine wood",
      "Hand-finished in California — wall-ready"
    ],
    "images": [
      "/products/rose-on-cross/front-view.png",
      "/products/rose-on-cross/side-view.jpg",
      "/products/rose-on-cross/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "animal-plaque",
    "name": "Custom Animal Plaque",
    "category": "Plaques",
    "price": 29,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Custom Animal Plaque",
    "wood": "pine",
    "material": "Pine wood · Hand-finished · Custom engraved",
    "description": "Upload a photo of your pet and we'll engrave it into natural pine and finish it by hand. Use a clear, distinct picture with your pet against a plain background for best results. Want your pet's name underneath or any other additions? Describe your design in the \"Requested Changes\" box when customizing.",
    "bullets": [
      "Your pet's photo engraved with precision on pine wood",
      "Add a name, date, or custom text — just describe it",
      "Hand-finished in California — a truly one-of-a-kind piece"
    ],
    "images": [
      "/products/animal-plaque/front-view.png",
      "/products/animal-plaque/side-view.jpg",
      "/products/animal-plaque/display.jpg"
    ],
    "custom": true
  },
  {
    "slug": "custom-coaster",
    "name": "Custom Wood Coaster",
    "category": "Coasters",
    "price": 8,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Custom Wood Coaster",
    "wood": "pine",
    "material": "Pine wood · 4\" x 4\" · Fully custom",
    "description": "A fully customizable wooden coaster — bring your own logo, artwork, text, or design idea and we'll engrave it and finish it by hand. Natural pine, sealed for protection and ready for daily use. Ideal for home décor, business branding, or personalized gifts.",
    "bullets": [
      "Fully custom — your logo, text, or artwork",
      "Durable pine wood with protective seal",
      "Great for home use, branding, or gifts"
    ],
    "images": [
      "/products/blank-samples/coaster.png",
      "/products/blank-samples/1slatedesign.png"
    ],
    "custom": true
  },
  {
    "slug": "train",
    "name": "Detailed Classic Train Engraving",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Train Plaque",
    "wood": "poplar",
    "material": "Poplar wood · Hand-finished · ~8x10 in",
    "description": "This engraved train plaque has a quiet kind of presence. The locomotive is drawn with great precision — every bolt, pipe, and curve rendered clearly without feeling cluttered. The natural grain shows through the engraving just enough to give it warmth, and because each plaque is finished by hand, each one ends up a little different.",
    "bullets": [
      "Highly precise locomotive — every bolt and pipe visible",
      "Natural poplar grain adds warmth to every piece",
      "Ideal for offices, workshops, or rooms with a rustic feel"
    ],
    "images": [
      "/products/train/front-view.png",
      "/products/train/side-view.jpg",
      "/products/train/back-view.jpg",
      "/products/train/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "golden-gate-bridge",
    "name": "Golden Gate Bridge Plaque",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Golden Gate Bridge Plaque",
    "wood": "poplar",
    "material": "Poplar wood · Hand-finished · Wall-ready",
    "description": "A detailed engraving of the Golden Gate Bridge in natural poplar. The cables, towers, and surrounding landscape are captured with sharp precision, and each plaque is finished by hand in California — a piece made to hang where you will see it every day.",
    "bullets": [
      "Detailed cable and tower engraving — sharp and precise",
      "Natural poplar grain visible through the engraving",
      "Hand-finished in California — wall-ready"
    ],
    "images": [
      "/products/golden-gate-bridge/front-view.png",
      "/products/golden-gate-bridge/side-view.png",
      "/products/golden-gate-bridge/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "historia-bookmark",
    "name": "Historia Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Historia Bookmark",
    "wood": "poplar",
    "material": "poplar · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "Laser-engraved on natural poplar and finished by hand, the Historia Bookmark maps the ancient Mediterranean in fine detail — sailing ships, the Library of Alexandria, key classical cities, and the Greek word Ιστορία at the top. A subtle timeline runs along the bottom, so you hold centuries of history in your hand while you read. The engraving has real depth, the wood feels solid and warm, and a blue tassel finishes it.",
    "bullets": [
      "Detailed vintage Mediterranean map with historical landmarks",
      "Rich poplar grain with deep, precise engraving",
      "Perfect gift for history lovers, readers, and students"
    ],
    "images": [
      "/products/historia-bookmark/front-view.png",
      "/products/historia-bookmark/book-view.jpg",
      "/products/historia-bookmark/held-view.png"
    ],
    "custom": false
  },
  {
    "slug": "jane-austen-bookmark",
    "name": "Jane Austen Quote Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Jane Austen Quote Bookmark",
    "wood": "poplar",
    "material": "poplar · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "A bookmark laser-engraved on natural poplar featuring a quote from Jane Austen, paired with illustration work that suits the source material. Stained, sealed and finished by hand. The kind of thing a reader keeps.",
    "bullets": [
      "Jane Austen quote with elegant engraved illustration",
      "Rich poplar with wood stain and sealant finish",
      "Perfect gift for readers and Austen fans"
    ],
    "images": [
      "/products/jane-austen-bookmark/front-view.png",
      "/products/jane-austen-bookmark/book-view.jpg"
    ],
    "custom": false
  },
  {
    "slug": "landmarks-of-aviation",
    "name": "Landmarks of Aviation — Coaster Set",
    "category": "Coasters",
    "price": 20,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Landmarks of Aviation - Coaster set",
    "wood": "pine",
    "material": "Pine Wood · Protective seal finish · Set of 3",
    "description": "The story of aviation, right on your desk. Three of the most iconic aircraft ever built — the Wright Flyer, where it all began; the Boeing 747-400, which made global travel possible at scale; and the Concorde, the peak of speed and engineering. Each one is laser engraved into real pine with a clean, timeless style, then sealed and finished by hand so it holds up through daily use. A small, handmade tribute to progress.",
    "bullets": [
      "Wright Flyer, Boeing 747-400, and Concorde — all three legends",
      "Real wood with natural grain — each piece slightly unique",
      "Protective seal resists water damage and daily wear"
    ],
    "images": [
      "/products/landmarks-of-aviation/front-view.png",
      "/products/landmarks-of-aviation/back-view.png",
      "/products/landmarks-of-aviation/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "leaf-bookmark",
    "name": "Leaf Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Leaf Bookmark",
    "wood": "poplar",
    "material": "poplar · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "A bold layered leaf engraved into natural poplar and finished by hand. The contrast between the dark poplar and the engraving creates real depth — the kind of object that makes reading feel more intentional.",
    "bullets": [
      "Bold layered leaf — precise depth engraving",
      "Natural poplar with a dark grain",
      "Thoughtful gift for any book lover"
    ],
    "images": [
      "/products/leaf-bookmark/front-view.png",
      "/products/leaf-bookmark/book-view.jpg",
      "/products/leaf-bookmark/held-view.png"
    ],
    "custom": false
  },
  {
    "slug": "literary-bookmarks-2-pack",
    "name": "Literary Quote Bookmark Pack",
    "category": "Bookmarks",
    "price": 18,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Literary Quote Bookmark Pack",
    "wood": "poplar",
    "material": "poplar · Pack of 2 · Stain & sealant finish",
    "description": "Two bookmarks, one price. A Tolkien quote paired with a quill pen design, and a Jane Austen quote with illustration work — both laser-engraved on poplar and finished by hand with a wood stain and sealant. A natural gift for any reader.",
    "bullets": [
      "Tolkien quill pen design + Jane Austen literary illustration",
      "Rich poplar with wood stain and sealant finish",
      "Better value than buying each bookmark separately"
    ],
    "images": [
      "/products/literary-bookmarks-2-pack/front-view.png",
      "/products/literary-bookmarks-2-pack/book-view.jpg",
      "/products/literary-bookmarks-2-pack/held.png"
    ],
    "custom": false
  },
  {
    "slug": "moon",
    "name": "Lunar Surface Moon Plaque",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Moon Relief Plaque – Laser-Engraved Lunar Surface in Solid Wood",
    "wood": "poplar",
    "material": "Poplar wood · Hand-finished · Relief engraved",
    "description": "A textured lunar surface relief engraved into natural poplar, highlighting the craters, ridges, and quiet detail of the moon. Each piece is individually made and finished by hand — the depth of the engraving shifts with the light, giving it a presence that's hard to put down.",
    "bullets": [
      "Textured lunar surface with real engraved depth",
      "Natural poplar — grain visible through the engraving",
      "Hand-finished in California"
    ],
    "images": [
      "/products/moon/front-view.png",
      "/products/moon/side-view.jpg",
      "/products/moon/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "np-coasters",
    "name": "National Parks Coaster Set",
    "category": "Coasters",
    "price": 25,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "National Parks Coaster Set",
    "wood": null,
    "material": "Hardwood · Food-safe sealed · 3.5\" diameter · Set of 4",
    "description": "Four wooden coasters featuring Yosemite, Yellowstone, Grand Canyon, and Zion — each engraved and sealed by hand for daily use. A quiet bit of the outdoors on your coffee table, made to be used every day and kept for years.",
    "bullets": [
      "Set of 4 — Yosemite, Yellowstone, Grand Canyon, Zion",
      "Food-safe sealed finish — built for real daily use",
      "Perfect housewarming or nature-lover gift"
    ],
    "images": [
      "/products/np-coasters/front-view.png",
      "/products/np-coasters/side-view.png",
      "/products/np-coasters/back-view.png"
    ],
    "custom": false
  },
  {
    "slug": "stone-steel-and-sky",
    "name": "Stone, Steel, and Sky Triptych",
    "category": "Plaques",
    "price": 65,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Stone, Steel, and Sky - Triptych",
    "wood": "poplar",
    "material": "Poplar wood · Hand-finished · Set of 3 plaques",
    "description": "Three engraved plaques — the moon, the Golden Gate Bridge, and Big Ben — made to be displayed as a gallery wall or given individually. Each one is engraved into natural poplar and finished by hand.",
    "bullets": [
      "Moon, Golden Gate, Big Ben — three iconic subjects",
      "Display together or give individually",
      "Significant saving vs. buying each separately"
    ],
    "images": [
      "/products/stone-steel-and-sky/front-view.png",
      "/products/stone-steel-and-sky/side-view.jpg"
    ],
    "custom": false
  },
  {
    "slug": "tolkien-bookmark",
    "name": "Tolkien Quote Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Tolkien Quote Bookmark",
    "wood": null,
    "material": "Walnut · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "A bookmark engraved with a quote from J.R.R. Tolkien's <em>Lord of the Rings</em>, paired with a quill pen illuminated by the moon. Stained, sealed and finished by hand — the kind of bookmark that feels at home in a well-loved book, and stays there for years.",
    "bullets": [
      "Tolkien quote with moonlit quill pen illustration",
      "Stained, sealed and finished by hand",
      "Perfect for Tolkien fans and fantasy readers"
    ],
    "images": [
      "/products/tolkien-bookmark/front-view.png",
      "/products/tolkien-bookmark/book-view.jpg"
    ],
    "custom": false
  },
  {
    "slug": "wanderer-bookmark",
    "name": "Wanderer Bookmark",
    "category": "Bookmarks",
    "price": 10,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Wanderer Bookmark",
    "wood": "poplar",
    "material": "poplar · about 1/16\" thick · 4.75\" x 1.25\"",
    "description": "A natural wood bookmark inspired by mountains, exploration, and the timeless quote, “Not all those who wander are lost.” Engraved and finished by hand with a rustic natural finish, it adds a calm, adventurous touch to every book you open.",
    "bullets": [
      "Precision laser-engraved mountain and moon artwork",
      "Inspirational “Not all those who wander are lost” quote",
      "Natural poplar with a rustic grain",
      "Lightweight, slim, and durable design",
      "Attached cord tassel for easy page finding",
      "Perfect gift for readers, travelers, and outdoor lovers"
    ],
    "images": [
      "/products/wanderer-bookmark/front-view.png",
      "/products/wanderer-bookmark/book-view.jpg",
      "/products/wanderer-bookmark/held-view.png"
    ],
    "custom": false
  },
  {
    "slug": "ship",
    "name": "Wooden Cutting Board with Ship",
    "category": "Cutting boards",
    "price": 60,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Wooden Cutting Board with Ship",
    "wood": "acacia",
    "material": "Acacia wood · Food-safe finish · ~12x9 in",
    "description": "An acacia wood cutting board with a highly detailed ship engraving, finished by hand. The natural variation in acacia — warm tones and flowing grain — makes this one of our most striking pieces, and it is made to be used in your kitchen every day.",
    "bullets": [
      "Full-surface ship engraving — highly detailed",
      "Natural acacia with a rich grain",
      "Food-safe — works as cutting board or display"
    ],
    "images": [
      "/products/ship/front-view.png",
      "/products/ship/side-view.jpg",
      "/products/ship/display.jpg"
    ],
    "custom": false
  },
  {
    "slug": "dove",
    "name": "Wooden Dove Plaque — Psalm 46:5",
    "category": "Plaques",
    "price": 24,
    "compareAtPrice": null,
    "stripePriceId": null,
    "checkoutName": "Wooden Dove Plaque - Psalm 46:5",
    "wood": "pine",
    "material": "Pine wood · Hand-finished · Wall-ready",
    "description": "A graceful dove in flight with Psalm 46:5 engraved beneath, cut and engraved in natural pine and finished by hand in California. A meaningful piece of Christian wall décor that works equally well as a gift or as something to keep.",
    "bullets": [
      "Dove design with Psalm 46:5 engraved beneath",
      "Natural pine grain visible through the engraving",
      "Meaningful Christian gift — hand-finished in California"
    ],
    "images": [
      "/products/dove/front-view.png",
      "/products/dove/side-view.jpg",
      "/products/dove/display.jpg"
    ],
    "custom": false
  }
];

let resolvedStatic: Product[] | null = null;

/** The hand-checked list, with each image resolved to real dimensions. */
function getStaticProducts(): Product[] {
  if (!resolvedStatic) {
    resolvedStatic = staticCatalogue.map((product) => ({
      ...product,
      images: product.images.map((src) => {
        const size = imageSize(src);
        return { src, width: size.w, height: size.h };
      }),
    }));
  }
  return resolvedStatic;
}

/**
 * The public catalogue API the manager portal's Supabase data feeds. A
 * business slug other than mozartlaser can override this at deploy time.
 */
const CATALOGUE_API_URL =
  process.env.NEXT_PUBLIC_CATALOGUE_API_URL ??
  'https://dashboard.norvodesigns.com/api/public/v1/businesses/mozart-laser/products';

type RemoteImage = {
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
};

type RemoteProduct = {
  slug: string;
  name: string;
  category: string | null;
  description: string | null;
  bullets: string[];
  material: string | null;
  wood: Wood | null;
  price: number;
  compareAtPrice: number | null;
  personalizePrice: number | null;
  custom: boolean;
  stripePriceId: string | null;
  images: RemoteImage[];
};

/**
 * A photo that lives in this repo's /public, by its path. The catalogue holds
 * some as https://mozartlaser.com/products/..., and Vercel keeps the resized
 * copies of a full address by its name alone, so a photo replaced under the
 * same name would go on showing the old one. By path it goes by the file
 * itself. absoluteUrl() puts the domain back where one is needed.
 */
function ownPath(url: string): string {
  return url.replace(/^https:\/\/(?:www\.)?mozartlaser\.com(?=\/)/, '');
}

function fromRemote(row: RemoteProduct): Product {
  return {
    slug: row.slug,
    name: row.name,
    category: row.category ?? 'Other',
    price: row.price,
    compareAtPrice: row.compareAtPrice,
    stripePriceId: row.stripePriceId,
    // The public API doesn't carry a separate Stripe line-item name, so the
    // product name is what a checkout session shows.
    checkoutName: row.name,
    wood: row.wood,
    material: row.material ?? '',
    description: row.description ?? '',
    bullets: row.bullets ?? [],
    images: (row.images ?? []).map((image) => ({
      src: ownPath(image.url),
      width: image.width ?? 1000,
      height: image.height ?? 1000,
      alt: image.alt,
    })),
    custom: row.custom,
    personalizePrice: row.personalizePrice ?? null,
  };
}

/**
 * How long the site keeps the catalogue. Nobody waits for it: the database
 * tells the site the moment a product or its photos change (Booking-Module
 * migration 0075, then app/api/revalidate), and saving in Norvo Studio does
 * too. This is only for a call that got lost.
 */
const CATALOGUE_SECONDS = 86_400;
/** How long after a failed read the site asks again. */
const RETRY_SECONDS = 60;

async function readCatalogue(url: string, revalidate: number): Promise<Product[] | null> {
  try {
    const res = await fetch(url, { next: { revalidate, tags: ['products'] } });
    if (!res.ok) return null;
    const data = (await res.json()) as { products?: RemoteProduct[] };
    if (!Array.isArray(data.products) || data.products.length === 0) return null;
    return data.products.map(fromRemote);
  } catch {
    return null;
  }
}

/**
 * Fetches the live catalogue. Returns null on any failure — a bad response,
 * a network error, or an empty catalogue — so the caller can fall back to
 * the static list rather than showing an empty shop.
 *
 * A page is kept as long as its shortest-lived fetch, so the second try also
 * makes sure that a page built while the catalogue was out of reach is made
 * again within a minute, not a day. It has an address of its own because
 * Next keeps fetches by address.
 */
async function fetchRemoteProducts(): Promise<Product[] | null> {
  return (
    (await readCatalogue(CATALOGUE_API_URL, CATALOGUE_SECONDS)) ??
    (await readCatalogue(`${CATALOGUE_API_URL}?again=1`, RETRY_SECONDS))
  );
}

/**
 * Every slug the CMS now owns. The public API only ever returns active
 * products, so "absent from the live remote list" is ambiguous between "not
 * migrated yet" and "migrated, but switched off" — and treating the second
 * case as the first is exactly what resurrected a deactivated product from
 * the static list instead of removing it. All 22 static products were
 * ported into the CMS in one pass, so this is simply every static slug;
 * whichever of them the live fetch doesn't return is off, not missing.
 */
const migratedSlugs = new Set(staticCatalogue.map((p) => p.slug));

/**
 * Live products lead, the hand-checked list fills the rest in. The catalogue
 * is moving into the manager portal piece by piece — a business adding one
 * new product there shouldn't wipe the other twenty-one off the storefront,
 * so this merges rather than replaces, matching a remote product with a
 * static one of the same slug (the remote row wins) and appending anything
 * genuinely new. A slug the CMS already owns never falls back to its static
 * copy, active or not — only a slug the CMS has never heard of does.
 */
export async function getProducts(): Promise<Product[]> {
  const remote = await fetchRemoteProducts();
  const fallback = getStaticProducts();
  if (!remote) return fallback;

  const notYetMigrated = fallback.filter((p) => !migratedSlugs.has(p.slug));
  return [...remote, ...notYetMigrated];
}

/** Pieces with a page of their own under app/products, so the ordinary listing isn't built for them. */
export const OWN_PAGE = new Set([
  'adventurers-bookmark',
  'historia-bookmark',
  'lamp-post-bookmark',
  'leaf-bookmark',
  'rune-name-bookmark',
  'ex-libris-bookmark',
  'christmas-carol-bookmark',
  'jane-austen-bookmark',
  'tolkien-bookmark',
]);

export async function getCategories(): Promise<string[]> {
  const all = await getProducts();
  return ['All', ...Array.from(new Set(all.map((p) => p.category))).sort()];
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  const all = await getProducts();
  return all.find((p) => p.slug === slug);
}

export async function getRelated(slug: string, limit = 4): Promise<Product[]> {
  const all = await getProducts();
  const product = all.find((p) => p.slug === slug);
  if (!product) return [];
  const sameCategory = all.filter(
    (p) => p.slug !== slug && p.category === product.category,
  );
  const rest = all.filter(
    (p) => p.slug !== slug && p.category !== product.category,
  );
  return [...sameCategory, ...rest].slice(0, limit);
}

export { formatPrice, isVideo } from './format';
