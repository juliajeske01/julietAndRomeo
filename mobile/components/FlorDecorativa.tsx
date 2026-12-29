import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '@/constants/colors';

interface FlorDecorativaProps {
  cor?: string;
  tamanho?: number;
}

export default function FlorDecorativa({ cor = colors.amareloPastel, tamanho = 16 }: FlorDecorativaProps) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={2.5} fill={cor} />
      <Path
        d="M12 9.5c-0.83 0-1.5 0.67-1.5 1.5s0.67 1.5 1.5 1.5 1.5-0.67 1.5-1.5-0.67-1.5-1.5-1.5ZM14.5 12c0-0.83 0.67-1.5 1.5-1.5s1.5 0.67 1.5 1.5-0.67 1.5-1.5 1.5-1.5-0.67-1.5-1.5ZM9.5 12c0 0.83-0.67 1.5-1.5 1.5s-1.5-0.67-1.5-1.5 0.67-1.5 1.5-1.5 1.5 0.67 1.5 1.5ZM12 14.5c0 0.83-0.67 1.5-1.5 1.5s-1.5-0.67-1.5-1.5 0.67-1.5 1.5-1.5 1.5 0.67 1.5 1.5Z"
        fill={cor}
      />
    </Svg>
  );
}