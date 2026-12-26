import { clamp, defaults, fmt, patterns, type Settings, validColor } from './config';
// Pure vector backgrounds shared by the editor, website component and README.
// A local ID per card keeps repeated tiles independent in multi-wallet SVGs.
export function patternLayer(c: Settings, W: number, H: number, id: string) {
  if (!c.showPattern || !c.patternOpacity || !Object.hasOwn(patterns, c.pattern)) return '';
  const color = validColor(c.patternColor) ? c.patternColor : defaults.patternColor;
  const opacity = clamp(c.patternOpacity, 0, 100) / 100;
  const x = fmt(W * (0.5 + c.patternX / 100)),
    y = fmt(H * (0.5 + c.patternY / 100));
  const scale = c.patternScale / 100;
  const rotate = `translate(${x} ${y}) rotate(${c.patternAngle})`;
  const unit = Math.sqrt((W * H) / (480 * 300));
  const step = fmt(scale * unit);
  const transform = `${rotate} scale(${step})`;
  const fill = `fill="${color}" opacity="${opacity}"`;
  const stroke = `fill="none" stroke="${color}" opacity="${opacity}"`;
  // Use a repeating tile for uniform textures so SVG size is independent of the
  // number of repeats. Each swatch has its own coordinate system and clip.
  function tile(size: number, markup: string, angle = 0) {
    const name = id + 'pat';
    return `<defs><pattern id="${name}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="${transform} rotate(${angle})"><g fill="${color}" stroke="none">${markup}</g></pattern></defs><rect width="${W}" height="${H}" fill="url(#${name})" opacity="${opacity}"/>`;
  }
  // The macro shapes are centered on the card and extend past its clipped edge
  // so rotation and positioning work on portrait cards as well as wide cards.
  switch (c.pattern) {
    case 'dots':
      return tile(18, '<circle cx="9" cy="9" r="2.15"/>');
    case 'grid':
      return tile(29, '<path d="M0 0H29V1.35H1.35V29H0Z"/>');
    case 'stripes':
      return tile(21, '<path d="M7 0H12V21H7Z"/>', 32);
    case 'checks':
      return tile(
        72,
        '<path d="M0 0H36C54 12 54 24 36 36H0C18 24 18 12 0 0ZM36 36H72C54 48 54 60 72 72H36C18 60 18 48 36 36Z"/>',
        -12,
      );
    case 'crosses':
      return tile(32, '<path d="M14.5 9H17.5V14.5H23V17.5H17.5V23H14.5V17.5H9V14.5H14.5Z"/>');
    case 'fans': {
      // Tile the concentric shells in alternating rows, including half-shells
      // at each edge, so the arches join across pattern boundaries.
      const shell = 'M-24 0a24 24 0 0 1 48 0M-16 0a16 16 0 0 1 32 0M-8 0a8 8 0 0 1 16 0';
      return tile(
        48,
        `<g stroke="${color}" stroke-width="2.5" fill="none"><path transform="translate(24 24)" d="${shell}"/><path transform="translate(0 48)" d="${shell}"/><path transform="translate(48 48)" d="${shell}"/></g>`,
      );
    }
    case 'circuit':
      return tile(
        96,
        `<path fill="none" stroke="${color}" stroke-width="2.5" d="M0 17H20L36 33H61M55 0V12L76 33V59L60 75H37M96 17H77L68 8M0 58H15L27 46H57M96 58H86V42M55 96V86H34L12 64M26 0V7M26 96V89L5 68"/><circle cx="61" cy="33" r="4"/><circle cx="37" cy="75" r="4"/><circle cx="68" cy="8" r="4"/><circle cx="57" cy="46" r="4"/><circle cx="86" cy="42" r="4"/><circle cx="12" cy="64" r="4"/><circle cx="26" cy="7" r="4"/><circle cx="5" cy="68" r="3"/>`,
        10,
      );
    case 'terrazzo':
      return tile(
        108,
        '<path d="M8 7L29 10L18 17L9 16ZM11 57L20 40L30 47L26 56ZM56 28L78 15L86 29L68 41ZM36 76L47 67L51 89ZM83 84L96 78L88 99ZM84 54L92 46L102 64L97 67ZM49 7L55 8L51 15ZM4 73L23 80L12 94L6 92ZM35 29L41 25L50 40L39 38Z"/><path opacity=".5" d="M66 89L73 98L60 102ZM88 4L102 9L97 24ZM50 56L67 48L78 58L60 67ZM4 33L9 26L12 30ZM29 95L42 98L30 104Z"/><circle cx="37" cy="54" r="3"/><circle cx="71" cy="74" r="5"/>',
        -17,
      );
    case 'sunburst': {
      const rays = Array.from(
        { length: 24 },
        (_, i) => `<path transform="rotate(${i * 15})" d="M20 0L5200 -300V300Z"/>`,
      );
      return `<g ${fill} transform="${transform} translate(94 48)">${rays.join('')}</g>`;
    }
    case 'weave':
      return tile(
        40,
        '<path d="M2 2H18V8H2ZM2 12H18V18H2ZM22 2H28V18H22ZM32 2H38V18H32ZM2 22H8V38H2ZM12 22H18V38H12ZM22 22H38V28H22ZM22 32H38V38H22Z"/>',
        45,
      );
    case 'wave': {
      // The middle segment is the original soft wave. Continue it smoothly
      // to either side rather than revealing a square edge when zoomed out.
      const sx = fmt((W / 480) * scale),
        sy = fmt((H / 300) * scale);
      return `<path ${fill} transform="${rotate} scale(${sx} ${sy}) translate(-240 -150)" d="M-16000 130 L-500 130 Q-125 270 0 213 Q124.8 156 254.4 159 T480 84 Q576 6 820 44 L16000 44 V16000 H-16000Z"/>`;
    }
    case 'flow': {
      // A ribbon of individually curved, evenly weighted strokes.
      let d = '';
      for (let i = 0; i < 22; i++) {
        const k = i - 10;
        d += `M-2600 ${86 + 14 * k}H-390C-145 ${86 + 14 * k} -122 ${-134 + 4 * k} 5 ${-28 + 4 * k}S232 ${130 + 15 * k} 398 ${-130 + 15 * k}H2600`;
      }
      return `<path ${stroke} stroke-width="2.2" transform="${transform}" d="${d}"/>`;
    }
    case 'rings': {
      const circles = [];
      for (let i = 0; i < 36; i++) {
        const radius = 22 + 16 * i;
        circles.push(`<circle cx="124" cy="82" r="${radius}"/>`);
      }
      return `<g ${stroke} stroke-width="3.4" transform="${transform}">${circles.join('')}</g>`;
    }
    case 'contours': {
      // Nest irregular, rounded topographic outlines around a single summit.
      let lines = '';
      for (let i = 1; i <= 27; i++) {
        const r = i * 18;
        lines += `<path transform="translate(${125 - i * 4} ${-82 + i * 5}) scale(${r / 100})" stroke-width="${fmt(205 / r)}" d="M-93-38C-70-67-56-111-15-108S29-71 70-56S125-14 102 19S88 79 43 82S1 120-42 94S-52 45-86 28S-116-9-93-38Z"/>`;
      }
      return `<g ${stroke} transform="${transform}">${lines}</g>`;
    }
    case 'facets': {
      const faces = [
        ['M-360-260L-175-10L-78-190Z', 0.66],
        ['M-175-10L-78-190L43 71Z', 0.3],
        ['M-78-190L43 71L183-110Z', 0.84],
        ['M-78-190L183-110L94-334Z', 0.4],
        ['M183-110L310 76L43 71Z', 0.48],
        ['M183-110L310 76L390-280Z', 0.93],
        ['M43 71L310 76L145 294Z', 0.22],
        ['M43 71L145 294L-110 207Z', 0.65],
        ['M-175-10L-110 207L43 71Z', 0.11],
        ['M-175-10L-110 207L-390 128Z', 0.98],
        ['M-175-10L-390 128L-360-260Z', 0.22],
      ];
      const paths = faces.map(([d, a]) => `<path opacity="${a}" d="${d}"/>`).join('');
      return `<g ${fill} transform="${transform}">${paths}</g>`;
    }
  }
  return '';
}
