import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextStyle,
  type ViewStyle,
  type TextInputProps,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X, ChevronLeft } from './icons'
import { days, type Lecture, type Data } from './model'
export function palette(dark: boolean) {
  return {
    dark,
    bg: dark ? '#161616' : '#F2F0F1',
    ink: dark ? '#F6F6F6' : '#19191B',
    sub: dark ? '#B8B8BC' : '#585861',
    card: dark ? '#202020' : '#E4E2E3',
    field: dark ? '#282828' : '#FFFFFF',
    nav: dark ? '#252525' : '#DEDDDE',
    blue: '#07428B',
    bright: '#005EBB',
    accent: dark ? '#46C7F0' : '#0068AF',
    green: dark ? '#78D689' : '#187635',
    red: dark ? '#FF8383' : '#AC303C',
    map: dark ? '#303030' : '#E3E1E2',
    room: dark ? '#202020' : '#F9F9FA',
  }
}
export type Page =
  'home' | 'schedule' | 'attendance' | 'profile' | 'editor' | 'report' | 'map' | 'alerts'
export type Go = (
  page: Page,
  options?: { lecture?: Lecture; room?: string; level?: number; day?: number },
) => void
export type Context = {
  data: Data
  update: (changes: Partial<Data>) => void
  p: ReturnType<typeof palette>
  go: Go
  back: () => void
  notify: (s: string) => void
  now: Date
  demo: boolean
  toggleDemo: () => void
  reduced: boolean
}
export const AppContext = createContext<Context>(null!)
export const useApp = () => useContext(AppContext)
export const native = Platform.OS !== 'web'
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' }
export const between: ViewStyle = { ...row, justifyContent: 'space-between' }
export const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' }
export const white = '#FFF'
const fonts = {
  body: 'SatoshiRegular',
  medium: 'SatoshiMedium',
  bold: 'SatoshiBold',
  artwork: 'Audiowide',
} as const

