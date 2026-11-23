import * as cdk from "aws-cdk-lib";
import { REGION, STAGES, TAGS, type Stage, ctx, ctxRequired, stageTitle } from "../lib/config";
import { SharedStack } from "../lib/shared-stack";
import { StageStack } from "../lib/stage-stack";

/**
 * PowerEdge web app on AWS: IdeaWorx account (939607418011), Lift Off Soon,
 * us-east-2. Synth is offline: no lookups, AZs hardcoded.
 *
 *   npx cdk synth --context imageTag=<git-sha>
 *   npx cdk deploy LiftOffSoon-PowerEdge-Shared --profile IdeaWorx
 *   npx cdk deploy LiftOffSoon-PowerEdge-Staging --context imageTag=<sha> --profile IdeaWorx
 *   npx cdk deploy LiftOffSoon-PowerEdge-Production --context imageTag=<sha> --profile IdeaWorx
 */
const app = new cdk.App();

const account = ctx(app, "account") ?? process.env.CDK_DEFAULT_ACCOUNT;
if (!account) throw new Error('Set context "account" (IdeaWorx is 939607418011) or CDK_DEFAULT_ACCOUNT.');
const env = { account, region: REGION };

for (const [k, v] of Object.entries(TAGS)) cdk.Tags.of(app).add(k, v);

const shared = new SharedStack(app, "LiftOffSoon-PowerEdge-Shared", {
  env,
  description: "PowerEdge (Lift Off Soon): VPC, ECR repository, alarm topic",
  terminationProtection: true,
});
cdk.Tags.of(shared).add("Stage", "shared");

const imageTag = ctxRequired(app, "imageTag", "Pass --context imageTag=<immutable tag pushed to ECR>, e.g. the git commit sha.");
const stages = (ctx(app, "stages", "staging,production") as string)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean) as Stage[];
for (const s of stages) {
  if (!STAGES.includes(s)) throw new Error(`Unknown stage "${s}". Use staging and/or production.`);
}

for (const stage of stages) {
  const stack = new StageStack(app, `LiftOffSoon-PowerEdge-${stageTitle(stage)}`, {
    env,
    stage,
    vpc: shared.vpc,
    repo: shared.repo,
    alarmTopic: shared.alarmTopic,
    imageTag,
    description: `PowerEdge (Lift Off Soon) ${stage}: ALB, Fargate service, secrets, logs, alarms`,
    terminationProtection: stage === "production",
  });
  stack.addStackDependency(shared);
  cdk.Tags.of(stack).add("Stage", stage);
}
