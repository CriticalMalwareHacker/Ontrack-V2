import React, { useRef, useState } from 'react'
import { View, ScrollView } from 'react-native'
import {
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Users,
  MoveUpRight,
  MoveDownLeft,
  RotateCcw,
  Minus,
  Plus,
  Maximize2,
  ArrowDown,
  ArrowUp,
} from './icons'
import { floors, searchRooms, floorName } from './floors'
import { T, Tap, IconButton, Field, useApp, center, between, row, Sheet, white } from './ui'
export function FloorMap({ room = '', level }: { room?: string; level?: number }) {
  const { p, back } = useApp(),
    match = searchRooms(room),
    initial =
      level !== undefined
        ? match.find((r) => r.i === level)
        : match.length === 1 || match[0]?.name.toLowerCase() === room.toLowerCase()
          ? match[0]
          : undefined
  const [floor, setFloor] = useState(initial?.i ?? 1),
    [highlight, setHighlight] = useState(initial?.name ?? ''),
    [query, setQuery] = useState(initial ? '' : room),
    [picker, setPicker] = useState(false),
    [flipped, setFlipped] = useState(false),
    [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(360)
  const h = useRef<React.ComponentRef<typeof ScrollView>>(null),
    v = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const f = floors[floor],
    s = (width / 360) * zoom
  const across = flipped ? 'row-reverse' : 'row'
  const along = flipped ? 'column-reverse' : 'column'
  function wing(top: number, bottom: number) {
    return {
      flexDirection: along as 'column' | 'column-reverse',
      paddingTop: (flipped ? bottom : top) * s,
      paddingBottom: (flipped ? top : bottom) * s,
    }
  }
  function reset() {
    setZoom(1)
    h.current?.scrollTo({ x: 0 })
    v.current?.scrollTo({ y: 0 })
  }
  function choose(i: number, name = '') {
    setFloor(i)
    setHighlight(name)
    setQuery('')
    setPicker(false)
    reset()
  }
  function tile(name: string, i: number) {
    const Symbol = (
      { WC: Users, Exit: DoorOpen, Up: MoveUpRight, Down: MoveDownLeft } as Record<
        string,
        typeof Users | undefined
      >
    )[name]
    const marked = highlight === name,
      fill = marked ? p.bright : name === 'Mini Auditorium' ? p.blue : p.room
    const wide = name.length > 14
    if (!name.trim()) return <View key={i} style={{ flex: 1 }} />
    return (
      <Tap
        key={i}
        label={name}
        onPress={() => setHighlight(marked ? '' : name)}
        style={{
          flex: Symbol
            ? 0.65
            : floor === 8 && name === 'Library'
              ? 5
              : floor === 0 && name === 'Mini Auditorium'
                ? 3
                : wide
                  ? 1.3
                  : 1,
          ...center,
          backgroundColor: fill,
          borderRadius: 10 * s,
          padding: 2 * s,
          borderWidth: marked ? 2 : 0,
          borderColor: p.accent,
        }}
      >
        {Symbol ? (
          <Symbol color={marked ? white : p.ink} size={19 * s} />
        ) : (
          <T
            lines={4}
            size={(wide ? 9 : name.length > 8 ? 10 : 11) * s}
            color={marked || name === 'Mini Auditorium' ? white : p.ink}
            style={{ textAlign: 'center' }}
          >
            {/^(CR|CL|CC|TR) /.test(name) ? 'E. ' + name : name}
          </T>
        )}
      </Tap>
    )
  }
  const FromBhagubhai = flipped ? ArrowUp : ArrowDown,
    FromCooper = flipped ? ArrowDown : ArrowUp
  const lift = (
    <View
      style={{
        ...between,
        backgroundColor: p.room,
        borderRadius: 15,
        height: 26 * s,
        paddingHorizontal: 7,
      }}
    >
      <T size={10 * s}>▲</T>
      <T size={12 * s}>Lift</T>
      <T size={10 * s}>▼</T>
    </View>
  )
  return (
    <View style={{ flex: 1, paddingHorizontal: 18, gap: 10 }}>
      <View style={{ ...row, gap: 4 }}>
        <IconButton label="Back" size={34} onPress={back}>
          <ChevronLeft color={p.ink} />
        </IconButton>
        <View style={{ flex: 1 }}>
          <Field
            placeholder="Search rooms"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={{ minHeight: 41, paddingVertical: 9 }}
          />
        </View>
        <View style={{ ...row, backgroundColor: p.field, borderRadius: 30 }}>
          <IconButton label="Previous floor" size={38} onPress={() => choose((floor + 9) % 10)}>
            <ChevronLeft size={19} color={p.ink} />
          </IconButton>
          <Tap label="Choose floor" style={{ padding: 6 }} onPress={() => setPicker(true)}>
            <T font="bold">{f.label}</T>
          </Tap>
          <IconButton label="Next floor" size={38} onPress={() => choose((floor + 1) % 10)}>
            <ChevronRight size={19} color={p.ink} />
          </IconButton>
        </View>
      </View>
      {query.trim() ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          {!searchRooms(query).length && <T>No matching room. Try a number like 604.</T>}
          {searchRooms(query).map((r) => (
            <Tap
              key={r.i + r.name}
              onPress={() => choose(r.i, r.name)}
              style={{ ...between, padding: 16, borderRadius: 18, backgroundColor: p.card }}
            >
              <T style={{ flex: 1 }}>{r.name}</T>
              <T color={p.sub}>{floorName(r.i)}</T>
            </Tap>
          ))}
        </ScrollView>
      ) : (
        <>
          <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <ScrollView
              ref={v}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            >
              <ScrollView
                ref={h}
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
              >
                <View
                  style={{
                    flexDirection: along,
                    width: 360 * s,
                    height: 535 * s,
                    padding: 10 * s,
                    gap: 6 * s,
                    backgroundColor: p.map,
                    borderRadius: 22 * s,
                  }}
                >
                  <View
                    style={{
                      ...row,
                      flexDirection: across,
                      alignItems: 'stretch',
                      height: 60 * s,
                      gap: 4 * s,
                    }}
                  >
                    {f.top.map(tile)}
                  </View>
                  <View
                    style={{ ...between, flexDirection: across, alignItems: 'stretch', flex: 1 }}
                  >
                    <View
                      style={{
                        width: 70 * s,
                        gap: 5 * s,
                        ...wing(
                          floor === 0 || floor === 8 ? 0 : 36,
                          [0, 2, 8, 9].includes(floor) ? 0 : 35,
                        ),
                      }}
                    >
                      {f.west.map(tile)}
                    </View>
                    <View style={{ flexDirection: along, width: 132 * s, gap: 6 * s }}>
                      <View style={{ ...center, flexDirection: along, height: 36 * s }}>
                        <T size={9 * s}>Bhagubhai Lift Entrance</T>
                        <FromBhagubhai size={13 * s} color={p.ink} />
                      </View>
                      {lift}
                      {floor > 0 && (
                        <View
                          style={{
                            ...row,
                            flexDirection: across,
                            alignItems: 'stretch',
                            height: 60 * s,
                            gap: 5 * s,
                          }}
                        >
                          {f.middle.slice(0, 2).map(tile)}
                        </View>
                      )}
                      <View
                        style={{
                          ...center,
                          backgroundColor: p.bright,
                          flex: 1,
                          borderRadius: 12 * s,
                        }}
                      >
                        {floor === 0 && (
                          <T color={white} size={12 * s}>
                            Cafeteria
                          </T>
                        )}
                        <T size={23 * s} color={white} style={{ textAlign: 'center' }}>
                          {floorName(floor)}
                        </T>
                      </View>
                      <View
                        style={{
                          ...row,
                          flexDirection: across,
                          alignItems: 'stretch',
                          height: 60 * s,
                          gap: 5 * s,
                        }}
                      >
                        {f.middle.slice(-2).map(tile)}
                      </View>
                      {lift}
                      <View style={{ ...center, flexDirection: along, height: 36 * s }}>
                        <FromCooper size={13 * s} color={p.ink} />
                        <T size={9 * s}>Cooper Lift Entrance</T>
                      </View>
                    </View>
                    <View
                      style={{
                        width: 70 * s,
                        gap: 5 * s,
                        ...wing([5, 7].includes(floor) ? 0 : 36, 35),
                      }}
                    >
                      {f.east.map(tile)}
                    </View>
                  </View>
                  <View
                    style={{
                      ...row,
                      flexDirection: across,
                      alignItems: 'stretch',
                      height: 60 * s,
                      gap: 5 * s,
                    }}
                  >
                    {f.bottom.map(tile)}
                  </View>
                </View>
              </ScrollView>
            </ScrollView>
          </View>
          <View style={{ ...row, justifyContent: 'center', gap: 10, paddingBottom: 8 }}>
            <IconButton
              label={flipped ? 'Switch to Cooper viewpoint' : 'Switch to Bhagubhai viewpoint'}
              onPress={() => {
                setFlipped((value) => !value)
                h.current?.scrollTo({ x: 0, animated: false })
                v.current?.scrollTo({ y: 0, animated: false })
              }}
              bg={flipped ? p.blue : p.field}
            >
              <RotateCcw color={flipped ? white : p.ink} size={19} />
            </IconButton>
            <View style={{ ...row, backgroundColor: p.field, borderRadius: 30 }}>
              <IconButton label="Zoom out" onPress={() => setZoom(Math.max(1, zoom - 0.25))}>
                <Minus color={p.ink} size={18} />
              </IconButton>
              <T font="bold" size={18}>
                {Math.round(zoom * 100)}%
              </T>
              <IconButton label="Zoom in" onPress={() => setZoom(Math.min(2.5, zoom + 0.25))}>
                <Plus color={p.ink} size={18} />
              </IconButton>
            </View>
            <IconButton label="Fit map" onPress={reset} bg={p.field}>
              <Maximize2 color={p.ink} size={19} />
            </IconButton>
          </View>
        </>
      )}
      {picker && (
        <Sheet title="Floor plans" close={() => setPicker(false)}>
          {floors.map((level, i) => (
            <Tap
              key={i}
              style={{
                padding: 13,
                borderRadius: 16,
                backgroundColor: i === floor ? p.blue : p.card,
              }}
              onPress={() => choose(i)}
            >
              <T color={i === floor ? white : p.ink}>{floorName(i)}</T>
            </Tap>
          ))}
        </Sheet>
      )}
    </View>
  )
}
