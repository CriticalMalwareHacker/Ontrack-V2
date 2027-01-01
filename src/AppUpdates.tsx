import { useEffect, useRef, useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { File, Paths } from 'expo-file-system'
import { expo } from '../app.json'
import { latestBuild, releasePage, releasesUrl, type Update } from './releases'
import { Button, T, useApp } from './ui'

const installer =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<{
        installedBuild(): number
        install(digest: string): Promise<'invalid' | 'older' | 'permission' | 'opened'>
      }>('OnTrackUpdates')
    : null

export function AppUpdates() {
  const { p } = useApp()
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [update, setUpdate] = useState<Update>()
  const [ready, setReady] = useState(false)
  const active = useRef(true)
  const build = installer?.installedBuild() ?? expo.android.versionCode
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  async function check() {
    setBusy('Checking GitHub…')
    setMessage('')
    setReady(false)
    setUpdate(undefined)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(releasesUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/vnd.github+json' },
      })
      if (!response.ok) throw Error()
      const latest = latestBuild(await response.json())
      if (!latest) setMessage('No compatible Android release found. Check GitHub for details.')
      else if (latest.build > build) {
        setUpdate(latest)
        setMessage(
          'Android ' +
            latest.version +
            ' · Build ' +
            latest.build +
            ' · ' +
            (latest.size / 1e6).toFixed(1) +
            ' MB',
        )
      } else
        setMessage(
          'No newer Android build. Latest on GitHub is ' +
            latest.version +
            ' (build ' +
            latest.build +
            ').',
        )
    } catch {
      setMessage('Could not check GitHub. Check your connection or try again later.')
    } finally {
      clearTimeout(timer)
      setBusy('')
    }
  }
  async function install() {
    if (!installer || !update) return
    try {
      const file = new File(Paths.cache, 'ontrack-update.apk')
      if (!ready || !file.exists) {
        setBusy('Downloading update…')
        await File.downloadFileAsync(update.url, file, { idempotent: true })
        setReady(true)
      }
      if (!active.current) return
      setBusy('Verifying update…')
      const result = await installer.install(update.digest)
      if (result === 'invalid' || result === 'older') {
        setReady(false)
        setUpdate(undefined)
        setMessage(
          result === 'invalid'
            ? 'Verification failed. Installation blocked.'
            : 'This APK is not newer than your installed build.',
        )
        file.delete()
      } else
        setMessage(
          result === 'permission'
            ? 'Allow installs from OnTrack in Android settings, then return and tap Install update.'
            : 'Confirm the update in Android. If you cancelled, tap Install update to retry.',
        )
    } catch {
      setReady(false)
      setMessage('Could not download or open the update. Try again or view the release on GitHub.')
    } finally {
      setBusy('')
    }
  }
  return (
    <View style={{ padding: 16, borderRadius: 24, gap: 12, backgroundColor: p.card }}>
      <T size={20} font="bold">
        App updates
      </T>
      <T size={14} color={p.sub}>
        OnTrack {expo.version} · Build {build}
        {installer ? '' : ' · Preview'}
      </T>
      {!installer && (
        <T size={14} color={p.sub}>
          You can check GitHub here. Install updates from the Android app.
        </T>
      )}
      {!!message && <T size={14}>{message}</T>}
      {update && installer && !busy && (
        <Button text={ready ? 'Install update' : 'Download and install'} onPress={install} />
      )}
      <Button
        muted={!!update}
        text={busy || 'Check for updates'}
        disabled={!!busy}
        onPress={check}
      />
      {!!message && !busy && (
        <Button
          muted
          text="View GitHub releases"
          onPress={() =>
            void Linking.openURL(releasePage).catch(() => setMessage('Could not open GitHub.'))
          }
        />
      )}
    </View>
  )
}
