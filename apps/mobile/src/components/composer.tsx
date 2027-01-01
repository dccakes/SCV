import Ionicons from '@expo/vector-icons/Ionicons'
import * as ImagePicker from 'expo-image-picker'
import type { ComponentProps } from 'react'
import { Alert, Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'

import { EMPTY_DRAFT, type EttaDraft, useDraft } from '@/lib/draft-context'
import { toPhotoPart } from '@/lib/photos'
import { MAX_PHOTOS } from '@/lib/share'
import { useColors } from '@/lib/theme'

type ComposerProps = { busy: boolean; onSend: (draft: EttaDraft) => void; onStop: () => void }

export function Composer({ busy, onSend, onStop }: Readonly<ComposerProps>) {
  const colors = useColors()
  const { draft, setDraft } = useDraft()
  const slotsLeft = MAX_PHOTOS - draft.photos.length
  const canSend = !busy && (draft.text.trim().length > 0 || draft.photos.length > 0)

  const addPhotos = async (pick: () => Promise<ImagePicker.ImagePickerResult>) => {
    try {
      const result = await pick()
      if (result.canceled) return
      const added = await Promise.all(result.assets.map(({ uri }) => toPhotoPart(uri)))
      setDraft((current) => ({
        ...current,
        photos: [...current.photos, ...added].slice(0, MAX_PHOTOS),
      }))
    } catch {
      Alert.alert("That photo couldn't be added", 'Try a different one.')
    }
  }

  const choosePhotos = () =>
    addPhotos(() =>
      ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: slotsLeft,
      })
    )

  const takePhoto = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) {
      Alert.alert('Camera access is off', "Turn it on in your phone's settings to take photos.")
      return
    }
    await addPhotos(() => ImagePicker.launchCameraAsync({ mediaTypes: ['images'] }))
  }

  const send = () => {
    if (!canSend) return
    onSend({ ...draft, text: draft.text.trim() })
    setDraft(() => EMPTY_DRAFT)
  }

  return (
    <View
      style={[styles.container, { backgroundColor: colors.card, borderTopColor: colors.border }]}
    >
      {draft.photos.length > 0 && (
        <ScrollView horizontal contentContainerStyle={styles.photos}>
          {draft.photos.map((photo, index) => (
            <Pressable
              key={photo.filename}
              accessibilityRole='button'
              accessibilityLabel={`Remove photo ${index + 1}`}
              onPress={() =>
                setDraft((current) => ({
                  ...current,
                  photos: current.photos.filter(({ filename }) => filename !== photo.filename),
                }))
              }
            >
              <Image source={{ uri: photo.url }} style={styles.photo} />
              <View style={[styles.remove, { backgroundColor: colors.foreground }]}>
                <Ionicons name='close' size={14} color={colors.background} />
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={styles.row}>
        <IconButton
          label='Add photos'
          icon='image-outline'
          disabled={slotsLeft === 0}
          onPress={choosePhotos}
        />
        <IconButton
          label='Take a photo'
          icon='camera-outline'
          disabled={slotsLeft === 0}
          onPress={takePhoto}
        />
        <TextInput
          accessibilityLabel='Message Etta'
          multiline
          onChangeText={(text) => setDraft((current) => ({ ...current, text }))}
          placeholder='Tell or ask Etta…'
          placeholderTextColor={colors.muted}
          style={[styles.input, { backgroundColor: colors.secondary, color: colors.foreground }]}
          value={draft.text}
        />
        {busy ? (
          <IconButton label='Stop Etta' icon='stop' filled onPress={onStop} />
        ) : (
          <IconButton label='Send' icon='arrow-up' filled disabled={!canSend} onPress={send} />
        )}
      </View>
    </View>
  )
}

type IconButtonProps = {
  label: string
  icon: ComponentProps<typeof Ionicons>['name']
  onPress: () => void
  filled?: boolean
  disabled?: boolean
}

function IconButton(props: Readonly<IconButtonProps>) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.icon,
        props.filled && { backgroundColor: colors.primary },
        (pressed || props.disabled) && styles.dimmed,
      ]}
    >
      <Ionicons
        name={props.icon}
        size={22}
        color={props.filled ? colors.onPrimary : colors.primary}
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: { borderTopWidth: StyleSheet.hairlineWidth, padding: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 16,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.4 },
  photos: { gap: 8, paddingHorizontal: 8 },
  photo: { width: 72, height: 72, borderRadius: 10 },
  remove: { position: 'absolute', top: 4, right: 4, borderRadius: 10, padding: 3 },
})