type Kids = { children?: React.ReactNode }
export function T({
  children,
  size = 16,
  color,
  font = 'medium',
  style,
  lines,
}: Kids & {
  size?: number
  color?: string
  font?: keyof typeof fonts
  style?: TextStyle
  lines?: number
}) {
  const { p } = useApp()
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontFamily: fonts[font],
          fontSize: size,
          color: color ?? p.ink,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  )
}
export function Tap({
  children,
  onPress,
  style,
  label,
  disabled,
  selected,
}: Kids & {
  onPress: () => void
  style?: ViewStyle
  label?: string
  disabled?: boolean
  selected?: boolean
}) {
  const { reduced } = useApp()
  const scale = useRef(new Animated.Value(1)).current
  const to = (toValue: number) => {
    if (!reduced)
      Animated.spring(scale, { toValue, speed: 32, bounciness: 3, useNativeDriver: native }).start()
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => to(0.965)}
      onPressOut={() => to(1)}
      hitSlop={3}
      style={({ pressed }) => [style, { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      <Animated.View
        style={{
          transform: [{ scale }],
          flexDirection: style?.flexDirection,
          alignItems: style?.alignItems,
          justifyContent: style?.justifyContent,
          gap: style?.gap,
          width: '100%',
        }}
      >
        {children}
      </Animated.View>
    </Pressable>
  )
}
export function Button({
  text,
  onPress,
  icon,
  muted = false,
  style,
  disabled,
}: {
  text: string
  onPress: () => void
  icon?: React.ReactNode
  muted?: boolean
  style?: ViewStyle
  disabled?: boolean
}) {
  const { p } = useApp()
  return (
    <Tap
      disabled={disabled}
      onPress={onPress}
      style={{
        ...row,
        ...center,
        gap: 9,
        minHeight: 48,
        paddingHorizontal: 18,
        borderRadius: 30,
        backgroundColor: muted ? p.field : p.blue,
        ...style,
      }}
    >
      {icon}
      <T color={muted ? p.ink : white} font="bold">
        {text}
      </T>
    </Tap>
  )
}
export function IconButton({
  label,
  children,
  onPress,
  bg,
  size = 44,
}: Kids & { label: string; onPress: () => void; bg?: string; size?: number }) {
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{ ...center, width: size, height: size, borderRadius: size / 2, backgroundColor: bg }}
    >
      {children}
    </Tap>
  )
}
export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  const { p } = useApp()
  return (
    <View style={{ gap: 9 }}>
      {label && <T size={17}>{label}</T>}
      <TextInput
        {...props}
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={p.sub}
        style={[
          {
            color: p.ink,
            backgroundColor: p.field,
            fontFamily: fonts.medium,
            fontSize: 16,
            borderRadius: 26,
            paddingHorizontal: 18,
            paddingVertical: 13,
            minHeight: 49,
          },
          props.style,
        ]}
      />
    </View>
  )
}
export function PageTitle({ children, right }: Kids & { right?: React.ReactNode }) {
  const { back, p } = useApp()
  return (
    <View style={{ ...row, gap: 4, marginLeft: -10 }}>
      <IconButton label="Back" onPress={back}>
        <ChevronLeft color={p.ink} />
      </IconButton>
      <T size={21} style={{ flex: 1, minWidth: 0 }}>
        {children}
      </T>
      {right}
    </View>
  )
}
export function Body({ children, bottom = 28 }: Kids & { bottom?: number }) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingHorizontal: 21,
        paddingTop: 8,
        gap: 19,
        paddingBottom: bottom,
      }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  )
}
export function Sheet({ children, title, close }: Kids & { title: string; close: () => void }) {
  const { p, reduced } = useApp(),
    ins = useSafeAreaInsets(),
    { height } = useWindowDimensions()
  return (
    <Modal
      transparent
      visible
      onRequestClose={close}
      animationType={reduced ? 'none' : 'fade'}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0009' }}
      >
        <Pressable style={{ flex: 1 }} accessibilityLabel="Dismiss" onPress={close} />
        <View
          style={{
            maxHeight: height * 0.88,
            width: '100%',
            maxWidth: 510,
            alignSelf: 'center',
            backgroundColor: p.bg,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            paddingBottom: ins.bottom + 18,
          }}
        >
          <View style={{ ...between, paddingHorizontal: 22, paddingVertical: 15 }}>
            <T font="bold" size={22} style={{ flex: 1 }}>
              {title}
            </T>
            <IconButton label="Close" onPress={close} bg={p.card}>
              <X color={p.ink} size={20} />
            </IconButton>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingHorizontal: 22, paddingBottom: 8 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
export function DayStrip({
  value,
  select,
  dates,
}: {
  value: number
  select: (v: number) => void
  dates?: Date[]
}) {
  const { p } = useApp()
  return (
    <View style={{ ...between, gap: 6 }}>
      {days.slice(0, dates ? 7 : 6).map((d, i) => (
        <Tap
          key={d}
          selected={value === i}
          label={d + (dates ? ' ' + dates[i].getDate() : '')}
          onPress={() => select(i)}
          style={{
            ...center,
            flex: 1,
            paddingVertical: 11,
            borderRadius: 14,
            backgroundColor: i === value ? p.blue : p.card,
          }}
        >
          <T color={i === value ? white : p.ink} font="bold" size={13}>
            {d.toUpperCase()}
          </T>
          {dates && (
            <T color={i === value ? white : p.sub} size={14}>
              {dates[i].getDate()}
            </T>
          )}
        </Tap>
      ))}
    </View>
  )
}
export function Enter({ children }: Kids) {
  const { reduced } = useApp(),
    v = useRef(new Animated.Value(reduced ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: reduced ? 0 : 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start()
  }, [v, reduced])
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  )
}
export function useReducedMotion() {
  const [value, set] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(set)
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set)
    return () => sub.remove()
  }, [])
  return value
}
