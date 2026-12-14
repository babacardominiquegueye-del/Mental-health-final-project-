import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

/** Downscale + compress so the photo fits comfortably inside a Firestore document (<1 MiB). */
async function toSmallBase64(uri: string): Promise<string | null> {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: 720 });
  const image = await ctx.renderAsync();
  const result = await image.saveAsync({ compress: 0.5, format: SaveFormat.JPEG, base64: true });
  return result.base64 ?? null;
}

/** Custom hook: take a photo with the camera (device feature) or pick one from the library. */
export function usePhotoAttachment(initial: string | null = null) {
  const [photoBase64, setPhotoBase64] = useState<string | null>(initial);
  const [busy, setBusy] = useState(false);

  const handle = useCallback(async (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets[0]) return;
    setBusy(true);
    try {
      setPhotoBase64(await toSmallBase64(result.assets[0].uri));
    } finally {
      setBusy(false);
    }
  }, []);

  const takePhoto = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access needed', 'Enable camera access in Settings to attach photos.');
      return;
    }
    await handle(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 }));
  }, [handle]);

  const pickFromLibrary = useCallback(async () => {
    await handle(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 }));
  }, [handle]);

  const clear = useCallback(() => setPhotoBase64(null), []);

  return { photoBase64, busy, takePhoto, pickFromLibrary, clear };
}
