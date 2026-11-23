import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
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

    new cdk.CfnOutput(this, "EcrRepositoryUri", { value: this.repo.repositoryUri });
    new cdk.CfnOutput(this, "VpcId", { value: this.vpc.vpcId });
    new cdk.CfnOutput(this, "AlarmTopicArn", { value: this.alarmTopic.topicArn });
  }
}
