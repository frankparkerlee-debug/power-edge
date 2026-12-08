import { NextResponse } from "next/server";
import { refuseTestOnLive } from "@/lib/testSubmission";
import { site } from "@/lib/site";
import { sendMail } from "@/lib/sendMail";
import { enqueueLeadSequence } from "@/lib/emails";
import { scoreLead, type SpamVerdict } from "@/lib/spam";
import { insertLead } from "@/lib/db";
import { outboundAllowed, noteSuppressed } from "@/lib/runtimeMode";
import { enqueueApplicantFlow, interviewUrl, parseApplicant } from "@/lib/applicants";


/**
 * Lead handler.
 *
 * Routes every web lead two ways (per the chosen "Email + Jobber" setup):
 *   1. Emails the team instantly (via Resend if RESEND_API_KEY is set).
 *   2. Creates a request in Jobber (via JOBBER_* env vars, see TODO below).
 *
 * Until those env vars are populated it still accepts the lead and logs it,
 * so the form works in dev and never drops a customer.
 *
 * Required env (set in .env.local / hosting dashboard):
 *   RESEND_API_KEY        - Resend API key for transactional email
 *   (team notifications go to site.email; there is no env override)
 *   JOBBER_API_TOKEN      - Jobber GraphQL API access token (OAuth)
 *   (Jobber wiring is stubbed below, drop in the GraphQL mutation when ready.)
 */

