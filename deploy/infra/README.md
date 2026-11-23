# PowerEdge on AWS: infrastructure (CDK)

AWS CDK v2 (TypeScript) for the PowerEdge web app, in the **IdeaWorx** account
(`939607418011`), Lift Off Soon, region **us-east-2**. This folder has its own
`package.json`; it does not touch the app's dependencies.

The same account holds the `gridspan-recovery-*` stacks, VPC `10.44.0.0/16` and
GridSpan's ECR, ECS and RDS. Nothing here references them. Every physical name
starts with `liftoffsoon-poweredge-` and every resource is tagged
`Project=LiftOffSoon`, `Application=PowerEdge`, `Stage=<shared|staging|production>`,
`ManagedBy=cdk`.

## What gets created

| Stack | Contents |
| --- | --- |
| `LiftOffSoon-PowerEdge-Shared` | VPC `10.61.0.0/16` (us-east-2a/b, public + isolated subnets, **no NAT gateway**, S3 gateway endpoint), ECR repo `liftoffsoon/poweredge-web` (scan on push, immutable tags, keeps 20 images), SNS topic `liftoffsoon-poweredge-alarms`. Termination protection on. |
| `LiftOffSoon-PowerEdge-Staging` | ECS cluster, internet-facing ALB (HTTP→HTTPS), ACM certificate, Fargate service (ARM64, 0.5 vCPU / 1 GiB, 1 task), log group `/liftoffsoon/poweredge/staging` (30 days), 4 alarms, secret `liftoffsoon/poweredge/staging/app`. **Isolated data tier**: RDS PostgreSQL 17.9 (`db.t4g.micro`, 20 GB gp3, encrypted, TLS forced, 7-day backups, deletion protection, snapshot on delete) in isolated subnets, plus `postgrest` (v12.2.3) and `gateway` sidecars so the app keeps its Supabase-style `/rest/v1` and `/storage/v1/object` calls without touching production Supabase. Secrets `.../staging/data` and `.../staging/rds-master`. |
| `LiftOffSoon-PowerEdge-Production` | Same as staging without the data tier: the app talks to the production Supabase project. Autoscaling 1 to 3 tasks at 60% CPU, log retention 90 days, ALB deletion protection, stack termination protection. |

Tasks run in public subnets with a public IP (no NAT cost); their security group
admits port 3000 from the ALB only. `OUTBOUND_ACTIONS` is `disabled` in staging
always, and starts `disabled` in production; switching it to `enabled` is a
cutover step (context `outbound-production=enabled`, then deploy).

## Prerequisites

