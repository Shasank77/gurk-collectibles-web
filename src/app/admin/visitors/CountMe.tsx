"use client";

import { useEffect, useState } from "react";
import { NO_TRACK_KEY } from "@/components/Analytics";

/** Lets the owner stop their own browsing being counted, per device (phone and computer each need it once). */
export function CountMe() {
  const [off, setOff] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      setOff(localStorage.getItem(NO_TRACK_KEY) === "1");
    } catch {
      setOff(false);
    }
  }, []);
  if (off === null) return null;
  function toggle() {
    try {
      if (off) localStorage.removeItem(NO_TRACK_KEY);
      else localStorage.setItem(NO_TRACK_KEY, "1");
    } catch {
      return;
    }
    setOff(!off);
  }
  return (
    <p className="text-sm text-muted">
      {off ? "Your visits on this device are not counted." : "Your own visits on this device are being counted."}{" "}
      <button type="button" onClick={toggle} className="text-brand underline">
        {off ? "Count them again" : "Don't count me on this device"}
      </button>
    </p>
  );
}
