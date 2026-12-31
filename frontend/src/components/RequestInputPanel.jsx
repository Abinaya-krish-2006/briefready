import { SAMPLE_REQUESTS } from '../data/sampleRequests.js';

export default function RequestInputPanel({
  value,
  onChange,
  onAnalyze,
  onClear,
  onLoadSample,
  isLoading,
  validationError,
  maxLength = 15000,
}) {
  const charCount = value.length;
  const isOverLimit = charCount > maxLength;
  const isNearLimit = !isOverLimit && charCount > maxLength * 0.85;

  let counterClass = 'char-counter';
  if (isOverLimit) counterClass += ' over-limit';
  else if (isNearLimit) counterClass += ' near-limit';

  const handleSampleChange = (event) => {
    const selectedId = event.target.value;
    if (!selectedId) return;
    const found = SAMPLE_REQUESTS.find((s) => s.id === selectedId);
    if (found) {
      onLoadSample(found.text);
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
          <label htmlFor="client-request-input" className="input-label">
            Client Request Message
          </label>
          <div className="sample-loader">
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
              {SAMPLE_REQUESTS.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          id="client-request-input"
          className={`request-textarea ${validationError || isOverLimit ? 'has-error' : ''}`}
          placeholder="Paste the client's email, WhatsApp message, or meeting notes here. English, Tamil, and Tanglish messages are supported. (Ctrl+Enter to analyse)"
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
