"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@selfx/ui";
import { selfxApiUrl } from "@/lib/api";

type LiveShare = { previewUrl: string; downloadUrl: string; expiresAt: string };

export default function LiveTryOnSharePage() {
  const { token } = useParams<{ token: string }>();
  const [share, setShare] = useState<LiveShare | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error();
      const response = await fetch(selfxApiUrl(`/api/v1/public/live-try-on/${token}`), { cache: "no-store" });
      if (!response.ok) throw new Error();
      const result = await response.json() as LiveShare;
      if (!result.previewUrl || !result.downloadUrl) throw new Error();
      setShare(result);
    } catch {
      setShare(null);
      setError("This session video is unavailable or has expired.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <section className="w-full max-w-xl space-y-5 rounded-xl border bg-card p-5 shadow-sm sm:p-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/selfx-logo.png" alt="SelfX" className="h-12 w-auto" />
        <h1 className="text-2xl font-semibold">Your Live Try-On video</h1>
        {loading && <p role="status">Loading your video…</p>}
        {error && <p role="alert">{error}</p>}
        {error && <Button variant="outline" onClick={() => void load()}>Retry</Button>}
        {share && !loading && (
          <>
            <video src={share.previewUrl} controls playsInline className="max-h-[65vh] w-full rounded-lg bg-black object-contain" aria-label="Your Live Try-On video" />
            <a href={share.downloadUrl} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-primary-foreground">Download video</a>
            <p className="text-sm text-muted-foreground">This private link expires after 24 hours.</p>
          </>
        )}
      </section>
    </main>
  );
}
