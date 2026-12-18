import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { colors } from '@/shared/theme';

import type { LesionKind } from '../types';

/** Minh họa trực quan giúp bệnh nhân tự nhận diện Sẩn phù vs Phù mạch vs Cả hai. */
export function LesionTypeIllustration({ kind }: { kind: LesionKind }) {
  return (
    <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-input border border-border bg-primary-soft/45">
      <Svg width={56} height={56} viewBox="0 0 56 56">
        <Rect x={0} y={0} width={56} height={56} fill={colors.primary.soft} />
        {kind === 'wheal' && (
          <>
            <Ellipse cx={20} cy={22} rx={9} ry={6} fill="#F87171" fillOpacity={0.35} />
            <Ellipse cx={20} cy={22} rx={6} ry={4} fill="#FCA5A5" stroke="#BB2E3E" strokeWidth={1.2} />
            <Circle cx={37} cy={19} r={5} fill="#FCA5A5" stroke="#BB2E3E" strokeWidth={1.2} />
            <Ellipse cx={33} cy={36} rx={11} ry={6} fill="#FCA5A5" stroke="#BB2E3E" strokeWidth={1.2} />
          </>
        )}
        {kind === 'angioedema' && (
          <>
            <Path
              d="M11 30 C 16 18, 40 18, 45 30 C 41 40, 15 40, 11 30 Z"
              fill="#FBCFE8"
              stroke="#BE123C"
              strokeWidth={1.4}
            />
            <Path d="M16 30 Q 28 27 40 30" stroke="#9F1239" strokeWidth={1.2} fill="none" />
          </>
        )}
        {kind === 'both' && (
          <>
            <Ellipse cx={18} cy={18} rx={7} ry={4.5} fill="#FCA5A5" stroke="#BB2E3E" strokeWidth={1.2} />
            <Circle cx={38} cy={17} r={4.5} fill="#FCA5A5" stroke="#BB2E3E" strokeWidth={1.2} />
            <Path
              d="M13 36 C 18 27, 38 27, 43 36 C 39 44, 17 44, 13 36 Z"
              fill="#FBCFE8"
              stroke="#BE123C"
              strokeWidth={1.3}
            />
          </>
        )}
      </Svg>
    </View>
  );
}
