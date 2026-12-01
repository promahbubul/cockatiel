import { useEffect, useState } from 'react';

/** "Resend in 59s" timer for the code screens. Starts running when the screen opens (a code was just sent). */
export function useResendCountdown(seconds = 60) {
  const [secondsLeft, setSecondsLeft] = useState(seconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  return {
    secondsLeft,
    canResend: secondsLeft <= 0,
    start: () => setSecondsLeft(seconds),
    reset: () => setSecondsLeft(0),
  };
}
