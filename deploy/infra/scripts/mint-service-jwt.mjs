#!/usr/bin/env node
// Mint the service_role JWT the app sends to staging's PostgREST as
// SUPABASE_SERVICE_ROLE_KEY. Reads the HS256 secret from the environment
// variable PGRST_JWT_SECRET and writes ONLY the token to stdout, so it can be
// piped into a secret file without ever being printed to a terminal or log.
//
//   PGRST_JWT_SECRET=... node scripts/mint-service-jwt.mjs > /path/to/0600-file
//
// No expiry claim: PostgREST treats a token without "exp" as non-expiring,
// matching how Supabase service_role keys behave. Rotate by changing the
// secret in liftoffsoon/poweredge/staging/data and minting again.
import { createHmac } from "node:crypto";

const secret = process.env.PGRST_JWT_SECRET;
if (!secret || secret.length < 32) {
  console.error("PGRST_JWT_SECRET is missing or shorter than 32 characters.");
  process.exit(1);
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const head = b64({ alg: "HS256", typ: "JWT" });
const body = b64({ role: "service_role", iss: "liftoffsoon-poweredge-staging", iat: Math.floor(Date.now() / 1000) });
const sig = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
process.stdout.write(`${head}.${body}.${sig}`);
