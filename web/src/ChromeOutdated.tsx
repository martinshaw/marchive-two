export function ChromeOutdated({ open, version, latest, onClose }: {
  open: boolean;
  version: string;
  latest: string;
  onClose: () => void;
}) {
  if (!open) return null;
  const installed = version || "this copy";
  const current = latest || "the current stable release";
  return (
    <div className="alert-layer">
      <div className="alert" role="dialog" aria-modal="true" aria-labelledby="chrome-outdated-title">
        <div className="alert-main">
          <h2 id="chrome-outdated-title">Google Chrome is out of date</h2>
          <p>This computer has Chrome {installed}. The current stable release is {current}. Open Chrome so it can update, then reload Marchive.</p>
          <div className="alert-actions">
            <button type="button" className="push" onClick={onClose}>OK</button>
          </div>
        </div>
      </div>
    </div>
  );
}
