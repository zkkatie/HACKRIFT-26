// P5: first-run consent + privacy controls.
import { deleteAllData } from '../storage';

export function Consent({ onAccept }: { onAccept: () => void }) {
  return (
    <div className="card consent">
      <h2>Before we start</h2>
      <ul>
        <li>Your camera is processed <strong>on this device</strong>. Video is never uploaded or sent in calls.</li>
        <li>In calls, people see your pet's expressions and hear your voice. They never see your face.</li>
        <li>Check-ins stay on this device. You can delete everything at any time.</li>
        <li>This is not a medical tool and does not diagnose anything.</li>
      </ul>
      <button className="primary" onClick={onAccept}>I understand</button>
    </div>
  );
}

export function PrivacySettings({ onDeleted }: { onDeleted: () => void }) {
  return (
    <div className="card">
      <h2>Your data</h2>
      <p>Everything is stored locally in this browser.</p>
      <button className="danger" onClick={() => { deleteAllData(); onDeleted(); }}>Delete all my data</button>
    </div>
  );
}
