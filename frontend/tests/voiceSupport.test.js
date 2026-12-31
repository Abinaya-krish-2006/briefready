import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendTranscriptText,
  isVoiceInputSupported,
  mapSpeechErrorMessage,
} from '../src/utils/voiceSupport.js';

test('isVoiceInputSupported handles unsupported and supported browsers cleanly', () => {
  assert.equal(isVoiceInputSupported({}), false);
  assert.equal(isVoiceInputSupported({ webkitSpeechRecognition: function () {} }), true);
  assert.equal(isVoiceInputSupported({ SpeechRecognition: function () {} }), true);
});

test('Test 8: mapSpeechErrorMessage returns clear permission denied guidance', () => {
  const denied = mapSpeechErrorMessage('not-allowed');
  assert.match(denied, /permission/i);
  assert.match(denied, /manually/i);

  assert.match(mapSpeechErrorMessage('no-speech'), /no speech/i);
  assert.match(mapSpeechErrorMessage('audio-capture'), /microphone/i);
  assert.match(mapSpeechErrorMessage('network'), /connection/i);
  assert.equal(mapSpeechErrorMessage('aborted'), '');
});

test('appendTranscriptText joins recognized speech cleanly without breaking existing text', () => {
  assert.equal(
    appendTranscriptText('', 'I need a portfolio website'),
    'I need a portfolio website'
  );
  assert.equal(
    appendTranscriptText('I need a portfolio website', 'with three sections.'),
    'I need a portfolio website with three sections.'
  );
  assert.equal(
    appendTranscriptText('Already spaced ', 'and a contact form.'),
    'Already spaced and a contact form.'
  );
});
