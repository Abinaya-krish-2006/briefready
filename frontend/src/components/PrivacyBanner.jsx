export default function PrivacyBanner() {
  return (
    <div className="privacy-notice" role="note">
      <div>
        <strong>Privacy notice:</strong> Your message is sent only to the configured AI provider
        (Gemini or Claude API) for analysis and is never saved to a database. Please remove
        passwords, API keys, payment details, or other confidential information before pasting.
      </div>
    </div>
  );
}
