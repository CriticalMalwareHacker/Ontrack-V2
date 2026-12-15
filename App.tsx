import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  View,
  Text,
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useFonts } from 'expo-font'
import { Audiowide_400Regular } from '@expo-google-fonts/audiowide'
import { House, Calendar, UserRoundCheck, Bell, X } from './src/icons'
import { Home } from './src/Home'
import { Schedule, Editor } from './src/Schedule'
import { Attendance, Report } from './src/Attendance'
import { Profile, Alerts, Avatar } from './src/Profile'
import { FloorMap } from './src/Map'
import {
  AppContext,
  useApp,
  palette,
  Enter,
  T,
  Tap,
  IconButton,
  row,
  center,
  between,
  white,
  native,
  useReducedMotion,
  type Page,
  type Go,
} from './src/ui'
import { weekday, empty, sample, type Data, type Lecture } from './src/model'
import { sync } from './src/reminders'

type Route = { page: Page; lecture?: Lecture; room?: string; level?: number; day?: number }
const tabs = ['home', 'schedule', 'attendance'] as const
const storeKey = 'ontrack-v1'
function Header() {
  const { p, data, go, demo, toggleDemo } = useApp()
  return (
    <View style={{ ...between, paddingHorizontal: 21, paddingVertical: 10, gap: 8 }}>
      <Tap label="Profile" style={{ ...row, gap: 10, flex: 1 }} onPress={() => go('profile')}>
        <Avatar />
        <View style={{ flex: 1 }}>
          {!!data.profile.name && (
            <T lines={1} size={14}>
              {data.profile.name}
            </T>
          )}
          {!!data.profile.semester && (
            <T color={p.sub} size={12} lines={1}>
              {data.profile.semester}
            </T>
          )}
        </View>
      </Tap>
      {demo && (
        <Tap
          onPress={toggleDemo}
          style={{ ...row, padding: 8, gap: 4, borderRadius: 20, backgroundColor: p.field }}
        >
          <T size={12}>Exit sample</T>
          <X color={p.ink} size={14} />
        </Tap>
      )}
      <IconButton size={40} bg={p.card} label="Notifications" onPress={() => go('alerts')}>
        <Bell size={21} color={p.ink} />
        {data.classes.length > 0 && (
          <View
            style={{
              position: 'absolute',
              backgroundColor: '#FFBD18',
              width: 9,
              height: 9,
              borderRadius: 9,
              top: -8,
              right: 1,
            }}
          />
        )}
      </IconButton>
    </View>
  )
}
function Nav({ index }: { index: number }) {
  const { go, p, reduced } = useApp(),
    ins = useSafeAreaInsets(),
    [w, set] = useState(0),
    v = useRef(new Animated.Value(index)).current
  useEffect(() => {
    if (reduced) v.setValue(index)
    else
      Animated.spring(v, {
        toValue: index,
        speed: 21,
        bounciness: 4,
        useNativeDriver: native,
      }).start()
  }, [index, reduced, v])
  return (
    <View
      style={{
        backgroundColor: p.nav,
        paddingBottom: Math.max(ins.bottom, 10),
        paddingTop: 10,
        paddingHorizontal: 20,
      }}
    >
      <View onLayout={(e) => set(e.nativeEvent.layout.width / 3)} style={{ ...row, height: 61 }}>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 84,
            height: 61,
            left: (w - 84) / 2,
            borderRadius: 34,
            backgroundColor: p.blue,
            transform: [{ translateX: Animated.multiply(v, w) }],
          }}
        />
        {tabs.map((name, i) => {
          const Icon = [House, Calendar, UserRoundCheck][i]
          return (
            <Tap
              key={name}
              label={['Home', 'Schedule', 'Attendance'][i]}
              selected={i === index}
              onPress={() => go(name)}
              style={{ flex: 1, ...center, height: 61 }}
            >
              <Icon size={27} strokeWidth={1.7} color={index === i ? white : p.ink} />
            </Tap>
          )
        })}
      </View>
    </View>
  )
}
function Main() {
  const [saved, setSaved] = useState<Data>(),
    [sandbox, setSandbox] = useState<Data>(),
    [failed, setFailed] = useState(false)
  const [now, tick] = useState(new Date()),
    [day, setDay] = useState(() => weekday(new Date()) % 6),
    [date, select] = useState(new Date())
  const [stack, setStack] = useState<Route[]>([{ page: 'home' }]),
    [toast, message] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    writes = useRef(Promise.resolve()),
    ins = useSafeAreaInsets(),
    reduced = useReducedMotion()
  const route = stack[stack.length - 1],
    page = route.page
  const data = sandbox ?? saved ?? empty,
    p = palette(data.dark)
  function notify(s: string) {
    message(s)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => message(''), 3500)
  }
  useEffect(() => {
    AsyncStorage.getItem(storeKey)
      .then((raw) => {
        const loaded = raw ? { ...empty, ...JSON.parse(raw) } : empty
        const { name = '', semester = '' } = loaded.profile ?? {}
        setSaved({ ...loaded, profile: { name, semester } })
      })
      .catch(() => setFailed(true))
    const id = setInterval(() => tick(new Date()), 20000)
    return () => {
      clearInterval(id)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])
  useEffect(() => {
    if (!saved) return
    const text = JSON.stringify(saved)
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(storeKey, text))
      .catch(() => notify('Could not save changes to this device.'))
  }, [saved])
  useEffect(() => {
    if (!saved || !native) return
    sync(saved.classes, saved.lead, saved.reminders).catch(() => {
      if (saved.reminders) {
        setSaved((old) => old && { ...old, reminders: false })
        notify('Could not schedule reminders. Check notification permissions and class count.')
      }
    })
  }, [saved?.classes, saved?.lead, saved?.reminders])
  const go: Go = (page, opts) => {
    if (tabs.some((t) => t === page)) {
      setStack([{ page }])
      return
    }
    setStack((old) => [...old, { page, ...opts }])
  }
  function back() {
    setStack((old) => (old.length > 1 ? old.slice(0, -1) : [{ page: 'home' }]))
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 'home') return false
      back()
      return true
    })
    return () => sub.remove()
  }, [page])
  const update = (changes: Partial<Data>) =>
    (sandbox ? setSandbox : setSaved)((old) => old && { ...old, ...changes })
  const toggleDemo = () => {
    setSandbox(sandbox ? undefined : { ...sample(now), dark: data.dark })
    setDay(weekday(now) % 6)
    select(now)
    go('home')
  }
  if (failed)
    return (
      <View style={{ ...center, flex: 1, padding: 36 }}>
        <Text>
          OnTrack could not read your saved data. Reopen the app to retry. Your data has not been
          overwritten.
        </Text>
      </View>
    )
  if (!saved) return <ActivityIndicator style={{ flex: 1 }} />
  const index =
    page === 'map'
      ? 1
      : page === 'report'
        ? 2
        : page === 'editor'
          ? 1
          : Math.max(
              0,
              tabs.findIndex((t) => t === stack[0].page),
            )
  return (
    <AppContext.Provider
      value={{ data, now, update, p, go, back, notify, demo: !!sandbox, toggleDemo, reduced }}
    >
      <StatusBar style={data.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: p.dark ? '#0D0D0F' : '#D4D6DC' }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            width: '100%',
            alignSelf: 'center',
            maxWidth: 510,
            flex: 1,
            paddingTop: ins.top + (native ? 3 : 10),
            backgroundColor: p.bg,
          }}
        >
          {page !== 'profile' && page !== 'alerts' && <Header />}
          <Enter key={page + String(!!sandbox)}>
            {page === 'home' ? (
              <Home
                showAttendance={(date) => {
                  select(date)
                  go('attendance')
                }}
              />
            ) : page === 'schedule' ? (
              <Schedule day={day} setDay={setDay} />
            ) : page === 'editor' ? (
              <Editor lecture={route.lecture} day={route.day} onSaved={setDay} />
            ) : page === 'attendance' ? (
              <Attendance date={date} select={select} />
            ) : page === 'report' ? (
              <Report date={date} select={select} />
            ) : page === 'map' ? (
              <FloorMap room={route.room} level={route.level} />
            ) : page === 'alerts' ? (
              <Alerts />
            ) : (
              <Profile />
            )}
          </Enter>
          <Nav index={index} />
          {!!toast && (
            <View
              pointerEvents="none"
              accessibilityLiveRegion="polite"
              style={{
                position: 'absolute',
                bottom: ins.bottom + 92,
                alignSelf: 'center',
                backgroundColor: p.ink,
                paddingHorizontal: 18,
                paddingVertical: 13,
                borderRadius: 22,
                maxWidth: '90%',
              }}
            >
              <T size={15} color={p.bg}>
                {toast}
              </T>
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </AppContext.Provider>
  )
}
export default function App() {
  const [ready, error] = useFonts({
    Audiowide: Audiowide_400Regular,
    SatoshiRegular: require('./assets/Satoshi-Regular.ttf'),
    SatoshiMedium: require('./assets/Satoshi-Medium.ttf'),
    SatoshiBold: require('./assets/Satoshi-Bold.ttf'),
  })
  return (
    <SafeAreaProvider>
      {ready || error ? (
        <Main />
      ) : (
        <ActivityIndicator style={{ flex: 1, backgroundColor: '#161616' }} />
      )}
    </SafeAreaProvider>
  )
}
