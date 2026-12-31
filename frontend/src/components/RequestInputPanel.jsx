import { useRef } from 'react';
import { OUTPUT_LANGUAGES, getSpeechLangForOutput } from '../data/languages.js';
import { SAMPLE_REQUESTS } from '../data/sampleRequests.js';
import VoiceInputButton from './VoiceInputButton.jsx';

export default function RequestInputPanel({
  value,
  onChange,
  onAnalyze,
  onClear,
  onLoadSample,
  outputLanguage = 'English',
  customLanguage = '',
  onOutputLanguageChange,
  onCustomLanguageChange,
  isLoading,
  validationError,
  maxLength = 15000,
}) {
  const textareaRef = useRef(null);
  const charCount = value.length;
  const isOverLimit = charCount > maxLength;
  const isNearLimit = !isOverLimit && charCount > maxLength * 0.85;

  let counterClass = 'char-counter';
  if (isOverLimit) counterClass += ' over-limit';
  else if (isNearLimit) counterClass += ' near-limit';

  const handleSampleChange = (event) => {
    const selectedId = event.target.value;
    if (!selectedId) return;

    if (selectedId === '__custom__') {
      onLoadSample('');
      window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
      event.target.value = '';
      return;
    }

    const found = SAMPLE_REQUESTS.find((s) => s.id === selectedId);
    if (found) {
      onLoadSample(found.text);
      window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    }
    event.target.value = '';
  };

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !isLoading) {
      event.preventDefault();
      onAnalyze();
    }
  };

  return (
    <section className="panel" aria-label="Client request input">
      <div className="panel-body">
        <div className="input-label-row">
          <div>
            <label htmlFor="client-request-input" className="input-label">
              Client Request Message
            </label>
            <div className="input-helper">
              Type your own request in any language, use voice input, or pick a ready-made sample.
            </div>
          </div>
          <div className="sample-loader">
            <VoiceInputButton
              currentText={value}
              onTranscriptUpdate={(nextText) => {
                onChange(nextText);
                textareaRef.current?.focus();
              }}
              onCancelRestore={(restoredText) => onChange(restoredText)}
              disabled={isLoading}
              lang={getSpeechLangForOutput(outputLanguage)}
            />
            {onOutputLanguageChange && (
              <>
                <label htmlFor="output-language-select" className="sr-only">
                  Brief language
                </label>
                <select
                  id="output-language-select"
                  className="select-control"
                  value={outputLanguage}
                  onChange={(e) => onOutputLanguageChange(e.target.value)}
                  disabled={isLoading}
                  title="Choose language for generated project brief and questions"
                >
                  {OUTPUT_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.code === '__custom__' ? 'Other language…' : `Language: ${lang.label}`}
                    </option>
                  ))}
                </select>
                {outputLanguage === '__custom__' && onCustomLanguageChange && (
                  <input
                    type="text"
                    className="select-control"
                    placeholder="Type language (e.g. Urdu, Thai)"
                    value={customLanguage}
                    onChange={(e) => onCustomLanguageChange(e.target.value)}
                    disabled={isLoading}
                    aria-label="Custom output language"
                    maxLength={60}
                  />
                )}
              </>
            )}
            <label htmlFor="sample-request-select" className="sr-only">
              Load a sample test case
            </label>
            <select
              id="sample-request-select"
              className="select-control"
              defaultValue=""
              onChange={handleSampleChange}
              disabled={isLoading}
            >
              <option value="">Load sample request…</option>
              <option value="__custom__">Type my own request (clear box)</option>
              {SAMPLE_REQUESTS.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          ref={textareaRef}
          id="client-request-input"
          className={`request-textarea ${validationError || isOverLimit ? 'has-error' : ''}`}
          placeholder="Type or paste what you're thinking — email, WhatsApp message, or meeting notes. English, Tamil, and Tanglish are supported. (Ctrl+Enter to analyse)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
          aria-describedby="request-char-count request-validation-msg"
          aria-invalid={Boolean(validationError || isOverLimit)}
        />

        {validationError && (
          <p id="request-validation-msg" className="input-error-text" role="alert">
            {validationError}
          </p>
        )}

        <div className="input-footer">
          <span id="request-char-count" className={counterClass}>
            {charCount.toLocaleString()} / {maxLength.toLocaleString()} characters
          </span>

          <div className="input-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClear}
              disabled={isLoading || (!value && !validationError)}
            >
              Clear Request
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onAnalyze}
              disabled={isLoading || isOverLimit}
            >
              {isLoading ? 'Analysing…' : 'Analyse Request'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
