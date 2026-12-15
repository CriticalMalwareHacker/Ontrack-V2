import { Platform } from 'react-native'
import { clock, type Lecture } from './model'
export async function permission() {
  if (Platform.OS === 'web') return false
  const N = await import('expo-notifications')
  if (Platform.OS === 'android')
    await N.setNotificationChannelAsync('lectures', {
      name: 'Class reminders',
      importance: N.AndroidImportance.HIGH,
    })
  return (await N.requestPermissionsAsync()).granted
}
let queue = Promise.resolve()
export function sync(classes: Lecture[], lead: number, enabled: boolean) {
  if (Platform.OS === 'web') return Promise.resolve()
  queue = queue
    .catch(() => {})
    .then(async () => {
      const N = await import('expo-notifications')
      N.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      })
      const scheduled = await N.getAllScheduledNotificationsAsync()
      for (const n of scheduled)
        if (n.identifier.startsWith('ontrack-'))
          await N.cancelScheduledNotificationAsync(n.identifier)
      if (!enabled) return
      if (classes.length > 60) throw Error('Reminders support up to 60 weekly classes.')
      for (const c of classes) {
        const at = (c.start - lead + 1440) % 1440
        await N.scheduleNotificationAsync({
          identifier: 'ontrack-' + c.id,
          content: {
            title: c.subject + ' · ' + c.room,
            body: 'Class starts at ' + clock(c.start),
            sound: 'default',
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.WEEKLY,
            weekday: c.day + 2 - (c.start < lead ? 1 : 0),
            hour: Math.floor(at / 60),
            minute: at % 60,
            channelId: 'lectures',
          },
        })
      }
    })
  return queue
}
