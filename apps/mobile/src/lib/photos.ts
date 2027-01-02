import { type FileUIPart, generateId } from 'ai'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

/** The generated filename tells photos apart, even when the same one is added twice. */
export type Photo = FileUIPart & { filename: string }

const MAX_WIDTH = 1280

/** Shrinks a photo so it reads well to Etta and fits comfortably in one request. */
export const toPhotoPart = async (uri: string): Promise<Photo> => {
  const original = await ImageManipulator.manipulate(uri).renderAsync()
  const image =
    original.width > MAX_WIDTH
      ? await ImageManipulator.manipulate(uri).resize({ width: MAX_WIDTH }).renderAsync()
      : original
  const { base64 } = await image.saveAsync({
    base64: true,
    compress: 0.6,
    format: SaveFormat.JPEG,
  })
  if (!base64) throw new Error('Could not read photo')
  return {
    type: 'file',
    filename: `${generateId()}.jpg`,
    mediaType: 'image/jpeg',
    url: `data:image/jpeg;base64,${base64}`,
  }
}
