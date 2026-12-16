// What each personalised piece actually takes.
//
// The custom flow's general form (text, font, size, placement, upload) suits a
// piece designed from scratch, or a catalogue piece being reworked. A piece
// whose design is already set (the rune bookmark, the monogram coasters) takes
// one or two things from the customer and nothing else: the studio sets the
// lettering to match the design and shows it on the proof. Offering eight fonts
// and five placements there invites choices the piece can't honour.
//
// A slug listed here gets its own form in /create and on its product page. A
// slug not listed keeps the general form. Shared by server and client, so it
// stays plain data.

export type OptionField =
  /** One line of text. */
  | {
      kind: 'text';
      key: string;
      label: string;
      hint?: string;
      placeholder?: string;
      maxLength: number;
      required?: boolean;
      /** Only letters, spaces, hyphens and apostrophes (e.g. a name in runes). */
      lettersOnly?: boolean;
    }
  /** Several short lines, one per item (gift tag names). */
  | {
      kind: 'list';
      key: string;
      label: string;
      itemLabel: string;
      hint?: string;
      count: number;
      maxLength: number;
      /** How many must be filled. */
      min: number;
    }
  /** A single capital letter. */
  | { kind: 'letter'; key: string; label: string; hint?: string }
  /** One of the shop's own plain bookmarks. */
  | { kind: 'bookmark'; key: string; label: string; hint?: string }
  /** A photo or design file, uploaded as the general form does. */
  | { kind: 'upload'; key: string; label: string; hint?: string; required?: boolean };

export type ProductOptions = {
  /** The form's fields, in order. */
  fields: OptionField[];
  /** Offer the "Anything else" note. */
  notes?: boolean;
  notesHint?: string;
};

/** A name, date or short dedication on a piece whose design is already set. */
const shortLine = (where: string): ProductOptions => ({
  fields: [
    {
      kind: 'text',
      key: 'line',
      label: 'Your line',
      hint: `A name, a date or a short dedication, ${where}. We set it in lettering that suits the design and show you on the proof.`,
      placeholder: 'For Eleanor, Christmas 2026',
      maxLength: 40,
      required: true,
    },
  ],
  notes: true,
  notesHint: 'Gift deadlines, or anything about the line we should know.',
});

export const productOptions: Record<string, ProductOptions> = {
  'rune-name-bookmark': {
    fields: [
      {
        kind: 'text',
        key: 'name',
        label: 'Name',
        hint: 'We write it in Old English runes, with the name in plain letters beside it.',
        placeholder: 'Eleanor',
        maxLength: 16,
        required: true,
        lettersOnly: true,
      },
    ],
  },
  'ex-libris-bookmark': {
    fields: [
      {
        kind: 'text',
        key: 'name',
        label: 'Name',
        hint: 'Set large under "Ex libris", the way an old bookplate reads.',
        placeholder: 'Eleanor Hart',
        maxLength: 24,
        required: true,
      },
    ],
  },
  'named-gift-tags': {
    fields: [
      {
        kind: 'list',
        key: 'names',
        label: 'Names',
        itemLabel: 'Tag',
        hint: 'Up to six names, one per tag, each with "Merry Christmas". Fewer than six? Say in the note what the spare tags should read.',
        count: 6,
        maxLength: 14,
        min: 1,
      },
    ],
    notes: true,
    notesHint: 'Gift deadlines, or what any spare tags should read.',
  },
  'slate-monogram-coasters': {
    fields: [
      {
        kind: 'letter',
        key: 'letter',
        label: 'Initial',
        hint: 'Cut in script inside the laurel wreath, the same letter on all four coasters.',
      },
    ],
  },
  'readers-gift-set': {
    fields: [
      {
        kind: 'bookmark',
        key: 'bookmark',
        label: 'Which bookmark',
        hint: 'Paired with the Book Dragon Coin and packed together as one gift.',
      },
    ],
    notes: true,
    notesHint: 'Gift deadlines, or a note to tuck in with it.',
  },
  'christmas-coin-2026': {
    fields: [
      {
        kind: 'text',
        key: 'name',
        label: 'Family name for the back',
        hint: 'Engraved on the back. The star, "Christmas" and MMXXVI stay on the front.',
        placeholder: 'The Harts',
        maxLength: 20,
        required: true,
      },
    ],
  },
  'ship-plaque': {
    fields: [
      {
        kind: 'text',
        key: 'line',
        label: 'Line beneath the ship',
        hint: 'A name, a date or a short line, engraved under the ship.',
        placeholder: 'For Thomas, who loves the sea',
        maxLength: 40,
        required: true,
      },
    ],
    notes: true,
    notesHint: 'Gift deadlines, or anything about the line we should know.',
  },
  'animal-plaque': {
    fields: [
      {
        kind: 'upload',
        key: 'photo',
        label: 'Photo of your pet',
        hint: 'A clear photo with your pet against a plain background works best. JPG, PNG or PDF, up to 25 MB.',
        required: true,
      },
      {
        kind: 'text',
        key: 'name',
        label: 'Name underneath',
        hint: 'Optional. Your pet’s name, or a name and a date.',
        placeholder: 'Biscuit',
        maxLength: 30,
      },
    ],
    notes: true,
    notesHint: 'Anything else you would like on the plaque.',
  },
  'christmas-carol-bookmark': shortLine('engraved beneath the quote'),
  'lamp-post-bookmark': shortLine('engraved beneath the lamp-post'),
  'walden-plaque': shortLine('engraved beneath the pines'),
  'round-door-plaque': shortLine('engraved beneath the door'),
  'winter-sky-coaster-set': shortLine('engraved on every coaster'),
  'slate-winter-sky-coasters': shortLine('engraved on every coaster'),
};

