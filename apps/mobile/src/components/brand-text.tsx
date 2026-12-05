import { Text } from 'react-native';

// "Workdeck" is always bold, also inside running text (Design 3.3). Place it inside a <Text>:
// the nested React Native Text inherits that text's size and color.
export function BrandText({ children }: { children: string }) {
  return children.split(/(Workdeck)/).map((part, index) =>
    part === 'Workdeck' ? (
      <Text key={index} className="font-bold">
        {part}
      </Text>
    ) : (
      part
    ),
  );
}
