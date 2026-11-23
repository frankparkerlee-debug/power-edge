import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as codebuild from "aws-cdk-lib/aws-codebuild";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subs from "aws-cdk-lib/aws-sns-subscriptions";
import type { Construct } from "constructs";
import { AZS, PREFIX, ctx } from "./config";

/**
 * Shared by both stages: the network, the image registry and the alarm topic.
 *
 * The VPC is PowerEdge's own (10.61.0.0/16), separate from GridSpan's
 * 10.44.0.0/16 in the same account. There is deliberately no NAT gateway:
 * the Fargate tasks sit in public subnets with a public IP so they can reach
 * Supabase, Resend and the weather feeds, and their security group admits
 * traffic only from the load balancer. The isolated subnets hold the staging
 * database, which has no route to the internet at all.
 */
export class SharedStack extends cdk.Stack {
  readonly vpc: ec2.Vpc;
  readonly repo: ecr.Repository;
  readonly alarmTopic: sns.Topic;
  readonly sourceBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: cdk.StackProps) {
    super(scope, id, props);

    this.vpc = new ec2.Vpc(this, "Vpc", {
      vpcName: `${PREFIX}-vpc`,
      ipAddresses: ec2.IpAddresses.cidr("10.61.0.0/16"),
      availabilityZones: AZS,
      natGateways: 0,
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: "data", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
      gatewayEndpoints: {
        S3: { service: ec2.GatewayVpcEndpointAwsService.S3 },
      },
    });

    this.repo = new ecr.Repository(this, "WebRepo", {
      repositoryName: "liftoffsoon/poweredge-web",
      imageScanOnPush: true,
      imageTagMutability: ecr.TagMutability.IMMUTABLE,
      encryption: ecr.RepositoryEncryption.AES_256,
      lifecycleRules: [{ description: "Keep the last 20 images", maxImageCount: 20 }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.alarmTopic = new sns.Topic(this, "AlarmTopic", {
      topicName: `${PREFIX}-alarms`,
      displayName: "PowerEdge alarms",
      enforceSSL: true,
    });
    const email = ctx(this, "alarmEmail");
    if (email) this.alarmTopic.addSubscription(new subs.EmailSubscription(email));

    // Image builds run in AWS, not on a laptop: upload a source archive
    // (git archive of a commit) to this bucket, then start the build with
    // SOURCE_KEY=<object key> and IMAGE_TAG=<commit sha>. Native ARM64 builder.
    this.sourceBucket = new s3.Bucket(this, "BuildSource", {
      bucketName: `${PREFIX}-build-source-${this.account}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: false,
      lifecycleRules: [{ expiration: cdk.Duration.days(30) }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    const build = new codebuild.Project(this, "ImageBuild", {
      projectName: `${PREFIX}-image-build`,
      description: "Builds the PowerEdge web image (linux/arm64) from an S3 source archive and pushes it to ECR",
      environment: {
        buildImage: codebuild.LinuxArmBuildImage.AMAZON_LINUX_2023_STANDARD_3_0,
        computeType: codebuild.ComputeType.LARGE,
        privileged: true,
      },
      timeout: cdk.Duration.minutes(30),
      environmentVariables: {
        REPO_URI: { value: this.repo.repositoryUri },
        SOURCE_BUCKET: { value: this.sourceBucket.bucketName },
        SOURCE_KEY: { value: "set-per-build" },
        IMAGE_TAG: { value: "set-per-build" },
        NEXT_PUBLIC_SITE_URL: { value: "https://poweredgetx.com" },
        NEXT_PUBLIC_META_PIXEL_ID: { value: "" },
        NEXT_PUBLIC_GA_ID: { value: "" },
        NEXT_PUBLIC_CALLRAIL_SRC: { value: "" },
      },
      buildSpec: codebuild.BuildSpec.fromObject({
        version: "0.2",
        phases: {
          pre_build: {
            commands: [
              'aws s3 cp "s3://$SOURCE_BUCKET/$SOURCE_KEY" /tmp/src.tar.gz',
              "mkdir -p /tmp/src && tar -xzf /tmp/src.tar.gz -C /tmp/src",
              'aws ecr get-login-password --region "$AWS_DEFAULT_REGION" | docker login --username AWS --password-stdin "${REPO_URI%%/*}"',
            ],
          },
          build: {
            commands: [
              "cd /tmp/src",
              'docker build --build-arg NEXT_PUBLIC_SITE_URL="$NEXT_PUBLIC_SITE_URL" --build-arg NEXT_PUBLIC_META_PIXEL_ID="$NEXT_PUBLIC_META_PIXEL_ID" --build-arg NEXT_PUBLIC_GA_ID="$NEXT_PUBLIC_GA_ID" --build-arg NEXT_PUBLIC_CALLRAIL_SRC="$NEXT_PUBLIC_CALLRAIL_SRC" -t "$REPO_URI:$IMAGE_TAG" .',
              'docker push "$REPO_URI:$IMAGE_TAG"',
            ],
          },
        },
      }),
    });
    this.sourceBucket.grantRead(build);
    this.repo.grantPullPush(build);

    new cdk.CfnOutput(this, "BuildSourceBucket", { value: this.sourceBucket.bucketName });
    new cdk.CfnOutput(this, "ImageBuildProject", { value: build.projectName });
    new cdk.CfnOutput(this, "EcrRepositoryUri", { value: this.repo.repositoryUri });
    new cdk.CfnOutput(this, "VpcId", { value: this.vpc.vpcId });
    new cdk.CfnOutput(this, "AlarmTopicArn", { value: this.alarmTopic.topicArn });
  }
}
