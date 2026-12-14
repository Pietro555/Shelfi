import { useId } from 'react';
import { Image, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  LinearGradient,
  Mask,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import type { AlbumFormat, DiscColor } from '@/shelf/types';

import { discColorInfo } from './discColors';

interface Props {
  size: number;
  format: AlbumFormat;
  color: DiscColor | null;
  /** Zdjęcie płyty (Cover Art Archive) – ma pierwszeństwo przed rysunkiem. */
  imagePath: string | null;
  /** Okładka na etykietę środkową. */
  labelImagePath: string | null;
}

/** Opis płyty dla czytnika ekranu (etykietę nosi element, który zawiera płytę). */
export function discLabel(format: AlbumFormat, color: DiscColor | null, hasPhoto = false): string {
  if (hasPhoto) return 'Zdjęcie płyty';
  if (format === 'OTHER') return 'Nośnik';
  return format === 'CD' ? 'Płyta CD' : `Płyta winylowa, kolor: ${discColorInfo(color).label}`;
}

const LIGHT_VINYL: DiscColor[] = ['white', 'yellow', 'pink', 'clear'];

/** Płyta: zdjęcie albo rysunek (CD srebrna z połyskiem, winyl w kolorze z rowkami). Wygląda tak samo w każdym motywie. */
export function DiscArt({ size, format, color, imagePath, labelImagePath }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (imagePath) {
    return (
      <Image
        testID="disc-photo"
        source={{ uri: imagePath }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  const c = size / 2;
  const r = c - 1;
  const id = (name: string) => `${name}${uid}`;
  const isCd = format === 'CD';
  const labelR = r * (isCd ? 0.3 : 0.34);
  const holeR = r * (isCd ? 0.07 : 0.04);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <Mask id={id('hole')}>
            <Circle cx={c} cy={c} r={r} fill="#fff" />
            <Circle cx={c} cy={c} r={holeR} fill="#000" />
          </Mask>
          <ClipPath id={id('label')}>
            <Circle cx={c} cy={c} r={labelR} />
          </ClipPath>
          <RadialGradient id={id('silver')} cx="50%" cy="50%" r="50%">
            <Stop offset="0.3" stopColor="#F6F7F9" />
            <Stop offset="0.7" stopColor="#CBD0D7" />
            <Stop offset="1" stopColor="#E7E9ED" />
          </RadialGradient>
          <LinearGradient id={id('rainbow')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0.15" stopColor="#7FE3F2" stopOpacity="0.35" />
            <Stop offset="0.35" stopColor="#F59AD8" stopOpacity="0.3" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.65" stopColor="#F7E37A" stopOpacity="0.3" />
            <Stop offset="0.85" stopColor="#8FB0F3" stopOpacity="0.35" />
          </LinearGradient>
          <LinearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0.2" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.16" />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.8" stopColor="#FFFFFF" stopOpacity="0.1" />
          </LinearGradient>
        </Defs>
        <G mask={`url(#${id('hole')})`}>
          {isCd ? <CdBody c={c} r={r} id={id} /> : <VinylBody c={c} r={r} id={id} color={color} />}
          {labelImagePath ? (
            <SvgImage
              x={c - labelR}
              y={c - labelR}
              width={labelR * 2}
              height={labelR * 2}
              href={{ uri: labelImagePath }}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${id('label')})`}
            />
          ) : (
            <Circle cx={c} cy={c} r={labelR} fill={isCd ? '#E4E6EA' : '#EDE6D6'} />
          )}
          {isCd ? (
            // Przezroczysty pierścień przy otworze.
            <Circle cx={c} cy={c} r={r * 0.15} fill="#F3F5F8" stroke="#00000014" strokeWidth={1} />
          ) : null}
        </G>
        <Circle cx={c} cy={c} r={r} fill="none" stroke="#00000026" strokeWidth={1} />
      </Svg>
    </View>
  );
}

function CdBody({ c, r, id }: { c: number; r: number; id: (n: string) => string }) {
  return (
    <>
      <Circle cx={c} cy={c} r={r} fill={`url(#${id('silver')})`} />
      <Circle cx={c} cy={c} r={r} fill={`url(#${id('rainbow')})`} />
      <Circle cx={c} cy={c} r={r * 0.97} fill="none" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1} />
    </>
  );
}

function VinylBody({ c, r, id, color }: { c: number; r: number; id: (n: string) => string; color: DiscColor | null }) {
  const info = discColorInfo(color);
  const groove = LIGHT_VINYL.includes(info.id) ? '#000000' : '#FFFFFF';
  const grooves = [0.46, 0.55, 0.63, 0.7, 0.77, 0.84, 0.91];
  return (
    <>
      <Circle cx={c} cy={c} r={r} fill={info.fill} />
      {info.id === 'marbled' ? (
        // Marmurek: przenikające się smugi jaśniejszego koloru.
        <G opacity={0.55}>
          <Circle cx={c * 0.7} cy={c * 0.75} r={r * 0.45} fill="#D98BB5" />
          <Circle cx={c * 1.35} cy={c * 1.2} r={r * 0.4} fill="#E8D3F0" />
          <Circle cx={c * 1.2} cy={c * 0.55} r={r * 0.25} fill="#3A2A55" />
        </G>
      ) : null}
      {grooves.map((g) => (
        <Circle key={g} cx={c} cy={c} r={r * g} fill="none" stroke={groove} strokeOpacity={0.09} strokeWidth={1} />
      ))}
      <Circle cx={c} cy={c} r={r} fill={`url(#${id('sheen')})`} />
    </>
  );
}
