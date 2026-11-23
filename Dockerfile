# PowerEdge web app (Next.js 16) for AWS ECS/Fargate.
#
# Build per environment (public values are compiled into the client bundle):
#   docker buildx build --platform linux/arm64 \
#     --build-arg NEXT_PUBLIC_SITE_URL=https://poweredgetx.com \
#     --build-arg NEXT_PUBLIC_META_PIXEL_ID=... --build-arg NEXT_PUBLIC_GA_ID=... \
#     --build-arg NEXT_PUBLIC_CALLRAIL_SRC=... \
#     -t <ecr-uri>:<git-sha> .
# Staging builds leave the three tracking IDs empty.
#
# No secrets are used or stored at build time. Runtime secrets come from AWS
# Secrets Manager through the ECS task definition. Node is pinned to the
# version Render runs today (22.11.0).

ARG NODE_IMAGE=node:22.11.0-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# The lock file is written by npm 11; npm 10 (bundled with Node 22.11) rejects
# Tailwind's bundled wasm dependencies as "missing". Same npm as the lock's author.
RUN npm install -g npm@11.6.2 --no-audit --no-fund && npm ci --no-audit --no-fund

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_OUTPUT=standalone
ARG NEXT_PUBLIC_SITE_URL=https://poweredgetx.com
ARG NEXT_PUBLIC_META_PIXEL_ID=""
ARG NEXT_PUBLIC_GA_ID=""
ARG NEXT_PUBLIC_CALLRAIL_SRC=""
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_META_PIXEL_ID=${NEXT_PUBLIC_META_PIXEL_ID} \
    NEXT_PUBLIC_GA_ID=${NEXT_PUBLIC_GA_ID} \
    NEXT_PUBLIC_CALLRAIL_SRC=${NEXT_PUBLIC_CALLRAIL_SRC}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends tini ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# The standalone server, its static assets, and the two folders the app reads
# from disk at runtime: training PDFs and playbook pages (print/sales, used by
# /sales/doc and Coach) and the staging gateway (scripts/aws).
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/print/sales ./print/sales
COPY --from=build --chown=node:node /app/scripts/aws ./scripts/aws
USER node
EXPOSE 3000
# tini forwards SIGTERM so ECS can drain the task gracefully.
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]