- Node.js 22 and npm.
- AWS CLI v2 with the `IdeaWorx` profile (`aws sts get-caller-identity --profile IdeaWorx` shows account 939607418011).
- Docker with `buildx` to build the `linux/arm64` image (see the app's handoff doc).
- The image pushed to `939607418011.dkr.ecr.us-east-2.amazonaws.com/liftoffsoon/poweredge-web:<tag>` before deploying a stage.

## Commands

```bash
cd deploy/infra
npm ci
npx tsc --noEmit
npx cdk synth --context imageTag=<tag>        # offline; no AWS calls
```

One-time bootstrap of the account/region (the operator runs this; it creates the CDK toolkit stack):

```bash
npx cdk bootstrap aws://939607418011/us-east-2 --profile IdeaWorx
```

Deploy in this order:

```bash
npx cdk deploy LiftOffSoon-PowerEdge-Shared --context imageTag=<tag> --profile IdeaWorx
# build and push the image to the ECR repo from the Shared outputs, then:
npx cdk deploy LiftOffSoon-PowerEdge-Staging --context imageTag=<tag> --profile IdeaWorx
npx cdk deploy LiftOffSoon-PowerEdge-Production --context imageTag=<tag> --profile IdeaWorx
```

`imageTag` is required for every synth and deploy (the Shared stack doesn't use
it, but the app is built as a whole). Use the git commit sha; ECR tags are immutable.

The certificate: if you don't pass `certArn-<stage>`, the stage stack requests one
for `domains-<stage>` with DNS validation and **waits until it is validated**.
Cloudflare stays the DNS provider, so copy the validation CNAMEs from the ACM
console (or `aws acm describe-certificate`) into Cloudflare as **DNS only**
(grey cloud) while the deploy is running. To avoid the wait, request the
certificate first and pass its ARN.

## Context values

Set in `cdk.json` or with `--context key=value`.

| Key | Default | Meaning |
| --- | --- | --- |
| `imageTag` | (required) | ECR image tag for the web and gateway containers, e.g. `fc27e31` |
| `account` | `939607418011` | Target account (or `CDK_DEFAULT_ACCOUNT`) |
| `stages` | `staging,production` | Which stage stacks to synthesize |
| `certArn-staging`, `certArn-production` | none | Existing ACM certificate ARNs in us-east-2 |
| `domains-staging` | `staging.poweredgetx.com` | Certificate names when no ARN is given (comma-separated) |
| `domains-production` | `poweredgetx.com,www.poweredgetx.com` | Same, production |
| `siteUrl-staging`, `siteUrl-production` | `https://staging.poweredgetx.com`, `https://poweredgetx.com` | `NEXT_PUBLIC_SITE_URL` at runtime |
| `outbound-production` | `disabled` | `enabled` only at cutover |
| `plaidEnv` | `production` | `PLAID_ENV` |
| `stagingData` | `rds` | `rds` = isolated RDS + PostgREST tier; anything else = staging uses the `SUPABASE_URL` secret (only ever point that at a non-production project) |
| `alarmEmail` | none | Subscribes an email to the alarm topic (confirm the subscription email) |

`availability-zones:account=939607418011:region=us-east-2` is pre-seeded in
`cdk.json` so synth never needs a lookup.

## Filling secrets without echoing them

Each stage has `liftoffsoon/poweredge/<stage>/app`, a JSON object whose values are
`REPLACE_ME` except `COACH_SECRET` (generated). `put-secret-value` replaces the
whole JSON, so start from the current value:

```bash
umask 077
F=$(mktemp)
aws secretsmanager get-secret-value --secret-id liftoffsoon/poweredge/production/app \
  --query SecretString --output text --profile IdeaWorx --region us-east-2 > "$F"
${EDITOR:-vi} "$F"            # replace every REPLACE_ME; keep COACH_SECRET
aws secretsmanager put-secret-value --secret-id liftoffsoon/poweredge/production/app \
  --secret-string "file://$F" --profile IdeaWorx --region us-east-2 > /dev/null
rm -P "$F" 2>/dev/null || shred -u "$F"
aws ecs update-service --cluster liftoffsoon-poweredge-production \
  --service liftoffsoon-poweredge-production --force-new-deployment \
  --profile IdeaWorx --region us-east-2 > /dev/null   # tasks read secrets at start
```

Keys: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_TOKEN`, `PII_KEY`,
`RESEND_API_KEY`, `RESEND_AUDIENCE_ID`, `HUBSPOT_ACCESS_TOKEN`, `ANTHROPIC_API_KEY`,
`COACH_SECRET`, `GOOGLE_SOLAR_API_KEY`, `GOOGLE_MAPS_API_KEY`, `BATCHDATA_API_KEY`,
`PLAID_CLIENT_ID`, `PLAID_SECRET`, `JOBBER_API_TOKEN`, `LEAD_WEBHOOK_URL`. A key
the app doesn't use in a stage can be set to an empty string. `PII_KEY` must be the
exact production value or encrypted W-9 and bank fields can't be read.

Staging differences: `SUPABASE_URL` is ignored (the task uses
`http://127.0.0.1:54321`, the gateway). `SUPABASE_SERVICE_ROLE_KEY` must be a JWT
signed with staging's `PGRST_JWT_SECRET`:

```bash
umask 077
DATA=$(aws secretsmanager get-secret-value --secret-id liftoffsoon/poweredge/staging/data \
  --query SecretString --output text --profile IdeaWorx --region us-east-2)
PGRST_JWT_SECRET=$(printf '%s' "$DATA" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).PGRST_JWT_SECRET))') \
  node scripts/mint-service-jwt.mjs > /tmp/pe-staging-service-key   # paste into the app secret, then delete
unset DATA
```

`liftoffsoon/poweredge/staging/data` also needs `PGRST_DB_URI`:
`postgres://authenticator:<password>@<RdsEndpoint output>:5432/poweredge?sslmode=require`.
The `authenticator`, `anon` and `service_role` roles are created when the staging
database is prepared (see the app's AWS-HANDOFF.md). The database sits in isolated
subnets: reach it only from a task in the staging service security group (for
example a one-off Fargate task, or ECS Exec, which is enabled on staging only).

## Rollback

- A failed deployment rolls back on its own (deployment circuit breaker with rollback).
- To go back to an earlier image: `npx cdk deploy LiftOffSoon-PowerEdge-<Stage> --context imageTag=<previous tag> --profile IdeaWorx`.
- Fastest manual path, then reconcile with the CDK deploy above:

```bash
aws ecs list-task-definitions --family-prefix liftoffsoon-poweredge-production \
  --sort DESC --max-items 5 --profile IdeaWorx --region us-east-2
aws ecs update-service --cluster liftoffsoon-poweredge-production \
  --service liftoffsoon-poweredge-production \
  --task-definition liftoffsoon-poweredge-production:<previous revision> \
  --profile IdeaWorx --region us-east-2
```

- DNS rollback (back to Render) is in the app's AWS-HANDOFF.md cutover section.

## Monthly cost estimate (us-east-2, estimates only)

Approximate on-demand list prices; confirm in the AWS Pricing Calculator before deploying.

| Component | Staging | Production |
| --- | --- | --- |
| Application Load Balancer (hourly + low LCU) | ~$20 | ~$22 |
| Fargate ARM64, 0.5 vCPU / 1 GiB per task (~$14.40/task) | ~$14 (1 task) | ~$14 to $43 (1 to 3 tasks) |
| Public IPv4 addresses ($3.65 each: 2 ALB + 1 per task) | ~$11 | ~$11 to $18 |
| RDS PostgreSQL db.t4g.micro + 20 GB gp3 | ~$14 | n/a (Supabase stays) |
| Secrets Manager ($0.40/secret) | ~$1.20 | ~$0.40 |
| CloudWatch logs, Container Insights, 4 alarms | ~$3 to $8 | ~$4 to $10 |
| Shared: ECR storage, SNS, S3 endpoint | ~$1 total | |
| **Rough total** | **~$65** | **~$55 to $95** |

No NAT gateway (saves about $33/month per AZ). Data transfer out to the internet
is extra but small at current traffic. The postgrest image is pulled from Docker
Hub; if pulls are throttled, set up an ECR pull-through cache.
