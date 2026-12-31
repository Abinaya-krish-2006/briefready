import { useEffect, useRef, useState } from 'react';
import {
  appendTranscriptText,
  getSpeechRecognitionConstructor,
  isVoiceInputSupported,
  mapSpeechErrorMessage,
} from '../utils/voiceSupport.js';

export default function VoiceInputButton({
  currentText,
  onTranscriptUpdate,
  onCancelRestore,
  disabled = false,
  lang = 'en-IN',
}) {
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');
  const accumulatedRef = useRef('');
  const cancelledRef = useRef(false);

  const [supported] = useState(() => isVoiceInputSupported());
  const [isListening, setIsListening] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const handleStart = () => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setVoiceError(
        'Voice input is not supported in this browser. Try Chrome or Edge, or type your request manually.'
      );
      return;
    }

    setVoiceError('');
    setInterimText('');
    setIsStarting(true);
    cancelledRef.current = false;
    baseTextRef.current = currentText;
    accumulatedRef.current = '';

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onstart = () => {
        setIsStarting(false);
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (cancelledRef.current) return;
        let finalChunk = '';
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += piece;
          } else {
            interim += piece;
          }
        }

        if (finalChunk.trim()) {
          accumulatedRef.current = appendTranscriptText(
            accumulatedRef.current,
            finalChunk
          );
          const merged = appendTranscriptText(
            baseTextRef.current,
            accumulatedRef.current
          );
          onTranscriptUpdate(merged);
        }

        setInterimText(interim.trim());
      };

      recognition.onerror = (event) => {
        setIsStarting(false);
        setIsListening(false);
        setInterimText('');
        const msg = mapSpeechErrorMessage(event.error);
        if (msg) {
          setVoiceError(msg);
        }
      };

      recognition.onend = () => {
        setIsStarting(false);
        setIsListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsStarting(false);
      setIsListening(false);
      setVoiceError(
        'Could not start microphone listening. Check browser permissions or continue typing manually.'
      );
    }
  };

  const handleStop = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
      }
    }
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
    }
    setIsStarting(false);
    setIsListening(false);
    setInterimText('');
    onCancelRestore(baseTextRef.current);
  };

  if (!supported) {
    return (
      <div className="voice-inline-wrapper">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled
          title="Voice input requires a browser supporting Web Speech API (e.g., Chrome or Edge)."
        >
          Voice unavailable
        </button>
      </div>
    );
  }

  return (
    <div className="voice-inline-wrapper">
      {!isListening && !isStarting ? (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleStart}
          disabled={disabled}
          aria-label="Start voice input"
          title="Speak your client request instead of typing"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
          Voice Input
        </button>
      ) : (
        <div className="voice-active-group" role="status" aria-live="polite">
          <span className="voice-listening-pill">
            <span className="voice-live-dot" aria-hidden="true" />
            {isStarting ? 'Starting mic…' : 'Listening…'}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleStop}
          >
            Stop
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleCancel}
          >
            Cancel
          </button>
        </div>
      )}

      {interimText && (
        <span className="voice-interim-text" aria-live="polite">
          Hearing: “{interimText}”
        </span>
      )}

      {voiceError && (
        <div className="voice-error-note" role="alert">
          {voiceError}
        </div>
      )}
    </div>
  );
}
