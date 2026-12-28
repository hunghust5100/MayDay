import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '@/shared/theme';

export type BrandLogoVariant = 'filled' | 'surface' | 'glass' | 'emblem';

export type BrandLogoProps = {
  /** Kích thước vuông (px). Mặc định 40. */
  size?: number;
  /**
   * - `filled`: Nền xanh ngọc chuyển sắc + khiên trắng (nền sáng)
   * - `surface`: Nền trắng + khiên xanh ngọc (topbar xanh ngọc)
   * - `glass`: Nền kính mờ + khiên trắng (cột hero xanh ngọc)
   * - `emblem`: Chỉ biểu tượng khiên không khung vuông
   */
  variant?: BrandLogoVariant;
};

const SHIELD_PATH =
  'M 32 9.5 C 39.2 9.5 46 11.9 50.6 14.9 C 51.8 15.7 52.5 17 52.5 18.4 L 52.5 32.3 C 52.5 44.3 43.8 52.3 33.6 56.7 C 32.6 57.1 31.4 57.1 30.4 56.7 C 20.2 52.3 11.5 44.3 11.5 32.3 L 11.5 18.4 C 11.5 17 12.2 15.7 13.4 14.9 C 18 11.9 24.8 9.5 32 9.5 Z';

const M_PULSE_PATH =
  'M 17.6 38.2 L 21.8 38.2 L 25.2 29.2 L 32 42.1 L 38.8 29.2 L 42.2 38.2 L 46.4 38.2';

/** Logo vector chính thức của MayDay — Khiên y tế + Chữ thập + Nhịp chữ M. */
export function BrandLogo({ size = 40, variant = 'filled' }: BrandLogoProps) {
  const uid = useId();
  const bgGradId = `md-bg-${uid}`;
  const shieldGradId = `md-sh-${uid}`;
  const radius = Math.round(size * 0.27);

  if (variant === 'emblem') {
    return (
      <View style={{ width: size, height: size }} className="items-center justify-center">
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={shieldGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={colors.primary.DEFAULT} />
              <Stop offset="100%" stopColor={colors.primary.strong} />
            </LinearGradient>
          </Defs>
          <Path d={SHIELD_PATH} fill={`url(#${shieldGradId})`} />
          <Rect x={28} y={19.4} width={8} height={2.7} rx={1.35} fill={colors['on-primary']} />
          <Rect x={30.65} y={16.75} width={2.7} height={8} rx={1.35} fill={colors['on-primary']} />
          <Path
            d={M_PULSE_PATH}
            fill="none"
            stroke={colors['on-primary']}
            strokeWidth={4.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx={38.8} cy={29.2} r={1.6} fill={colors.primary.soft} />
        </Svg>
      </View>
    );
  }

  const isSurface = variant === 'surface';
  const isGlass = variant === 'glass';

  return (
    <View
      style={{ width: size, height: size, borderRadius: radius }}
      className="shrink-0 items-center justify-center overflow-hidden"
    >
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#0E8F83" />
            <Stop offset="55%" stopColor={colors.primary.DEFAULT} />
            <Stop offset="100%" stopColor={colors.primary.strong} />
          </LinearGradient>
          <LinearGradient id={shieldGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop
              offset="0%"
              stopColor={isSurface ? colors.primary.DEFAULT : colors['on-primary']}
            />
            <Stop
              offset="100%"
              stopColor={isSurface ? colors.primary.strong : colors.primary.soft}
            />
          </LinearGradient>
        </Defs>

        {isSurface ? (
          <Rect x={0} y={0} width={64} height={64} rx={17} fill={colors.surface} />
        ) : isGlass ? (
          <>
            <Rect
              x={0.75}
              y={0.75}
              width={62.5}
              height={62.5}
              rx={16.5}
              fill={colors['on-primary']}
              fillOpacity={0.16}
              stroke={colors['on-primary']}
              strokeOpacity={0.28}
              strokeWidth={1.5}
            />
          </>
        ) : (
          <>
            <Rect x={0} y={0} width={64} height={64} rx={17} fill={`url(#${bgGradId})`} />
            <Circle cx={52} cy={12} r={18} fill={colors['on-primary']} fillOpacity={0.08} />
          </>
        )}

        {/* Biểu tượng Khiên MayDay thu gọn hài hòa bên trong khung */}
        <Path
          d={SHIELD_PATH}
          transform="translate(32 32) scale(0.84) translate(-32 -32)"
          fill={`url(#${shieldGradId})`}
        />
        <Rect
          x={28.2}
          y={20.8}
          width={7.6}
          height={2.5}
          rx={1.25}
          fill={isSurface ? colors['on-primary'] : colors.primary.DEFAULT}
        />
        <Rect
          x={30.75}
          y={18.25}
          width={2.5}
          height={7.6}
          rx={1.25}
          fill={isSurface ? colors['on-primary'] : colors.primary.DEFAULT}
        />
        <Path
          d={M_PULSE_PATH}
          transform="translate(32 32) scale(0.84) translate(-32 -32)"
          fill="none"
          stroke={isSurface ? colors['on-primary'] : colors.primary.strong}
          strokeWidth={4.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle
          cx={37.7}
          cy={29.6}
          r={1.35}
          fill={isSurface ? colors.primary.soft : '#14B8A6'}
        />
      </Svg>
    </View>
  );
}
