"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { captureRefFromUrl, claimStoredRef } from "@/lib/affiliate-service";

/** Tangkap ?ref=KODE di halaman mana pun, lalu klaim begitu user login */
export function ReferralCapture() {
  const { user, unconfigured } = useAuth();

  useEffect(() => {
    captureRefFromUrl();
  }, []);

  useEffect(() => {
    if (!user || unconfigured) return;
    claimStoredRef();
  }, [user, unconfigured]);

  return null;
}