export async function POST(req: Request) {
  let body: Record<string, string>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Honeypot: if the hidden field is filled, silently accept and drop.
  if (body.company_website) {
    return NextResponse.json({ ok: true });
  }

  const testEntry = refuseTestOnLive(req, body, "lead");
  if (testEntry) return testEntry;

  const name = (body.name || "").trim();
  const phone = (body.phone || "").trim();
  if (!name || !phone) {
    return NextResponse.json(
      { error: "Name and phone are required" },
      { status: 422 },
    );
  }

  const lead = {
    name,
    phone,
    email: (body.email || "").trim(),
    address: (body.address || "").trim(),
    // The main form now asks for a property address instead of a bare ZIP, so
    // pull the ZIP back out of it. Older forms and tools still post zip
    // directly, and those keep working unchanged.
    zip:
      (body.zip || "").trim() ||
      (/\b(\d{5})(?:-\d{4})?\s*$/.exec((body.address || "").trim())?.[1] ?? ""),
    service: (body.service || "").trim(),
    message: (body.message || "").trim(),
    // Which on-site form/tool produced this (e.g. roof-claim-check). From
    // leadContext({tool}); shown in the dashboard so you know where they signed up.
    tool: (body.tool || "").trim(),
    // Solar flag, informational only (panels aren't a service we offer);
    // set by the "I have solar panels" qualifier on some forms.
    solar: body.solar === "yes" ? "yes" : "",
    // Attribution, so you know which page/campaign produced the lead.
    page_path: (body.page_path || "").trim(),
    referrer: (body.referrer || "").trim(),
    utm_source: (body.utm_source || "").trim(),
    utm_medium: (body.utm_medium || "").trim(),
    utm_campaign: (body.utm_campaign || "").trim(),
    gclid: (body.gclid || "").trim(),
    receivedAt: new Date().toISOString(),
  };

  // Marketing acquisition source (how they reached the site).
  const marketing =
    [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ") ||
    lead.referrer ||
    "direct";
  // Where on the SITE they signed up, the form/tool or page path. This is what
  // the team wants to see; marketing source is appended only when it's not direct.
  const origin = lead.tool || lead.page_path || "";
  const sourceLine = origin
    ? marketing === "direct"
      ? origin
      : `${origin} · ${marketing}`
    : marketing;

  /*
   * Score it before deciding what happens to it.
   *
   * Almost nothing arriving at this form is a homeowner: of the last thirty
   * leads, two were. The rest were virtual assistant agencies, estimating
   * services, business brokers, lenders and one procurement fraud, and since
   * leads started becoming jobs they were landing in the CRM as work.
   *
   * A flagged lead is still written down, in full, with the reasons. The only
   * things it does not get are the notification email and a job. That matters
   * because the previous guard here silently dropped real people, so the
   * homeowner saw a thank you and we never knew they existed.
   *
   * Rep applications are not scored. The filter is tuned for agencies pitching
   * a roofing company, and a sales applicant writes like one: "lead
   * generation", "per month", "join your company" in a long note. Every one of
   * those would have held a real applicant in the spam view with nobody told
   * (decided 2026-11-29: every application reaches the recruiter).
   */
  const isRepApplication = /sales rep application/i.test(lead.service);
  const verdict: SpamVerdict = isRepApplication
    ? { score: 0, reasons: [], spam: false, tier: "clean" }
    : scoreLead(lead);
  /*
   * Only a clean lead (score 0) opens a job and starts the nurture sequence.
   * A suspect one (1 to 4) is still emailed to the office, with the reasons,
   * and waits for a person. Four solicitations that scored under the spam
   * line in early December became the only four jobs in the CRM and each
   * got seven follow-up emails; nobody wants to call a family office in New
   * York about their roof.
   */
  const clean = verdict.tier === "clean";
  const suspect = verdict.tier === "suspect";

  // --- 0. Durable capture (Supabase), first, so no lead is lost to an email
  // hiccup. No-ops until SUPABASE_* env is set. Best-effort (never throws).
  await insertLead({
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    address: lead.address,
    zip: lead.zip,
    service: lead.service,
    message: lead.message,
    solar: lead.solar === "yes",
    source: sourceLine,
    page_path: lead.page_path,
    referrer: lead.referrer,
    utm_source: lead.utm_source,
    utm_medium: lead.utm_medium,
    utm_campaign: lead.utm_campaign,
    gclid: lead.gclid,
    spam_score: verdict.score,
    spam_reasons: verdict.reasons.join("; ") || null,
  });

  // --- 0b. The CRM. Jobs is the system of record as of 2026-11-10. This used
  // to create a HubSpot contact; an inbound enquiry now enters the same
  // pipeline a knocked door does instead of living in a separate tool.
  // Fire-and-forget so the form returns fast, and best-effort so a CRM hiccup
  // never costs the lead row or the notification that already landed.
  void (async () => {
    try {
      const { listJobs, createJob, logEvent } = await import("@/lib/jobs");
      const addr = (lead.address || "").trim();
      const isRep = /sales rep application/i.test(lead.service || "");
      if (isRep) return; // applicants are not jobs
      if (!clean) return; // solicitation is not a roof; a suspect waits for a person
      const existing = addr
        ? (await listJobs({ limit: 500 })).find(
            (j) => j.address.trim().toLowerCase() === addr.toLowerCase(),
          )
        : null;
      if (existing) return;
      const job = await createJob({
        address: addr || `${lead.name} (no address given)`,
        owner_name: lead.name || null,
        phone: lead.phone || null,
        email: lead.email || null,
        zip: lead.zip || null,
        stage: "new",
      });
      if (job) {
        // createJob already logs a "created" row with the address. Logging the
        // source as "created" as well gave every website job two creation
        // events; this is where the lead came from, not a second birth.
        await logEvent(job.id, "lead", `Website: ${lead.service || "general"}`);
      }
    } catch {
      /* the lead row and the notification already landed */
    }
  })();

  // --- 1. Email notification -------------------------------------------------
  const resendKey = process.env.RESEND_API_KEY;
  // site.email is the single source of truth. LEAD_TO_EMAIL used to
  // override it and silently sent months of leads to a suppressed inbox.
  const to = site.email;
  /*
   * A flagged lead is written down but it does not ring the phone. The point
   * of the notification is that someone acts on it, and training the office
   * to ignore these is how a real one gets missed. They are on /admin/leads
   * under the spam filter if anyone wants to look.
   */
  if (resendKey && isRepApplication) {
    // 1a. A rep applicant is not a lead. Five people applied in November and
    // only the office inbox heard about it; nobody owned the next step. The
    // applicant now gets a confirmation and two follow-ups, and the sales lead
    // gets the handoff with call and text links (lib/applicants.ts). The
    // generic "New lead" email is skipped so the office is not told twice.
    void enqueueApplicantFlow({
      resendKey,
      applicant: parseApplicant(lead, sourceLine),
    }).catch((err) => console.error("[lead] applicant flow failed", err));
  } else if (resendKey && !verdict.spam) {
    await sendMail({
      resendKey,
      kind: "lead",
      to,
      subject: `New lead: ${lead.name}, ${lead.service || "general"}${lead.solar === "yes" ? " \u2600\ufe0f SOLAR" : ""}${suspect ? " \u00b7 check first" : ""}`,
      from: `PowerEdge Site <leads@${site.domain}>`,
      html: `
            <h2>New website lead</h2>
            ${
              suspect
                ? `<p style="background:#fff4e5;border-left:4px solid #e8a33d;padding:8px 12px"><strong>Check first.</strong> This tripped the filter (${escapeHtml(verdict.reasons.join("; "))}) but not hard enough to drop it. No job was opened and no follow-up emails were scheduled. If it is a homeowner, call them; booking the inspection opens the job.</p>`
                : ""
            }
            <p><strong>Name:</strong> ${escapeHtml(lead.name)}</p>
            <p><strong>Phone:</strong> ${escapeHtml(lead.phone)}</p>
            <p><strong>Email:</strong> ${escapeHtml(lead.email) || ", "}</p>
            <p><strong>Address:</strong> ${escapeHtml(lead.address) || ", "}</p>
            <p><strong>Service:</strong> ${escapeHtml(lead.service) || ", "}</p>
            <p><strong>Solar:</strong> ${lead.solar === "yes" ? "Yes, has panels" : ", "}</p>
            <p><strong>Message:</strong> ${escapeHtml(lead.message) || ", "}</p>
            <hr/>
            <p><strong>Source:</strong> ${escapeHtml(sourceLine)}</p>
            <p><strong>Page:</strong> ${escapeHtml(lead.page_path) || ", "}</p>
            <p style="color:#888">Received ${lead.receivedAt}</p>
          `,
    });

    // 1b. Kick off the CUSTOMER nurture funnel, a designed 5-touch sequence
    // (instant confirmation + 4 follow-ups) enqueued via Resend scheduled
    // sends. Speed-to-lead + nurture in one shot, no DB/cron. Only when they
    // gave an email. Rep applications never reach this branch (see 1a), so
    // they never get the storm-claim nurture or join the marketing audience.
    // Neither does a suspect lead: seven emails to a lead seller is seven
    // emails too many, and a homeowner the filter grazed gets a phone call.
    if (lead.email && clean) {
      const financing = /financ|stuck|out-of-pocket|out of pocket/i.test(
        lead.service,
      );
      // Fire-and-forget: the throttled sequence runs in the background on
      // Render's persistent server so the form returns immediately.
      /*
       * Up to eight emails are scheduled with the provider now, days ahead
       * (the financing one only if they said the deductible is the problem).
       * Spam never gets here (the verdict gate is above), but a lead that
       * converts or asks us to stop still needs calling back, which is what
       * /api/admin/email/cancel is for.
       */
      void enqueueLeadSequence({
        resendKey,
        to: lead.email,
        ctx: {
          firstName: lead.name.split(" ")[0] || "there",
          service: lead.service || undefined,
          solar: lead.solar === "yes",
          financing,
        },
      }).catch((err) => console.error("[lead] sequence failed", err));

      // 1c. Add the lead to the Resend audience for nurture campaigns.
      const audienceId = process.env.RESEND_AUDIENCE_ID;
      if (audienceId && !outboundAllowed()) noteSuppressed("resend:audience-add", lead.email);
      if (audienceId && outboundAllowed()) {
        try {
          await fetch(`https://api.resend.com/audiences/${audienceId}/contacts`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: lead.email,
              first_name: lead.name.split(" ")[0] || "",
              last_name: lead.name.split(" ").slice(1).join(" ") || "",
              unsubscribed: false,
            }),
          });
        } catch (err) {
          console.error("[lead] audience add failed", err);
        }
      }
    }
  } else {
    console.log("[lead] (no RESEND_API_KEY, logging only)", lead);
  }

  // --- 2. Jobber request -----------------------------------------------------
  // TODO(parker): wire the Jobber GraphQL `clientCreate` + `requestCreate`
  // mutations here once the OAuth token is available. Jobber uses a GraphQL API
  // at https://api.getjobber.com/api/graphql with a bearer token. Keeping the
  // shape ready so it's a drop-in.
  if (process.env.JOBBER_API_TOKEN && outboundAllowed()) {
    // await createJobberRequest(lead);
  }

  // --- 3. Lead webhook -------------------------------------------------------
  // Fire the full lead to a webhook (e.g. a Zapier "Catch Hook") so it can
  // trigger an INSTANT auto-text to the customer via CallRail (Message Flow /
  // Messaging) or any other automation. Speed-to-lead by SMS beats email.
  // Set LEAD_WEBHOOK_URL to a Zapier catch-hook (or Make/n8n) URL.
  const webhook = process.env.LEAD_WEBHOOK_URL;
  if (webhook && !outboundAllowed()) noteSuppressed("lead-webhook");
  if (webhook && outboundAllowed()) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead),
      });
    } catch (err) {
      console.error("[lead] webhook failed", err);
    }
  }

  // The thank-you screen offers the interview booking page to rep applicants.
  // It comes from here, at request time, because /careers is rendered at
  // build time and the image build never sees the app's runtime secrets.
  if (isRepApplication) {
    return NextResponse.json({ ok: true, bookingUrl: interviewUrl() || undefined });
  }
  return NextResponse.json({ ok: true });
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c] || c,
  );
}
