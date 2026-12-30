// A painted picture is sent to the graphics chip once. The painting itself then only takes up room, about 100 MB in a fight, which an iPhone does not have.
// So it is thrown away as soon as it is sent, and painted again in the rare case that the chip loses it or an arena is visited again.
/* t is a texture with a freshly painted canvas; redraw() paints the same canvas again. */
export function spare(t, redraw) {
  let cv = t.image; Object.defineProperty(t.source, 'data', { configurable: true, get: () => cv ||= redraw(), set: v => { cv = v; } });
  t.onUpdate = () => { if (cv) { cv.width = cv.height = 0; cv = null; } }; return t; // iPhones only give the room back once the size is nothing
}
/* On phones and lighter looks faces are painted at half size. */
export const LITE = { on: false };
