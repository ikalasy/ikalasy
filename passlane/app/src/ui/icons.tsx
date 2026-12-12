/**
 * Small line icons drawn with react-native-svg (no icon font). Decorative by default: they are
 * hidden from screen readers, and every place that uses one also states the meaning in words.
 */
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { colors } from './theme';

export type IconName =
  | 'road' | 'test' | 'chart' | 'gear' | 'lock' | 'check' | 'cross' | 'clock' | 'share'
  | 'freeze' | 'spark' | 'back' | 'arrow' | 'flag' | 'bell' | 'minus' | 'plus' | 'dot';

export function Icon(props: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const { name, size = 20, color = colors.asphalt, strokeWidth = 2 } = props;
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {name === 'road' ? (<>
        <Path d="M4 21 L9 3" {...p} /><Path d="M20 21 L15 3" {...p} />
        <Line x1="12" y1="4" x2="12" y2="7" {...p} /><Line x1="12" y1="10.5" x2="12" y2="13.5" {...p} /><Line x1="12" y1="17" x2="12" y2="21" {...p} />
      </>) : null}
      {name === 'test' ? (<>
        <Rect x="5" y="3" width="14" height="18" rx="1.5" {...p} />
        <Polyline points="8,8 9.5,9.5 12,7" {...p} /><Line x1="13.5" y1="8.5" x2="16" y2="8.5" {...p} />
        <Polyline points="8,14 9.5,15.5 12,13" {...p} /><Line x1="13.5" y1="14.5" x2="16" y2="14.5" {...p} />
      </>) : null}
      {name === 'chart' ? (<>
        <Line x1="4" y1="20" x2="20" y2="20" {...p} />
        <Rect x="6" y="12" width="3" height="8" {...p} /><Rect x="11" y="7" width="3" height="13" {...p} /><Rect x="16" y="4" width="3" height="16" {...p} />
      </>) : null}
      {name === 'gear' ? (<>
        <Circle cx="12" cy="12" r="3" {...p} />
        <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" {...p} />
      </>) : null}
      {name === 'lock' ? (<>
        <Rect x="5" y="10.5" width="14" height="10" rx="1.5" {...p} />
        <Path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" {...p} />
      </>) : null}
      {name === 'check' ? <Polyline points="4,12.5 9.5,18 20,6.5" {...p} /> : null}
      {name === 'cross' ? <Path d="M6 6l12 12M18 6L6 18" {...p} /> : null}
      {name === 'clock' ? (<><Circle cx="12" cy="12" r="9" {...p} /><Polyline points="12,7 12,12 15.5,14" {...p} /></>) : null}
      {name === 'share' ? (<>
        <Path d="M12 3v12" {...p} /><Polyline points="7.5,7.5 12,3 16.5,7.5" {...p} />
        <Path d="M5 12v7.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12" {...p} />
      </>) : null}
      {name === 'freeze' ? (<>
        <Path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10" {...p} />
        <Polyline points="9.5,4 12,6 14.5,4" {...p} /><Polyline points="9.5,20 12,18 14.5,20" {...p} />
      </>) : null}
      {name === 'spark' ? <Path d="M12 3l1.8 5.4L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.6z" {...p} /> : null}
      {name === 'back' ? <Polyline points="15,5 8,12 15,19" {...p} /> : null}
      {name === 'arrow' ? (<><Line x1="4" y1="12" x2="19" y2="12" {...p} /><Polyline points="13,6 19,12 13,18" {...p} /></>) : null}
      {name === 'flag' ? (<><Line x1="5" y1="21" x2="5" y2="3" {...p} /><Path d="M5 4h12l-2.5 4L17 12H5" {...p} /></>) : null}
      {name === 'bell' ? (<>
        <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" {...p} /><Path d="M10 20.5a2 2 0 0 0 4 0" {...p} />
      </>) : null}
      {name === 'minus' ? <Line x1="5" y1="12" x2="19" y2="12" {...p} /> : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...p} /> : null}
      {name === 'dot' ? <Circle cx="12" cy="12" r="4" fill={color} stroke="none" /> : null}
    </Svg>
  );
}
