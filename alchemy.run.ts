import { existsSync } from "node:fs";

import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Infisical from "@alchemy.run/infisical";
import * as Railway from "@alchemy.run/railway";
import * as Alchemy from "alchemy";
import * as Command from "alchemy/Command";
import * as Output from "alchemy/Output";
import * as Secrets from "alchemy/Secrets";
import { Stack } from "alchemy/Stack";
import { passphraseEncryption } from "alchemy/State/PassphraseEncryption";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

const workerName = "printly";
const productionStage = "production";
const infisicalProject = "printly";
const domain = "printly.dennise.me";
const title = "Printly";
const development = process.env.ALCHEMY_DEV === "true";

// Services and the bucket run next to their users in Singapore, the workspace's default region. Postgres and the app
// take the default: Alchemy cannot set the app's region, and it reads back an empty region for Postgres, which would
// replace the database on every deploy.
const region = "asia-southeast1-eqsg3a";
const bucketRegion = "sin";

// Private hostnames are `{name}.railway.internal`, so the edge can reach each service without depending on it.
const services = { app: "app", database: "database", edge: "edge", server: "server", storage: "storage" };
const ports = { app: 3000, edge: 8080, server: 3001 };

// Every service runs on this machine in development, against the `compose.yml` services. Never read these from
// secrets, so no secret can point local development at a remote resource.
const local = {
  APP_URL: "http://localhost:3000",
  AWS_ACCESS_KEY_ID: "printly",
  AWS_ENDPOINT_URL_S3: "http://localhost:9090",
  AWS_REGION: "us-east-2",
  AWS_S3_BUCKET: "main",
  AWS_S3_FORCE_PATH_STYLE: "true",
  AWS_SECRET_ACCESS_KEY: "printly",
  DATABASE_URL: "postgresql://printly:printly@localhost:5432/main",
  OPENROUTER_REFERER: `http://localhost:${ports.server}`,
  OPENROUTER_TITLE: `${title} (Development)`,
};

/**
 * Names the Railway project after the app: `printly` in production and `printly-<stage>` in every other stage.
 * Names only allow lowercase letters, digits, and hyphens, so `dev_dennise` becomes `dev-dennise`.
 */
const names = Effect.gen(function* () {
  const { stage } = yield* Stack;
  const suffix = stage === productionStage ? "" : `-${stage.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`;
  return `${workerName}${suffix}`;
});

/** A secret. Local development runs without the ones it lacks, and only the features that use them fail; the server needs `SECRET_KEY`. */
const secret = (key: string) =>
  development ? Config.Redacted(key).pipe(Config.withDefault(Redacted.make(""))) : Config.Redacted(key);

/** Resources that hold data or state are protected in production, so a replacing edit or a destroy fails at plan time. */
const protectProduction = Alchemy.RemovalPolicy.protect(Effect.map(Stack, ({ stage }) => stage === productionStage));

const serverSecrets = Effect.gen(function* () {
  const keys = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "LIVEKIT_URL",
    "OPENROUTER_API_KEY",
    "OPENROUTER_IMAGE_MODEL",
    "OPENROUTER_MODEL",
    "RESEND_API_KEY",
    "SECRET_KEY",
  ];
  const entries = yield* Effect.forEach(keys, (key) => secret(key).pipe(Effect.map((value) => [key, value] as const)));
  return Object.fromEntries(entries);
});

const Development = Effect.gen(function* () {
  const server = yield* Command.Dev("Server", {
    command: "dotnet run",
    cwd: "apps/server/src/PrintlyServer",
    port: ports.server,
    env: { ...(yield* serverSecrets), ...local, ASPNETCORE_ENVIRONMENT: "Development" },
  });
  const app = yield* Railway.Website.TanStackStart("App", {
    rootDir: "apps/app",
    dev: { port: ports.app },
    env: { SERVER_URL: server.url },
  });
  return { url: app.url };
});

