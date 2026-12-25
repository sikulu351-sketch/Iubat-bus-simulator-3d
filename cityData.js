// The map as plain data: a compressed version of the real drive from
// Hazrat Shahjalal International Airport to IUBAT in Uttara Sector 10.
//
// Roads are axis-aligned. `axis` is the direction the road runs along, `at` is
// its position on the other axis. Junctions are worked out from crossings.

export const ROADS = [
  { id: 'forecourt', name: 'Airport Terminal Road', axis: 'z', at: 230, from: -30, to: 150, width: 16, buildings: false },
  { id: 'access', name: 'Airport Access Road', axis: 'x', at: 60, from: 0, to: 230, width: 18, buildings: false },
  { id: 'highway', name: 'Dhaka–Mymensingh Highway', axis: 'z', at: 0, from: -1160, to: 430, width: 26, median: 2, floors: [6, 13] },
  { id: 'jasimuddin', name: 'Jasimuddin Avenue', axis: 'x', at: -200, from: -420, to: 160, width: 16, floors: [4, 9] },
  { id: 'rabindra', name: 'Rabindra Sarani', axis: 'x', at: -440, from: -420, to: 160, width: 16, floors: [5, 9] },
  { id: 'sonargaon', name: 'Sonargaon Janapath', axis: 'x', at: -680, from: -420, to: 160, width: 20, floors: [5, 11] },
  { id: 'abdullahpur', name: 'Abdullahpur Link Road', axis: 'x', at: -900, from: -420, to: 0, width: 16, floors: [4, 7] },
  { id: 'gareeb', name: 'Gareeb-e-Newaz Avenue', axis: 'z', at: -210, from: -900, to: -200, width: 16, floors: [4, 9] },
  { id: 'embankment', name: 'Embankment Drive Road', axis: 'z', at: -420, from: -900, to: -200, width: 14, floors: [4, 7] },
  { id: 'shayesta', name: 'Shayesta Khan Avenue', axis: 'z', at: 160, from: -680, to: -200, width: 14, floors: [4, 8] },
  { id: 'campus', name: 'IUBAT Campus', axis: 'x', at: -795, from: -420, to: -350, width: 14, sidewalks: false, buildings: false },
];

export const SIDEWALK_WIDTH = 4;

// Areas the building generator must leave alone.
export const RESERVED = [
  { x0: 20, x1: 640, z0: -70, z1: 340 }, // airport
  { x0: -414, x1: -286, z0: -868, z1: -722 }, // IUBAT campus
];

// Paved areas off the road network where the bus may drive normally.
export const DRIVABLE_PADS = [
  { x0: -409, x1: -340, z0: -822, z1: -768 }, // campus forecourt
  { x0: 118, x1: 214, z0: 78, z1: 122 }, // airport car park
];

export const FOOTBRIDGES = [
  { z: -318, south: 'উত্তরা মডেল টাউন  ·  UTTARA', north: 'বিমানবন্দর  ·  AIRPORT' },
  { z: -545, south: 'আজমপুর  ·  AZAMPUR', north: 'রাজলক্ষ্মী  ·  RAJLAKSHMI' },
];

// `heading` is the direction of the drivers who read the sign.
export const GANTRIES = [
  { x: 78, z: 60, heading: Math.PI / 2, span: 20, lines: [['right', 'উত্তরা  Uttara · IUBAT'], ['left', 'বনানী  Banani']] },
  { x: -7, z: -112, heading: 0, span: 15.5, lines: [['up', 'উত্তরা  Uttara'], ['left', 'জসীমউদ্দীন  Jasimuddin Ave']] },
  { x: -7, z: -612, heading: 0, span: 15.5, lines: [['left', 'সোনারগাঁও জনপথ  IUBAT'], ['up', 'টঙ্গী  Tongi']] },
  { x: -340, z: -680, heading: Math.PI / 2, span: 22, lines: [['right', 'আইইউবিএটি  IUBAT'], ['left', 'বেড়িবাঁধ  Embankment']] },
];

// Scenery for now. Phase 2 can turn these into passenger pick-up points.
export const BUS_STOPS = [
  { id: 'airport', name: 'Airport', bn: 'বিমানবন্দর', x: -15, z: -60, heading: 0 },
  { id: 'jasimuddin', name: 'Jasimuddin', bn: 'জসীমউদ্দীন', x: -15, z: -246, heading: 0 },
  { id: 'rajlakshmi', name: 'Rajlakshmi', bn: 'রাজলক্ষ্মী', x: -15, z: -482, heading: 0 },
  { id: 'housebuilding', name: 'House Building', bn: 'হাউজ বিল্ডিং', x: -15, z: -648, heading: 0 },
];

export const BARRICADES = [
  { x: 0, z: 230, width: 30, axis: 'x' },
  { x: 0, z: -950, width: 30, axis: 'x' },
  { x: 230, z: 146, width: 22, axis: 'x' },
  { x: 230, z: -26, width: 22, axis: 'x' },
];
