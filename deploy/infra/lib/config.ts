import type { Construct } from "constructs";

/**
 * Context helpers. Every deploy-time choice comes from `cdk.json` context or
 * `--context key=value`, never from a lookup against the account, so
 * `cdk synth` runs offline and the template is reproducible.
 */

export const REGION = "us-east-2";
/** Hardcoded so synth never needs an AZ lookup. */
export const AZS = ["us-east-2a", "us-east-2b"];
/** Every physical name starts with this, so nothing collides with gridspan-recovery-* in the same account. */
export const PREFIX = "liftoffsoon-poweredge";

export type Stage = "staging" | "production";
export const STAGES: Stage[] = ["staging", "production"];

export const TAGS = {
  Project: "LiftOffSoon",
  Application: "PowerEdge",
  ManagedBy: "cdk",
};

/** App secret keys. Each becomes an ECS secret env var of the same name. Values are filled by the operator. */
export const APP_SECRET_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ADMIN_TOKEN",
  "PII_KEY",
  "RESEND_API_KEY",
  "RESEND_AUDIENCE_ID",
  "HUBSPOT_ACCESS_TOKEN",
  "ANTHROPIC_API_KEY",
  "COACH_SECRET",
  "GOOGLE_SOLAR_API_KEY",
  "GOOGLE_MAPS_API_KEY",
  "BATCHDATA_API_KEY",
  "PLAID_CLIENT_ID",
  "PLAID_SECRET",
  "JOBBER_API_TOKEN",
  "LEAD_WEBHOOK_URL",
  "CALLRAIL_API_KEY",
  "CALLRAIL_TEXT_FROM",
] as const;

/**
 * FROZEN. The keys written into a brand-new secret, as placeholders.
 *
 * Never edit this list. CloudFormation regenerates the whole secret whenever
 * this template changes, which replaces every real value with a placeholder.
 * That happened on 2026-11-23 when two keys were added: the live site lost its
 * database connection for about five minutes until the previous secret
 * version was restored.
 *
 * To add a key: 1) add it to the live secret first (deploy/scripts/
 * set-secrets.sh, or an empty value), 2) add it to APP_SECRET_KEYS so the task
 * receives it, 3) run `cdk diff` and confirm AppSecret is not in the changes.
 */
export const SECRET_TEMPLATE_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ADMIN_TOKEN",
  "PII_KEY",
  "RESEND_API_KEY",
  "RESEND_AUDIENCE_ID",
  "HUBSPOT_ACCESS_TOKEN",
  "ANTHROPIC_API_KEY",
  "COACH_SECRET",
  "GOOGLE_SOLAR_API_KEY",
  "GOOGLE_MAPS_API_KEY",
  "BATCHDATA_API_KEY",
  "PLAID_CLIENT_ID",
  "PLAID_SECRET",
  "JOBBER_API_TOKEN",
  "LEAD_WEBHOOK_URL",
  "CALLRAIL_API_KEY",
  "CALLRAIL_TEXT_FROM",
] as const;

/** Placeholder written into new secrets. The app must never run with it in production. */
export const PLACEHOLDER = "REPLACE_ME";

export function ctx(scope: Construct, key: string, fallback?: string): string | undefined {
  const v = scope.node.tryGetContext(key);
  if (v === undefined || v === null || v === "") return fallback;
  return String(v);
}

export function ctxRequired(scope: Construct, key: string, hint: string): string {
  const v = ctx(scope, key);
  if (!v) throw new Error(`Missing required context "${key}". ${hint}`);
  return v;
}

export function stageTitle(stage: Stage) {
  return stage === "staging" ? "Staging" : "Production";
}
