import Svg, { Path } from 'react-native-svg';
import { colors } from '@/constants/colors';
import { View, StyleSheet } from 'react-native';

interface BordaScallopedProps {
  children: React.ReactNode;
  corBorda?: string;
  fundo?: string;
}

export default function BordaScalloped({
  children,
  corBorda = colors.rosaProfundo,
  fundo = colors.creme,
}: BordaScallopedProps) {
  return (
    <View style={[styles.container, { backgroundColor: fundo, borderColor: corBorda }]}>
      <Svg width="100%" height="100%" style={styles.svg}>
        <Path
          d="M0 30 Q10 20 20 30 T40 30 T60 30 T80 30 T100 30 V0 H0 Z"
          fill={fundo}
          stroke={corBorda}
          strokeWidth={2}
        />
      </Svg>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    position: 'relative',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 40,
  },
  content: {
    padding: 16,
    borderRadius: 18,
  },
});