// The names over the shops of Downtown. All invented.
export const SHOPS = [
  'Orla & Finch',
  'Half Moon',
  'Bluebird',
  'Pico Bakery',
  'Lantern',
  'Tin Whistle',
  'Marlowe',
  'Good Socks',
  'Old Ferry',
  'Juniper',
  'Nine Lives',
  'Copper Pot',
  'Velvet',
  'Low Tide',
  'Paper Crane',
  'Mr Radish',
  'Sundial',
  'Kettle',
  'North Star',
  'Fig & Rye',
  'Clockwork',
  'Maple',
  'Sugar Post',
  'Harbor Tea',
  'Little Bear',
  'Odd Books',
  'Tomorrow',
  'Pepper',
  'Daybreak',
  'Wren',
  'Two Lamps',
  'Salt Bros',
];
export const ACROSS = 4,
  DOWN = 8;
const FACES = [
  ['800', 'Overpass, Arial, sans-serif'],
  ['700', 'Georgia, "Times New Roman", serif'],
  ['italic 700', 'Georgia, "Times New Roman", serif'],
  ['900', '"Arial Black", Impact, Arial, sans-serif'],
];
/** Draws all names in white on black, one in each cell. */
export function drawShops(canvas) {
  canvas.width = 1024;
  canvas.height = 512;
  const x = canvas.getContext('2d'),
    w = canvas.width / ACROSS,
    h = canvas.height / DOWN;
  x.fillStyle = '#000';
  x.fillRect(0, 0, canvas.width, canvas.height);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  SHOPS.forEach((name, i) => {
    const [weight, face] = FACES[i % FACES.length];
    x.font = `${weight} 40px ${face}`;
    x.fillText(i % 3 ? name : name.toUpperCase(), ((i % ACROSS) + 0.5) * w, (Math.floor(i / ACROSS) + 0.54) * h, w - 26);
  });
  return canvas;
}
