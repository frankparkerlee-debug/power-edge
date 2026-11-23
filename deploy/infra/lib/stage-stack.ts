import * as cdk from "aws-cdk-lib";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as logs from "aws-cdk-lib/aws-logs";
import * as rds from "aws-cdk-lib/aws-rds";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as sns from "aws-cdk-lib/aws-sns";
import type { Construct } from "constructs";
import { APP_SECRET_KEYS, PLACEHOLDER, PREFIX, SECRET_TEMPLATE_KEYS, type Stage, ctx } from "./config";

export interface StageStackProps extends cdk.StackProps {
  stage: Stage;
  vpc: ec2.IVpc;
  repo: ecr.IRepository;
  alarmTopic: sns.ITopic;
  imageTag: string;
}

const POSTGREST_IMAGE = "postgrest/postgrest:v12.2.3";

/**
 * One environment of the PowerEdge web app: load balancer, Fargate service,
 * secrets, logs and alarms. Staging additionally gets an isolated RDS
 * database fronted by PostgREST and a small gateway, so the app keeps its
 * Supabase-style REST and storage calls with no code change while never
 * touching the production Supabase project.
 *
 * Outbound business actions (email, CRM, webhooks, payments, paid lookups,
 * scheduled jobs) are off unless OUTBOUND_ACTIONS=enabled, which the app
 * enforces server-side. Staging is always "disabled"; production starts
 * "disabled" and is switched on as a cutover step.
 */
export class StageStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: StageStackProps) {
    super(scope, id, props);
    const { stage, vpc, repo, alarmTopic, imageTag } = props;
    const isProd = stage === "production";
    const name = `${PREFIX}-${stage}`;

