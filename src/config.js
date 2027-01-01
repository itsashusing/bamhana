// Fixed numbers for the whole game. Everything is in metres around the village pin.
// x = east, z = south (so north is -z).

export const ORIGIN = { lat: 26.7252337, lon: 80.3742163 }; // Babhana pin on Google Maps

export const PLAY = 2300; // you can ride this far from the pin in each direction
export const HALF = 2400; // ground size (half width)

export const ROAD_STYLE = {
  h_primary: { w: 10, c: 0x3b3d42, y: 0.09 },
  h_secondary: { w: 8, c: 0x47494e, y: 0.085 },
  h_unclassified: { w: 5, c: 0xa48a66, y: 0.08 },
  h_residential: { w: 4.5, c: 0x9a8264, y: 0.082 },
  h_service: { w: 3.5, c: 0x9a8264, y: 0.082 },
  water: { w: 14, c: 0x3e7ea0, y: 0.06 },
  rail: { w: 7, c: 0x86807a, y: 0.05 },
};

export const MAP_COLOR = {
  h_primary: '#2f3136',
  h_secondary: '#3d3f44',
  h_unclassified: '#efe2c4',
  h_residential: '#efe2c4',
  h_service: '#efe2c4',
  water: '#3e9bd0',
  rail: '#5a5a5a',
};

export const PAKKA = [0xb5553a, 0xa94f36, 0xc2603f, 0xb5553a, 0xece6d8, 0xdcb878, 0x9fc6cc, 0xe6a6a2, 0xb4664b, 0xd8cfc0];
export const FIELD = ['#7fae45', '#8cba4c', '#76a43e', '#98c057', '#b39a62', '#a88d5c', '#86b34a', '#93b552']; // winter: young wheat, ploughed earth (mustard and sugarcane are painted under their own patches)
export const LEAF = [0x4f7a32, 0x5d8a3a, 0x3f6b2c, 0x6b9442, 0x587f2f];

export const TIME_OF_DAY = {
  day: { sky: 0x4f93d8, horizon: 0xcfe3ee, sun: 0xfff1d8, sunI: 2.9, sunY: 130, hemi: 0xd6ebff, ground: 0x8a7a55, hemiI: 1.6 },
  eve: { sky: 0x5b5f9e, horizon: 0xf0a868, sun: 0xffa860, sunI: 2.2, sunY: 45, hemi: 0xffc9a0, ground: 0x6a5040, hemiI: 1.1 },
};

export const BIKE = { radius: 0.6, road: 22, roadBoost: 30, offRoad: 10, reverse: -4 };
/**
 * Crashes (m/s; 1 m/s = 3.6 km/h). Hit a wall, tree, pole, cow or heap faster than `wall`, a person faster
 * than `person`, or another rider with more than `rival` of speed between you, and you fall off.
 * Slower than `knock` a person only gets pushed aside.
 */
export const CRASH = { wall: 12, person: 11, knock: 2.5, rival: 13, grace: 4 }; // m/s (12 = 43 km/h); grace: seconds after getting up with no fall
/** The fall, in seconds from the hit: thrown till air, lying till lie, back on the feet at up, dusting off the clothes till dust. */
export const FALL = { air: 0.45, lie: 1.7, up: 2.6, dust: 4.4 };
export const WALK = { radius: 0.3, walk: 1.8, run: 4.5, back: -1.2, turn: 2.6, reach: 3.5 };

export const SAVE_KEY = 'babhana.save.v1';
export const SEED = 11;

// Shown on the landing screen. Put the full LinkedIn profile link here (https://www.linkedin.com/in/...).
export const DEVELOPER = { name: 'Ashutosh Singh', linkedin: 'https://www.linkedin.com/in/ashutoshsinghdev/' };

// Mission: race from the road in front of the Badadeo Baba mandir (place type startAt) to the railway line.
// finish = where the right-hand village road crosses the railway (from the OSM roads).
// medal = average speed in m/s needed for it.
export const RACE = { startAt: 'mandir_maidan', finish: [1139, 498], gap: 160, width: 9, reach: 9, medal: { gold: 21, silver: 16, bronze: 11 } };

// People on the roads, kept around the player (radius in metres). Shadows only up close.
export const TRAFFIC = { walkers: 18, cyclists: 10, radius: 260, shadowDist: 50 };
