import { detectBrowser } from "../utils/browserDetect";

const BrowserWarning = () => {
  const { detectedName } = detectBrowser();

  return (
    <div className="browser-warning-page">
      <div className="browser-warning-card">
        <div className="browser-warning-icon">⚠</div>
        <h2>Google Chrome Required</h2>
        <p>
          This application is only supported on <strong>Google Chrome</strong>. We detected you're
          using <strong>{detectedName}</strong>, which isn't supported and may cause the test-taking
          experience (fullscreen lockdown, keyboard restrictions) to behave incorrectly.
        </p>
        <p>Please open this site in Google Chrome to continue.</p>
        <a
          className="browser-warning-btn"
          href="https://www.google.com/chrome/"
          target="_blank"
          rel="noreferrer"
        >
          Download Google Chrome
        </a>
      </div>
    </div>
  );
};

export default BrowserWarning;
