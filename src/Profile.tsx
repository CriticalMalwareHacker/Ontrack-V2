import { useState } from 'react'
import { View, Switch } from 'react-native'
import { UserRound, Sun, Moon, MapPinned, ChevronRight, BellRing } from './icons'
import {
  useApp,
  Body,
  T,
  Tap,
  Button,
  Field,
  Sheet,
  PageTitle,
  white,
  center,
  row,
  between,
  native,
} from './ui'
import { permission } from './reminders'
import { AppUpdates } from './AppUpdates'
import { clock, plus, longDate, minutes, weekday, byDay } from './model'

export function Avatar({ size = 40 }: { size?: number }) {
  const { p, data } = useApp()
  const initials = data.profile.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <View
      style={{
        ...center,
        width: size,
        height: size,
        borderRadius: size > 50 ? 20 : 40,
        backgroundColor: initials ? p.blue : p.card,
      }}
    >
      {initials ? (
        <T size={size * 0.37} font="bold" color={white}>
          {initials}
        </T>
      ) : (
        <UserRound size={size * 0.56} color={p.ink} />
      )}
    </View>
  )
}
export function Profile() {
  const { data, update, p, go, demo, toggleDemo, notify } = useApp(),
    profile = data.profile
  const [draft, set] = useState(profile),
    [editing, edit] = useState(false)
  async function toggle(enabled: boolean) {
    if (!enabled) return update({ reminders: false })
    if (!native || demo) {
      notify(
        demo ? 'Exit sample mode to enable reminders.' : 'Open the mobile app to enable reminders.',
      )
      return
    }
    try {
      if (await permission()) update({ reminders: true })
      else notify('Allow notifications in device settings first.')
    } catch {
      notify('Reminders are unavailable on this device.')
    }
  }
  return (
    <Body>
      <PageTitle>Profile</PageTitle>
      <View style={{ padding: 16, gap: 16, borderRadius: 24, backgroundColor: p.card }}>
        <View style={{ ...row, gap: 16 }}>
          <Avatar size={79} />
          <View style={{ flex: 1, gap: 4 }}>
            <T size={20} font="bold">
              {profile.name || 'Your profile'}
            </T>
            {!!profile.semester && (
              <T lines={1} size={14} color={p.sub}>
                {profile.semester}
              </T>
            )}
            {!profile.name && <T color={p.sub}>Add your name and semester</T>}
          </View>
        </View>
        <Button
          text="Edit Profile"
          onPress={() => {
            set(profile)
            edit(true)
          }}
        />
      </View>
      <View style={{ borderRadius: 24, padding: 16, backgroundColor: p.card, gap: 15 }}>
        <T size={20} font="bold">
          Daily Class Reminders
        </T>
        <View style={between}>
          <T>Notifications</T>
          <Switch
            accessibilityLabel="Class reminders"
            trackColor={{ true: '#00ACCC', false: p.field }}
            value={data.reminders}
            onValueChange={toggle}
          />
        </View>
        <T color={p.sub} size={14}>
          {!native ? 'Mobile app only · ' : ''}Remind me before
        </T>
        <View style={{ ...row, gap: 7 }}>
          {[5, 10, 15, 30].map((n) => (
            <Tap
              key={n}
              onPress={() => update({ lead: n })}
              style={{
                ...center,
                flex: 1,
                borderRadius: 20,
                paddingVertical: 11,
                backgroundColor: data.lead === n ? p.blue : p.field,
              }}
            >
              <T size={13} color={data.lead === n ? white : p.ink}>
                {n} min
              </T>
            </Tap>
          ))}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <T size={19}>Theme</T>
        <View style={{ ...row, backgroundColor: p.card, borderRadius: 30, padding: 4 }}>
          {[false, true].map((d) => {
            const Icon = d ? Moon : Sun,
              color = data.dark === d ? white : p.ink
            return (
              <Tap
                key={String(d)}
                selected={data.dark === d}
                onPress={() => update({ dark: d })}
                style={{
                  ...row,
                  ...center,
                  gap: 7,
                  borderRadius: 30,
                  padding: 13,
                  flex: 1,
                  backgroundColor: data.dark === d ? p.blue : 'transparent',
                }}
              >
                <Icon size={19} color={color} />
                <T color={color}>{d ? 'Dark' : 'Light'}</T>
              </Tap>
            )
          })}
        </View>
      </View>
      <T size={19}>Attendance target</T>
      <View style={{ ...row, gap: 7 }}>
        {[70, 75, 80, 85, 90].map((n) => (
          <Tap
            key={n}
            onPress={() => update({ target: n })}
            style={{
              ...center,
              flex: 1,
              borderRadius: 20,
              paddingVertical: 11,
              backgroundColor: data.target === n ? p.blue : p.card,
            }}
          >
            <T size={14} color={data.target === n ? white : p.ink}>
              {n}%
            </T>
          </Tap>
        ))}
      </View>
      <AppUpdates />
      <Button
        muted
        text="Floor plans"
        icon={<MapPinned color={p.ink} size={20} />}
        onPress={() => go('map')}
      />
      <Button
        muted
        text={demo ? 'Exit sample timetable' : 'Try a sample timetable'}
        onPress={toggleDemo}
      />
      <T color={p.sub} size={13} style={{ textAlign: 'center' }}>
        {demo
          ? 'Sample changes are temporary.'
          : 'Your profile, classes and attendance stay on this device.'}
      </T>
      {editing && (
        <Sheet title="Edit Profile" close={() => edit(false)}>
          {(['name', 'semester'] as const).map((k, i) => (
            <Field
              key={k}
              label={['Name', 'Semester'][i]}
              value={draft[k]}
              maxLength={k === 'semester' ? 24 : 75}
              autoCapitalize="words"
              onChangeText={(v) => set({ ...draft, [k]: v })}
            />
          ))}
          <Button
            text="Save profile"
            onPress={() => {
              update({ profile: { ...draft, name: draft.name.trim() } })
              edit(false)
            }}
          />
        </Sheet>
      )}
    </Body>
  )
}
export function Alerts() {
  const { data, p, now, go } = useApp()
  const list = Array.from({ length: 8 }, (_, n) => {
    const d = plus(now, n)
    return byDay(data.classes, weekday(d))
      .filter((c) => n || c.start >= minutes(now))
      .map((c) => ({ d, c }))
  })
    .flat()
    .slice(0, 8)
  return (
    <Body>
      <PageTitle>Notifications</PageTitle>
      <Tap
        onPress={() => go('profile')}
        style={{ ...row, gap: 12, backgroundColor: p.card, padding: 18, borderRadius: 22 }}
      >
        <BellRing size={22} color={p.accent} />
        <View style={{ flex: 1, gap: 3 }}>
          <T>Class reminders</T>
          <T color={p.sub} size={14}>
            {data.reminders ? data.lead + ' minutes before class' : 'Off · Manage in profile'}
          </T>
        </View>
        <ChevronRight color={p.sub} />
      </Tap>
      <T size={20}>Upcoming classes</T>
      {!list.length && <T color={p.sub}>Your upcoming classes will appear here.</T>}
      {list.map(({ c, d }, i) => (
        <Tap
          key={i}
          style={{ gap: 5, backgroundColor: p.card, padding: 16, borderRadius: 20 }}
          onPress={() => go('map', { room: c.room })}
        >
          <T>
            {c.subject} · {c.room}
          </T>
          <T color={p.sub}>
            {longDate(d)} · {clock(c.start)}
          </T>
        </Tap>
      ))}
    </Body>
  )
}