const Deployment = Effect.gen(function* () {
  const { stage } = yield* Stack;
  const production = stage === productionStage;
  const project = yield* Railway.Project("Project", { name: yield* names }).pipe(protectProduction);

  const database = yield* Railway.Postgres("Database", {
    project,
    name: services.database,
    image: "ghcr.io/railwayapp-templates/postgres-ssl:17",
    // Private; turn on only to take a dump from outside Railway. See decision 0006.
    public: false,
  }).pipe(protectProduction);
  const storage = yield* Railway.Bucket("Storage", { project, name: services.storage, region: bucketRegion }).pipe(
    protectProduction,
  );

  const app = yield* Railway.Website.TanStackStart("App", {
    project,
    name: services.app,
    rootDir: "apps/app",
    // Listens on IPv6 too, which the private network uses.
    env: { HOST: "::" },
  }).pipe(protectProduction);

  const edge = yield* Railway.Service("Edge", {
    project,
    name: services.edge,
    context: "apps/edge",
    port: ports.edge,
    region,
    healthcheck: "/health",
    env: {
      APP_ADDRESS: `${services.app}.railway.internal:${ports.app}`,
      SERVER_ADDRESS: `${services.server}.railway.internal:${ports.server}`,
    },
  });
  if (production) {
    const customDomain = yield* Railway.CustomDomain("Domain", {
      service: edge,
      environment: project,
      domain,
      targetPort: ports.edge,
    });
    yield* Railway.Website.publishWebsiteDomainDns({
      domain: { name: domain, dns: Cloudflare.DNS.Adapter() },
      customDomain,
    });
  }
  const url = production ? `https://${domain}` : edge.url;

  yield* Railway.Service("Server", {
    project,
    name: services.server,
    context: "apps/server",
    port: ports.server,
    region,
    publicDomain: false,
    healthcheck: "/api/health",
    env: {
      ...(yield* serverSecrets),
      APP_URL: url,
      ASPNETCORE_ENVIRONMENT: "Production",
      // OpenRouter attributes requests to the stage's public URL and name.
      OPENROUTER_REFERER: url,
      OPENROUTER_TITLE: production ? title : `${title} (Preview)`,
      AWS_ACCESS_KEY_ID: storage.accessKeyId,
      AWS_ENDPOINT_URL_S3: storage.endpoint,
      AWS_REGION: storage.s3Region,
      AWS_S3_BUCKET: storage.s3BucketName,
      AWS_S3_FORCE_PATH_STYLE: Output.map(storage.urlStyle, (style) => String(style === "path")),
      AWS_SECRET_ACCESS_KEY: storage.secretAccessKey,
      DATABASE_URL: database.connectionUri,
    },
  });

  return { app: app.url, url };
});

export default Alchemy.Stack(
  "Printly",
  {
    providers: Layer.mergeAll(Railway.providers(), Cloudflare.providers()),
    // The server's secrets come from Infisical: `prod` for production and `dev` for every other stage. Other stages
    // use a local `.env` instead when one exists, so someone without Infisical access can still run the app;
    // production never reads it. The shell comes first, so it only fills in what the source lacks, such as the
    // deployment credentials.
    secrets: ({ stage }) =>
      stage !== productionStage && existsSync(".env")
        ? [Secrets.ProcessEnv(), Secrets.DotEnv()]
        : [
            Secrets.ProcessEnv(),
            Infisical.Secrets({
              project: infisicalProject,
              environment: stage === productionStage ? "prod" : "dev",
            }),
          ],
    // `alchemy dev` keeps its state on this machine; deployed stages share one store in Cloudflare, a Durable
    // Object Worker named after the app, with secrets in state encrypted by `ALCHEMY_PASSWORD`.
    state: development
      ? Alchemy.localState()
      : Cloudflare.state({ workerName: `${workerName}-state` }).pipe(
          Layer.provide(Layer.orDie(passphraseEncryption({ passphrase: Config.Redacted("ALCHEMY_PASSWORD") }))),
        ),
  },
  Effect.gen(function* () {
    return development ? yield* Development : yield* Deployment;
  }),
);
