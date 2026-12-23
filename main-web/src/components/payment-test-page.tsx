"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { RegisterDialog } from "@/components/register-dialog";
import { Button } from "@/components/ui/button";
import { sessionsApi } from "@/lib/api/sessions";
import type { LiveSession } from "@/lib/api/types";
import { useSessionStore } from "@/store/session-store";

/**
 * Pays for the configured test session through the same RegisterDialog and
 * checkout as /prep-kit, so a problem in the real booking flow shows up here.
 *
 * Admins only. The backend is the real lock — it refuses the test session to
 * anyone else, both reading it and registering for it — so this check only
 * decides what to show.
 */
export function PaymentTestPage() {
  const { user, ready, restore } = useSessionStore();
  const isAdmin = Boolean(user?.roles.includes("ADMIN"));
  const [session, setSession] = useState<LiveSession | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [open, setOpen] = useState(false);
  const params = useSearchParams();
  const router = useRouter();
  const resume = params.get("register") === "1";

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    if (!isAdmin) return;
    sessionsApi
      .paymentTest()
      .then((result) => {
        setSession(result);
        setState("ready");
        if (resume && result.registrationOpen) {
          setOpen(true);
          router.replace("/testapayment", { scroll: false });
        }
      })
      .catch(() => setState("missing"));
  }, [isAdmin, resume, router]);

  const close = useCallback(() => setOpen(false), []);

  return (
    <SiteLayout>
      {session && <RegisterDialog open={open} onClose={close} session={session} />}

      <section className="mx-auto max-w-xl px-5 py-20">
        <h1 className="font-display text-3xl font-semibold text-brand-deep">Payment test</h1>

        {ready && !user && (
          <p className="mt-6 text-sm text-muted-foreground">
            This page is for JSMF admins.{" "}
            <Link href="/account/login?next=/testapayment" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>{" "}
            with an admin account to use it.
          </p>
        )}

        {ready && user && !isAdmin && (
          <p className="mt-6 text-sm text-muted-foreground">This page is for JSMF admins only.</p>
        )}

        {(!ready || (isAdmin && state === "loading")) && (
          <p className="mt-6 flex items-center gap-2 text-muted-foreground">
            <Loader2 size={18} className="animate-spin" /> Loading…
          </p>
        )}

        {isAdmin && state === "missing" && (
          <p className="mt-6 text-sm text-muted-foreground">
            No test session is set up. Publish a session and put its slug in the backend&apos;s
            PAYMENT_TEST_SESSION_SLUG.
          </p>
        )}

        {isAdmin && session && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6">
            <p className="font-semibold">{session.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              ₹{(Number(session.priceAmountMinor) / 100).toFixed(2)}
              {session.seatsRemaining !== null && ` · ${session.seatsRemaining} seats left`}
            </p>
            <Button className="mt-5 w-full" size="lg" disabled={!session.registrationOpen} onClick={() => setOpen(true)}>
              {session.registrationOpen ? "Pay now" : "Registration closed"}
            </Button>
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
