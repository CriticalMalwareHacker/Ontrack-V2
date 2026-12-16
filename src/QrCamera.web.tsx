import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import type { QrCameraProps } from './QrCamera'
import { Button, T, useApp } from './ui'

export function QrCamera({ onCode, onError }: QrCameraProps) {
  const { p } = useApp()
  const [enabled, setEnabled] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const handlers = useRef({ onCode, onError })
  useEffect(() => {
    handlers.current = { onCode, onError }
  }, [onCode, onError])

  useEffect(() => {
    if (!enabled) return
    const player = video.current
    if (!player) return
    let cancelled = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    const stop = () => {
      if (timer !== undefined) clearInterval(timer)
      stream?.getTracks().forEach((track) => track.stop())
      player.srcObject = null
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera unavailable')
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      if (cancelled) return stop()
      player!.srcObject = stream
      await player!.play()
      if (cancelled) return
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw Error('Image capture unavailable')
      timer = setInterval(() => {
        if (!player!.videoWidth || player!.readyState < 2) return
        const scale = Math.min(1, 720 / Math.max(player!.videoWidth, player!.videoHeight))
        const width = Math.max(1, Math.round(player!.videoWidth * scale))
        const height = Math.max(1, Math.round(player!.videoHeight * scale))
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }
        context.drawImage(player!, 0, 0, width, height)
        const image = context.getImageData(0, 0, width, height)
        const code = jsQR(image.data, width, height, { inversionAttempts: 'dontInvert' })
        if (code) handlers.current.onCode(code.data)
      }, 220)
    }

    void start().catch(() => {
      if (cancelled) return
      stop()
      handlers.current.onError(
        'Could not open the camera. Check camera access or use the local OnTrack preview.',
      )
      setEnabled(false)
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [enabled])

  return enabled ? (
    <video
      ref={video}
      muted
      playsInline
      aria-label="Camera preview"
      style={{
        width: '100%',
        height: 265,
        objectFit: 'cover',
        borderRadius: 22,
        backgroundColor: '#171717',
      }}
    />
  ) : (
    <>
      <T color={p.sub}>Allow camera access to scan a timetable.</T>
      <Button
        text="Allow camera"
        onPress={() => {
          handlers.current.onError('')
          setEnabled(true)
        }}
      />
    </>
  )
}
