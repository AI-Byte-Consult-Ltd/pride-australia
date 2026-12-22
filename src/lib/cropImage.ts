import type { Area } from 'react-easy-crop';

/** Avatars are shown at 128 px at most, so this stays sharp on dense screens */
const AVATAR_SIZE = 512;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not read the image'));
    image.src = src;
  });

/** Cuts the chosen square out of a picture and returns it as a JPEG file */
export const cropToSquare = async (src: string, area: Area): Promise<File> => {
  const image = await loadImage(src);
  const size = Math.max(1, Math.round(Math.min(AVATAR_SIZE, area.width)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  // JPEG has no transparency: transparent parts become white instead of black
  context.fillStyle = '#fff';
  context.fillRect(0, 0, size, size);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Could not save the cropped image');
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
};
