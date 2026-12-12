import { Image, Text, View } from 'react-native';

const MARK = require('../../assets/favicon.png');

export function BrandMark() {
  return (
    <View className="flex-row items-center gap-2.5">
      <Image source={MARK} style={{ width: 32, height: 32 }} accessibilityIgnoresInvertColors />
      <Text className="text-xl font-bold tracking-tight text-brand-ink">е-Град</Text>
    </View>
  );
}
