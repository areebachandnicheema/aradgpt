import { GenerationProvider } from './types';
import { imageProvider } from './image.provider';
import { videoProvider } from './video.provider';
import { audioProvider } from './audio.provider';

export const providers: Record<'image' | 'video' | 'audio', GenerationProvider> = {
  image: imageProvider,
  video: videoProvider,
  audio: audioProvider,
};

export * from './types';
