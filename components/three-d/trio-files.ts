// Which pictures of the bridge a screen needs: an upright one sees less of it to the sides.

/** The sheets of the two worlds, and Big Ben's plaque seen near. They come while the first part of the story is told, and whatever is late stays behind the fog. */
export const trioLater = () => {
  const gate = gateSheet(window.innerWidth, window.innerHeight);
  return ['', '-cut', '-far'].flatMap((k) => [`${gate}${k}`, `tower${k}`]).concat('ben');
};
export const gateSheet = (w: number, h: number): 'gate' | 'gate-wide' => (w / h < 0.72 ? 'gate' : 'gate-wide');
