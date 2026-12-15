# Docker image of the web app (docs/Tech.md section 13.4).
# Build it from the repository root, because pnpm needs the root lockfile:
#
#   docker build -f apps/web/Dockerfile \
#     --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
#     --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
#     -t workdeck-web .
#
#   docker run -p 3000:3000 -e GOOGLE_GENERATIVE_AI_API_KEY=... workdeck-web

# ---------- Stage 1: install and build ----------
FROM node:24-slim AS build
WORKDIR /repo

# The package files come first, so Docker reuses the install layer
# until a dependency changes. pnpm needs the mobile package.json too,
# to check the lockfile, but nothing of the mobile app is installed.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/

# The pnpm version comes from "packageManager" in package.json.
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN pnpm install --frozen-lockfile --filter web

COPY apps/web apps/web

# NEXT_PUBLIC_ values are written into the browser JavaScript at build time.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

# ---------- Stage 2: run ----------
# Only the built server goes here: no source code and no pnpm.
FROM node:24-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

# output: "standalone" in next.config.ts writes a self-contained server.
# The static files are copied next to it, as Next.js expects.
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static

# The commit this image was built from, served at /version.txt. The deploy
# workflow reads it to know when Render runs the new version. It comes last,
# so a new commit rebuilds only this small layer.
ARG GIT_SHA=dev
RUN mkdir -p apps/web/public && echo "$GIT_SHA" > apps/web/public/version.txt

# Runs as the image's unprivileged user, not as root.
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
