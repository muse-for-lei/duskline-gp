// DUSKLINE GP — Amber Coast Circuit: every tunable number lives here.
// A top-down arcade racer: 3 laps, 5 cars, neon dusk palette. No libraries.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// World the track lives in (camera shows a 1280x720 window of it).
export const WORLD_W = 2600;
export const WORLD_H = 1700;

// Closed-loop control points of the Amber Coast Circuit. Shape, in order:
// long start straight -> right hairpin -> top sweeper -> S-curves -> left drop -> home.
export const CONTROL_POINTS = [
  [430, 1420], [1150, 1420], [1850, 1420], [2260, 1360],
  [2430, 1150], [2370, 880], [2120, 740], [1760, 690],
  [1400, 650], [1160, 800], [960, 620], [680, 600],
  [420, 740], [260, 1010], [300, 1300],
];

export const ROAD_HALF_WIDTH = 72;      // asphalt half-width (px)
export const OFF_TRACK_LIMIT = 84;      // beyond this the car is on grass/sand
export const SAMPLES_PER_SEGMENT = 24;  // Catmull-Rom density
export const TOTAL_LAPS = 3;
export const CAR_COUNT = 5;

// Player + AI car definitions. The player is the amber #7; rivals are told
// apart by silhouette colour, number and name on the results screen.
export const CARS = [
  { name: 'YOU',     number: '7',  color: '#ffb020', dark: '#8a5a00', isPlayer: true,  aiBase: 0 },
  { name: 'VEX',     number: '21', color: '#22d3ee', dark: '#0e7490', isPlayer: false, aiBase: 545 },
  { name: 'NOVA',    number: '4',  color: '#f472b6', dark: '#9d174d', isPlayer: false, aiBase: 538 },
  { name: 'ORBIT',   number: '13', color: '#a3e635', dark: '#3f6212', isPlayer: false, aiBase: 530 },
  { name: 'SABLE',   number: '88', color: '#e2e8f0', dark: '#475569', isPlayer: false, aiBase: 522 },
];

export const PLAYER_MAX_SPEED = 625;    // px/s on asphalt
export const PLAYER_ACCEL = 430;
export const PLAYER_BRAKE = 820;
export const PLAYER_REVERSE_MAX = 175;
export const OFF_TRACK_MAX_SPEED = 245;
export const TURN_RATE = 2.1;           // rad/s at full lock and speed
export const DRIFT_SPEED = 345;         // above this, hard steering slides
export const CAR_RADIUS = 17;

// Difficulty: rivals get a little quicker every lap, and rubber-band toward
// the player so the field stays close for the whole race.
export const AI_LAP_BONUS = 0.035;
export const AI_RUBBER_BAND = 42;

// Dusk palette.
export const COLORS = {
  grassDark: '#12291c',
  grassLight: '#1a3a26',
  sand: '#8a6f4d',
  asphalt: '#2e3342',
  asphaltEdge: '#1a1d29',
  curbRed: '#d43d3d',
  curbWhite: '#e8e6d5',
  lineNeon: '#22d3ee',
  lineCenter: '#e8e6d5',
  hudText: '#ffffff',
  hudDim: '#b8c0d8',
  amber: '#ffb020',
};