    // ---- Networking -------------------------------------------------------
    const albSg = new ec2.SecurityGroup(this, "AlbSg", {
      vpc,
      securityGroupName: `${name}-alb`,
      description: `PowerEdge ${stage} load balancer: HTTP/HTTPS from the internet`,
      allowAllOutbound: true,
    });
    albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), "HTTP (redirects to HTTPS)");
    albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), "HTTPS");
    albSg.addIngressRule(ec2.Peer.anyIpv6(), ec2.Port.tcp(80), "HTTP (redirects to HTTPS)");
    albSg.addIngressRule(ec2.Peer.anyIpv6(), ec2.Port.tcp(443), "HTTPS");

    const serviceSg = new ec2.SecurityGroup(this, "ServiceSg", {
      vpc,
      securityGroupName: `${name}-service`,
      description: `PowerEdge ${stage} tasks: port 3000 from the load balancer only`,
      allowAllOutbound: true, // Supabase, Resend, NWS/IEM, NOAA, Google, Anthropic, HubSpot
    });
    serviceSg.addIngressRule(albSg, ec2.Port.tcp(3000), "App port from the ALB");

    // ---- Certificate ------------------------------------------------------
    // Cloudflare stays the DNS provider. Either pass an existing ACM ARN
    // (certArn-<stage>) or let the stack request one; its DNS validation
    // CNAMEs must then be added in Cloudflare (DNS only, not proxied) or the
    // stack waits on the certificate.
    const certArn = ctx(this, `certArn-${stage}`);
    const domains = (ctx(this, `domains-${stage}`) ?? "").split(",").map((d) => d.trim()).filter(Boolean);
    let certificate: acm.ICertificate;
    if (certArn) {
      certificate = acm.Certificate.fromCertificateArn(this, "Cert", certArn);
    } else {
      if (!domains.length) throw new Error(`Set context certArn-${stage} or domains-${stage}.`);
      certificate = new acm.Certificate(this, "Cert", {
        certificateName: `${name}-cert`,
        domainName: domains[0],
        subjectAlternativeNames: domains.slice(1),
        validation: acm.CertificateValidation.fromDns(),
      });
    }

    // ---- Load balancer ----------------------------------------------------
    const alb = new elbv2.ApplicationLoadBalancer(this, "Alb", {
      vpc,
      internetFacing: true,
      securityGroup: albSg,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      dropInvalidHeaderFields: true,
      deletionProtection: isProd,
    });
    alb.addListener("Http", {
      port: 80,
      protocol: elbv2.ApplicationProtocol.HTTP,
      defaultAction: elbv2.ListenerAction.redirect({ protocol: "HTTPS", port: "443", permanent: true }),
    });
    const targetGroup = new elbv2.ApplicationTargetGroup(this, "Web", {
      vpc,
      port: 3000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      deregistrationDelay: cdk.Duration.seconds(30),
      healthCheck: {
        path: "/api/livez", // process up; /api/healthz (database) is for monitoring and cutover
        healthyHttpCodes: "200",
        interval: cdk.Duration.seconds(15),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });
    const https = alb.addListener("Https", {
      port: 443,
      protocol: elbv2.ApplicationProtocol.HTTPS,
      certificates: [certificate],
      sslPolicy: elbv2.SslPolicy.RECOMMENDED_TLS,
      defaultTargetGroups: [targetGroup],
    });

    // ---- App address (appHost-<stage>, e.g. app.poweredgetx.com) -------------
    // Same service, second hostname. "/" opens the sign-in page, the app's own
    // paths are served, and every marketing path redirects to the main site so
    // the public pages never exist twice in search.
    const appHost = ctx(this, `appHost-${stage}`);
    const siteHost = ctx(this, `siteHost-${stage}`);
    const extraCerts = (ctx(this, `extraCertArns-${stage}`) ?? "").split(",").map((a) => a.trim()).filter(Boolean);
    if (extraCerts.length) {
      https.addCertificates("ExtraCerts", extraCerts.map((arn) => elbv2.ListenerCertificate.fromArn(arn)));
    }
    if (appHost) {
      if (!siteHost) throw new Error(`Set context siteHost-${stage} with appHost-${stage}.`);
      const onApp = elbv2.ListenerCondition.hostHeaders([appHost]);
      https.addAction("AppRoot", {
        priority: 10,
        conditions: [onApp, elbv2.ListenerCondition.pathPatterns(["/"])],
        action: elbv2.ListenerAction.redirect({ path: "/login", permanent: false }),
      });
      const appPaths = [
        ["/login*", "/admin*", "/api/*", "/_next/*"],
        ["/auth/*", "/sales*", "/kit*", "/sign/*"],
        ["/brand/*", "/photos/*", "/icon.png", "/apple-icon.png"],
        ["/favicon.ico", "/links*", "/email-preview*"],
      ];
      appPaths.forEach((paths, i) =>
        https.addAction(`AppPaths${i}`, {
          priority: 20 + i,
          conditions: [onApp, elbv2.ListenerCondition.pathPatterns(paths)],
          action: elbv2.ListenerAction.forward([targetGroup]),
        }),
      );
      https.addAction("AppElsewhere", {
        priority: 90,
        conditions: [onApp],
        action: elbv2.ListenerAction.redirect({ host: siteHost, permanent: true }),
      });
    }

    // ---- Logs ---------------------------------------------------------------
    const logGroup = new logs.LogGroup(this, "Logs", {
      logGroupName: `/liftoffsoon/poweredge/${stage}`,
      retention: isProd ? logs.RetentionDays.THREE_MONTHS : logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // ---- Secrets ------------------------------------------------------------
    // Placeholders only. COACH_SECRET (an HMAC key for practice scenes) is
    // generated; every other value is filled by the operator. Later deploys
    // keep the operator's values ONLY while this definition is unchanged: any
    // edit makes CloudFormation regenerate the secret and wipe the real
    // values. That is why it reads the frozen SECRET_TEMPLATE_KEYS and not
    // APP_SECRET_KEYS. See the note on SECRET_TEMPLATE_KEYS before touching it.
    const appSecret = new secretsmanager.Secret(this, "AppSecret", {
      secretName: `liftoffsoon/poweredge/${stage}/app`,
      description: `PowerEdge ${stage} application secrets (JSON). Fill every ${PLACEHOLDER}.`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify(
          Object.fromEntries(SECRET_TEMPLATE_KEYS.filter((k) => k !== "COACH_SECRET").map((k) => [k, PLACEHOLDER])),
        ),
        generateStringKey: "COACH_SECRET",
        excludePunctuation: true,
        passwordLength: 48,
      },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // ---- Task definition ----------------------------------------------------
    const taskDef = new ecs.FargateTaskDefinition(this, "Task", {
      family: name,
      cpu: 512,
      memoryLimitMiB: 1024,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });

    const stagingData = !isProd && (ctx(this, "stagingData", "rds") === "rds");

    const environment: Record<string, string> = {
      NODE_ENV: "production",
      PORT: "3000",
      HOSTNAME: "0.0.0.0",
      PLATFORM: "aws-ecs",
      APP_MODE: stage,
      OUTBOUND_ACTIONS: isProd ? (ctx(this, "outbound-production", "disabled") as string) : "disabled",
      PLAID_ENV: ctx(this, "plaidEnv", "production") as string,
      NEXT_PUBLIC_SITE_URL: ctx(
        this,
        `siteUrl-${stage}`,
        isProd ? "https://poweredgetx.com" : "https://staging.poweredgetx.com",
      ) as string,
    };
    if (!["enabled", "disabled"].includes(environment.OUTBOUND_ACTIONS)) {
      throw new Error('outbound-production must be "enabled" or "disabled".');
    }

    const secrets: Record<string, ecs.Secret> = {};
    for (const key of APP_SECRET_KEYS) {
      // Staging talks to its own gateway on localhost, not to Supabase.
      if (stagingData && key === "SUPABASE_URL") continue;
      secrets[key] = ecs.Secret.fromSecretsManager(appSecret, key);
    }
    if (stagingData) environment.SUPABASE_URL = "http://127.0.0.1:54321";

    const web = taskDef.addContainer("web", {
      containerName: "web",
      image: ecs.ContainerImage.fromEcrRepository(repo, imageTag),
      essential: true,
      portMappings: [{ containerPort: 3000, protocol: ecs.Protocol.TCP }],
      environment,
      secrets,
      stopTimeout: cdk.Duration.seconds(30),
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "web" }),
    });

    // ---- Staging data tier: RDS + PostgREST + gateway -----------------------
    const outputs: Record<string, string> = {};
    let dbSecurityGroup: ec2.SecurityGroup | undefined;
    if (stagingData) {
      dbSecurityGroup = new ec2.SecurityGroup(this, "DbSg", {
        vpc,
        securityGroupName: `${name}-db`,
        description: "PowerEdge staging database: 5432 from the staging service only",
        allowAllOutbound: false,
      });
      dbSecurityGroup.addIngressRule(serviceSg, ec2.Port.tcp(5432), "Postgres from the staging tasks");

      const engine = rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17_9 });
      const parameterGroup = new rds.ParameterGroup(this, "DbParams", {
        engine,
        description: "PowerEdge staging: require TLS",
        parameters: { "rds.force_ssl": "1" },
      });
      const db = new rds.DatabaseInstance(this, "Db", {
        instanceIdentifier: `${name}-db`,
        engine,
        parameterGroup,
        instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
        vpc,
        vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
        securityGroups: [dbSecurityGroup],
        credentials: rds.Credentials.fromGeneratedSecret("postgres", {
          secretName: `liftoffsoon/poweredge/${stage}/rds-master`,
        }),
        databaseName: "poweredge",
        allocatedStorage: 20,
        storageType: rds.StorageType.GP3,
        storageEncrypted: true,
        multiAz: false,
        publiclyAccessible: false,
        backupRetention: cdk.Duration.days(7),
        deletionProtection: true,
        removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
        autoMinorVersionUpgrade: true,
        cloudwatchLogsExports: ["postgresql"],
        cloudwatchLogsRetention: logs.RetentionDays.ONE_MONTH,
      });

      // PostgREST connection string (authenticator role, sslmode=require) and
      // the JWT secret it verifies tokens with. The service_role JWT the app
      // sends as SUPABASE_SERVICE_ROLE_KEY is minted from PGRST_JWT_SECRET.
      const dataSecret = new secretsmanager.Secret(this, "DataSecret", {
        secretName: `liftoffsoon/poweredge/${stage}/data`,
        description: "PowerEdge staging PostgREST: PGRST_DB_URI (fill in) and PGRST_JWT_SECRET (generated)",
        generateSecretString: {
          secretStringTemplate: JSON.stringify({ PGRST_DB_URI: PLACEHOLDER }),
          generateStringKey: "PGRST_JWT_SECRET",
          excludePunctuation: true,
          passwordLength: 64,
        },
        removalPolicy: cdk.RemovalPolicy.RETAIN,
      });

      const postgrest = taskDef.addContainer("postgrest", {
        containerName: "postgrest",
        image: ecs.ContainerImage.fromRegistry(POSTGREST_IMAGE),
        essential: true,
        environment: {
          PGRST_DB_SCHEMAS: "public",
          PGRST_DB_ANON_ROLE: "anon",
          PGRST_SERVER_PORT: "54323",
        },
        secrets: {
          PGRST_DB_URI: ecs.Secret.fromSecretsManager(dataSecret, "PGRST_DB_URI"),
          PGRST_JWT_SECRET: ecs.Secret.fromSecretsManager(dataSecret, "PGRST_JWT_SECRET"),
        },
        logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "postgrest" }),
      });

      const gateway = taskDef.addContainer("gateway", {
        containerName: "gateway",
        image: ecs.ContainerImage.fromEcrRepository(repo, imageTag),
        essential: true,
        command: ["node", "scripts/aws/gateway.mjs"],
        environment: {
          GATEWAY_PORT: "54321",
          POSTGREST_URL: "http://127.0.0.1:54323",
          STORAGE_DIR: "/tmp/storage",
        },
        logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "gateway" }),
      });
      gateway.addContainerDependencies({ container: postgrest, condition: ecs.ContainerDependencyCondition.START });
      web.addContainerDependencies(
        { container: gateway, condition: ecs.ContainerDependencyCondition.START },
        { container: postgrest, condition: ecs.ContainerDependencyCondition.START },
      );

      outputs.RdsEndpoint = db.dbInstanceEndpointAddress;
      outputs.RdsMasterSecretArn = db.secret?.secretArn ?? "";
      outputs.DataSecretArn = dataSecret.secretArn;
    }

    // ---- Service --------------------------------------------------------------
    const cluster = new ecs.Cluster(this, "Cluster", {
      vpc,
      clusterName: name,
      containerInsightsV2: ecs.ContainerInsights.ENABLED,
    });

    const service = new ecs.FargateService(this, "Service", {
      cluster,
      serviceName: name,
      taskDefinition: taskDef,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [serviceSg],
      circuitBreaker: { enable: true, rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      healthCheckGracePeriod: cdk.Duration.seconds(60),
      platformVersion: ecs.FargatePlatformVersion.LATEST,
      enableExecuteCommand: !isProd,
      propagateTags: ecs.PropagatedTagSource.SERVICE,
    });
    service.attachToApplicationTargetGroup(targetGroup);

    if (isProd) {
      const scaling = service.autoScaleTaskCount({ minCapacity: 1, maxCapacity: 3 });
      scaling.scaleOnCpuUtilization("Cpu60", {
        targetUtilizationPercent: 60,
        scaleInCooldown: cdk.Duration.minutes(5),
        scaleOutCooldown: cdk.Duration.minutes(1),
      });
    }

    // ---- Alarms ---------------------------------------------------------------
    const alarm = (id: string, a: cloudwatch.Alarm) => {
      a.addAlarmAction(new cwActions.SnsAction(alarmTopic));
      a.addOkAction(new cwActions.SnsAction(alarmTopic));
      return a;
    };
    alarm(
      "Target5xx",
      new cloudwatch.Alarm(this, "Target5xx", {
        alarmName: `${name}-target-5xx`,
        alarmDescription: "PowerEdge returned 5 or more 5xx responses in 5 minutes",
        metric: targetGroup.metrics.httpCodeTarget(elbv2.HttpCodeTarget.TARGET_5XX_COUNT, {
          period: cdk.Duration.minutes(5),
          statistic: "Sum",
        }),
        threshold: 5,
        evaluationPeriods: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    );
    alarm(
      "Unhealthy",
      new cloudwatch.Alarm(this, "UnhealthyHosts", {
        alarmName: `${name}-unhealthy-hosts`,
        alarmDescription: "A PowerEdge task has failed the /api/livez load balancer check for 5 minutes",
        metric: targetGroup.metrics.unhealthyHostCount({ period: cdk.Duration.minutes(1), statistic: "Maximum" }),
        threshold: 0,
        evaluationPeriods: 5,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    );
    alarm(
      "Cpu",
      new cloudwatch.Alarm(this, "CpuHigh", {
        alarmName: `${name}-cpu-high`,
        alarmDescription: "PowerEdge service CPU above 80% for 10 minutes",
        metric: service.metricCpuUtilization({ period: cdk.Duration.minutes(5) }),
        threshold: 80,
        evaluationPeriods: 2,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    );
    alarm(
      "Memory",
      new cloudwatch.Alarm(this, "MemoryHigh", {
        alarmName: `${name}-memory-high`,
        alarmDescription: "PowerEdge service memory above 85% for 10 minutes",
        metric: service.metricMemoryUtilization({ period: cdk.Duration.minutes(5) }),
        threshold: 85,
        evaluationPeriods: 2,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    );

    // ---- Outputs --------------------------------------------------------------
    new cdk.CfnOutput(this, "AlbDnsName", {
      value: alb.loadBalancerDnsName,
      description: "Point the Cloudflare CNAME here at cutover",
    });
    new cdk.CfnOutput(this, "AppSecretArn", { value: appSecret.secretArn });
    new cdk.CfnOutput(this, "ClusterName", { value: cluster.clusterName });
    new cdk.CfnOutput(this, "ServiceName", { value: service.serviceName });
    new cdk.CfnOutput(this, "LogGroupName", { value: logGroup.logGroupName });
    new cdk.CfnOutput(this, "OutboundActions", { value: environment.OUTBOUND_ACTIONS });
    for (const [k, v] of Object.entries(outputs)) new cdk.CfnOutput(this, k, { value: v });
  }
}
