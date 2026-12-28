// Public API: feature kho ảnh & ảnh đính kèm
export { MediaScreen } from './screens/MediaScreen';
export { mediaApi } from './api/media-api';
export { AttachmentPicker } from './components/AttachmentPicker';
export { MediaUploadPanel } from './components/MediaUploadPanel';
export { QuestionImageField } from './components/QuestionImageField';
export { useDeleteMedia, useMedia, useRecordImages, syncAnswerImages } from './hooks/useMedia';
export type { MediaAttachment, UploadContext } from './types';
export { sameImageSet } from './api/answer-images';
