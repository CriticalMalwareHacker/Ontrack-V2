import { Linking, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Button, T, useApp } from './ui'

export type QrCameraProps = { onCode: (value: string) => void; onError: (message: string) => void }

export function QrCamera({ onCode, onError }: QrCameraProps) {
  const { p } = useApp()
  const [permission, requestPermission] = useCameraPermissions()

  if (!permission?.granted) {
    return (
      <>
        <T color={p.sub}>Allow camera access to scan a timetable.</T>
        <Button
          text={permission?.canAskAgain === false ? 'Open settings' : 'Allow camera'}
          onPress={() => {
            const action =
              permission?.canAskAgain === false ? Linking.openSettings() : requestPermission()
            void action.catch(() => onError('Check the camera permission in your device settings.'))
          }}
        />
      </>
    )
  }

  return (
    <View style={{ height: 265, borderRadius: 22, overflow: 'hidden', backgroundColor: '#171717' }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(result) => onCode(result.data)}
        onMountError={() => onError('Could not open the camera. Check your camera access.')}
      />
    </View>
  )
}