export function optionsFor(slug: string): ProductOptions | null {
  return productOptions[slug] ?? null;
}

/**
 * A product page can carry one value into /create: the piece's first text
 * field, when that's all it asks for (the rune bookmark's name).
 */
export function singleTextField(options: ProductOptions | null) {
  if (!options || options.fields.length !== 1) return null;
  const field = options.fields[0];
  return field.kind === 'text' ? field : null;
}

export type OptionValues = Record<string, string | string[]>;

const LETTERS_ONLY = /^[\p{L}][\p{L} '\-]*$/u;

/** Field errors by key; empty when the values are complete. */
export function validateOptions(options: ProductOptions, values: OptionValues, hasFile: boolean) {
  const errors: Record<string, string> = {};
  for (const field of options.fields) {
    const value = values[field.key];
    if (field.kind === 'text') {
      const text = typeof value === 'string' ? value.trim() : '';
      if (field.required && !text) errors[field.key] = `Add the ${field.label.toLowerCase()} you want engraved.`;
      else if (text && field.lettersOnly && !LETTERS_ONLY.test(text))
        errors[field.key] = 'Letters only. Runes have no numbers or symbols.';
    } else if (field.kind === 'list') {
      const filled = (Array.isArray(value) ? value : []).filter((v) => v.trim()).length;
      if (filled < field.min)
        errors[field.key] = field.min === 1 ? 'Add at least one name.' : `Add at least ${field.min} names.`;
    } else if (field.kind === 'letter') {
      if (!(typeof value === 'string' && /^[A-Z]$/.test(value))) errors[field.key] = 'Pick the initial.';
    } else if (field.kind === 'bookmark') {
      if (!(typeof value === 'string' && value)) errors[field.key] = 'Pick the bookmark for the set.';
    } else if (field.kind === 'upload') {
      if (field.required && !hasFile) errors[field.key] = 'Upload the photo we engrave from.';
    }
  }
  return errors;
}

/** "Label: value" rows for the cart line and the order email. */
export function describeOptions(
  options: ProductOptions,
  values: OptionValues,
  bookmarkName: (slug: string) => string,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const field of options.fields) {
    const value = values[field.key];
    if (field.kind === 'upload') continue; // the file has its own rows
    let text = '';
    if (field.kind === 'list') {
      text = (Array.isArray(value) ? value : [])
        .map((v) => v.trim())
        .filter(Boolean)
        .join(', ');
    } else if (field.kind === 'bookmark') {
      text = typeof value === 'string' && value ? bookmarkName(value) : '';
    } else {
      text = typeof value === 'string' ? value.trim() : '';
    }
    rows.push({ label: field.label, value: text });
  }
  return rows;
}
