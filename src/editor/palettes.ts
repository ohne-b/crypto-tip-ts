import { foreground, type Settings } from '../renderer/config';

// Keep the layout, fill geometry, pattern and per-wallet overrides independent.
export const palettes = [
  ['Marigold', '#FFDF38', '#FFA200', '#211908', '#5C2D00'],
  ['Clay', '#FFB18A', '#FF785D', '#321510', '#7F2414'],
  ['Peony', '#FFDBEB', '#F6A2CB', '#481735', '#8A1550'],
  ['Lilac', '#E6DDFF', '#BBACFF', '#28184B', '#5332B5'],
  ['Lagoon', '#B3F9EF', '#51CFCC', '#092D36', '#04505A'],
  ['Wasabi', '#E6FD95', '#AADD5B', '#20330B', '#365E07'],
  ['Cobalt', '#294BC7', '#132474', '#FFFFFF', '#B6F1FF'],
  ['Mulberry', '#863061', '#370F34', '#FFF4F6', '#FFCB98'],
  ['Graphite', '#373B42', '#121317', '#F6F7F9', '#D6EBFF'],
  ['Oat', '#FFFAE9', '#EADFC9', '#352C26', '#6F4729'],
] as const;

export function palette([
  ,
  color,
  endColor,
  textColor,
  accentColor,
]: (typeof palettes)[number]): Partial<Settings> {
  const dark = foreground(color) === '#ffffff';
  return {
    color,
    endColor,
    textColor,
    accentColor,
    titleColor: '',
    markColor: dark ? textColor : '#FFFFFF',
    patternColor: dark ? accentColor : textColor,
    borderColor: textColor,
    qrPaper: dark ? '#FFFFFF' : color,
    qrInk: dark ? endColor : textColor,
    qrEyeColor: dark ? color : accentColor,
    qrOpacity: 100,
    qrBorderColor: dark ? endColor : textColor,
  };
}
