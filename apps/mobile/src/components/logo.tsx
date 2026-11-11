import { Image } from 'react-native';

// Workdeck mark (assets/images/logo.png, transparent background, 800x483).
// Width follows `size`; height keeps the image's aspect ratio.
const ASPECT = 483 / 800;

export function Logo({ size = 48 }: { size?: number }) {
  return (
    <Image
      source={require('../../assets/images/logo.png')}
      style={{ width: size, height: size * ASPECT }}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Workdeck logo"
    />
  );
}
