/// <reference types="node" />
import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Workdeck',
  slug: 'workdeck',
  owner: 'estc',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'workdeck',
  userInterfaceStyle: 'light',
  platforms: ['android'],
  android: {
    package: 'com.workdeck.mobile',
    adaptiveIcon: {
      backgroundColor: '#F8FAFC',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F8FAFC',
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
      },
    ],
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        photosPermission: 'Workdeck uses your photos to attach pictures to work orders.',
        cameraPermission: 'Workdeck uses the camera to take photos for work orders.',
        microphonePermission: false,
      },
    ],
    [
      'expo-font',
      {
        android: {
          fonts: [
            {
              fontFamily: 'Inter',
              fontDefinitions: [
                { path: require.resolve('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'), weight: 400 },
                { path: require.resolve('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), weight: 500 },
                { path: require.resolve('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'), weight: 600 },
                { path: require.resolve('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'), weight: 700 },
              ],
            },
          ],
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: {
      projectId: '375822fd-95f2-4796-94f6-1561c5125ffa',
    },
  },
};

export default config;
