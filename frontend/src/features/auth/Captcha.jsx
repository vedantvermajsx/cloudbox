/**
 * Self-hosted proof-of-work CAPTCHA widget using altcha.
 */

import { useEffect, useRef } from "react";
import "altcha";

const CHALLENGE_URL = `${import.meta.env.VITE_API_URL}/auth/challenge`;

export function Captcha({ resetKey, onToken }) {
  const ref = useRef(),
    onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onVerified = (e) => onTokenRef.current(e.detail.payload);
    const onState = (e) => {
      if (e.detail.state !== "verified") onTokenRef.current("");
    };
    el.addEventListener("verified", onVerified);
    el.addEventListener("statechange", onState);
    return () => {
      el.removeEventListener("verified", onVerified);
      el.removeEventListener("statechange", onState);
    };
  }, []);
  // a new answer is needed after every failed attempt
  useEffect(() => {
    if (resetKey > 0) ref.current?.reset();
  }, [resetKey]);
  return (
    <div className="min-h-[78px]">
      <altcha-widget ref={ref} challenge={CHALLENGE_URL} name="altcha" />
    </div>
  );
}
