/**
 * Pure helper utilities for browser Web Speech API support and error messages.
 * Audio is never recorded or stored; recognition is strictly browser-native.
 */

export function getSpeechRecognitionConstructor(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return null;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isVoiceInputSupported(win) {
  return Boolean(getSpeechRecognitionConstructor(win));
}

export function mapSpeechErrorMessage(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser address bar, or continue typing manually.';
    case 'no-speech':
      return 'No speech was detected. Please try speaking clearly or type your request manually.';
    case 'audio-capture':
      return 'No microphone was found on this device. Connect a microphone or type your request manually.';
    case 'network':
      return 'Speech recognition could not reach the browser speech service. Check your connection or type manually.';
    case 'aborted':
      return '';
    default:
      return 'Voice input stopped unexpectedly. You can try again or continue typing manually.';
  }
}

export function appendTranscriptText(existingText, newChunk) {
  const base = String(existingText || '');
  const chunk = String(newChunk || '').trim();
  if (!chunk) return base;
  if (!base.trim()) return chunk;
  const separator = /\s$/.test(base) ? '' : ' ';
  return `${base}${separator}${chunk}`;
}
