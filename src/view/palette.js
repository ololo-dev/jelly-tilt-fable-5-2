// Colour roles. The world light is a low morning sun from the upper left: warm
// lights, cool teal shadows. Three value groups, checked with
// .claude/skills/color-design/scripts/palette_check.py (OKLCH lightness in brackets):
//   light  sky and far hills        [0.76 - 0.96]  quiet, low chroma
//   mid    Dollop                   [0.47 - 0.78]  the one loud colour
//   dark   grass, soil and ink      [0.27 - 0.48]  the mass the blob rolls on
// The flag is the only other loud colour, and it is small; a gate's plate and cap
// borrow it, so that the two read as one device. Things keep to the value groups:
// a puffball is light on the dark ground, thorns are dark with light points.

export const PALETTE = Object.freeze({
  skyTop: '#CDE9E4',
  skyLow: '#FCF3D6',
  sun: '#FFFBEA',
  cloud: '#FFFDF3',

  hillFar: '#C2DDD0',
  hillMid: '#A8CFBE',
  hillNear: '#8DBDA8',
  hillNearShade: '#7BAE98',

  grass: '#386A4F',
  grassRim: '#6FA372',
  soil: '#24474B',
  soilDeep: '#1B373B',
  soilLit: '#33605F',
  cave: '#5B8B84',
  ink: '#15292E',
  paper: '#FBF4DF',

  blob: '#E5306B',
  blobShade: '#A3154C',
  blobDeep: '#6E0B36',
  blobLight: '#FF8FAD',
  blobShine: '#FFE9EE',
  eye: '#FFFDF6',

  berry: '#D4245F',
  berryShade: '#8E1247',
  leaf: '#7DB56E',

  puff: '#F6EBCF',
  puffShade: '#D9C9A3',
  puffSpot: '#E9967A',
  wind: '#FFFFFF',
  windShade: '#6FA9A0',
  windMote: '#FBF4DF',
  thorn: '#3A2440',
  thornTip: '#F4E3BD',
  gate: '#6B8E93',
  gateDark: '#3F6468',

  flag: '#F7B52B',
  flagShade: '#D98E12',
  dust: '#F3EAD0',
});
