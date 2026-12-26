import { ICONS } from '../assets/icons.js';

/** The device types of Spotify, in lower case. The list is not complete in its documentation. */
const TYPE_ICONS: Record<string, keyof typeof ICONS> = {
  computer: 'computer',
  smartphone: 'phone',
  tablet: 'tablet',
  tv: 'tv',
  stb: 'tv',
  castvideo: 'tv',
  automobile: 'car',
};

/** The other types, such as Speaker, AVR and CastAudio, play sound: they get the speaker. */
export const deviceIcon = (type: string) => ICONS[TYPE_ICONS[type.toLowerCase()] ?? 'devices'];
