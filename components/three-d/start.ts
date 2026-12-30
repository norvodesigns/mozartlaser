// What the 3D needs before its own code has arrived. This part comes with the page, so that a phone
// that can't run the 3D is known at once, and the pictures are fetched beside the code, not after it.
// Many visitors scroll within half a second, and the piece should be ready to come out of the book.

const BASE = '/three-d/adventurers-bookmark';

export type Picture = ImageBitmap | HTMLImageElement;
export type Pictures = Record<'wood' | 'lines' | 'order' | 'page' | 'photo', Picture>;

/** Fetched and unpacked away from the page's own thread, so scrolling and taps stay free meanwhile. */
const picture = async (src: string): Promise<Picture> => {
  try {
    const got = await fetch(src, { cache: 'force-cache' });
    if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch { /* an older browser: the ordinary way below */ }
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

export const fetchPictures = async (photo: HTMLImageElement): Promise<Pictures> => {
  const [wood, lines, order, page, book] = await Promise.all([
    ...['wood', 'lines', 'order', 'page'].map((n) => picture(`${BASE}/${n}.webp`)),
    picture(photo.currentSrc || photo.src),
  ]);
  return { wood, lines, order, page, photo: book };
};

/** Makes the canvas ready to draw on, or throws when this phone should have the photographs. */
export function openCanvas(canvas: HTMLCanvasElement): WebGL2RenderingContext {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: true, depth: true, stencil: false,
    powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true,
  });
  if (!gl) throw new Error('No WebGL 2');
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4200) throw new Error('The drawing is taller than this phone can hold');
  // Drawing by processor instead of graphics chip would be a slideshow: say no before fetching anything.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip)) throw new Error('No graphics chip');
  return gl;
}
