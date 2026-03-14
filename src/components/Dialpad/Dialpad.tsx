// ============================================================
// Dialpad — touch-tone style dial pad + number input
// ============================================================

import { useState } from 'react';
import { usePhone } from '../../hooks';
import './Dialpad.css';

const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['*', '0', '#'],
];

export function Dialpad() {
  const { makeCall, sendDtmf, currentCall } = usePhone();
  const [number, setNumber] = useState('');

  const handleKey = (key: string) => {
    if (currentCall?.state === 'connected') {
      sendDtmf(key);
    }
    setNumber((prev) => prev + key);
  };

  const handleCall = () => {
    if (number.trim()) {
      makeCall(number.trim());
      setNumber('');
    }
  };

  const handleBackspace = () => {
    setNumber((prev) => prev.slice(0, -1));
  };

  return (
    <div className="dialpad">
      <div className="dialpad-display">
        <input
          type="text"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="Enter number…"
        />
        {number && (
          <button className="dialpad-backspace" onClick={handleBackspace}>
            &#9003;
          </button>
        )}
      </div>

      <div className="dialpad-keys">
        {KEYS.map((row, ri) => (
          <div key={ri} className="dialpad-row">
            {row.map((key) => (
              <button key={key} className="dialpad-key" onClick={() => handleKey(key)}>
                {key}
              </button>
            ))}
          </div>
        ))}
      </div>

      {!currentCall && (
        <button
          className="dialpad-call-btn"
          disabled={!number.trim()}
          onClick={handleCall}
        >
          &#128222; Call
        </button>
      )}
    </div>
  );
}
