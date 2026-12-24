import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// Di web, CanvasKit harus siap sebelum modul yang memakai Skia dimuat.
LoadSkiaWeb({ locateFile: (file: string) => file }).then(async () => {
  const { default: App } = await import('./App');
  registerRootComponent(App);
});
