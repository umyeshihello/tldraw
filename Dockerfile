# Builds the unlimited tldraw web app (templates/vite) and serves it with nginx.
#   docker build -t tldraw-unlimited .
#   docker run -d -p 8080:80 tldraw-unlimited
# Everything runs client-side; drawings are stored in each browser's IndexedDB.
# All tldraw assets (fonts/icons/translations) are bundled; no third-party requests.

FROM node:24-bookworm-slim AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1

# Whole monorepo is needed: tldraw resolves to workspace packages built from source.
COPY . .
# The root workspace is included so its postinstall (`pnpm refresh-assets`) populates
# packages/assets with fonts, icons, translations and embed icons; Vite then bundles them,
# so the site makes no requests to cdn.tldraw.com. HUSKY=0 skips git-hook setup (no .git here).
ENV HUSKY=0 CI=1
RUN pnpm install --frozen-lockfile --filter "tldraw-vite-example..." --filter "@tldraw/monorepo..."
RUN test -f packages/assets/fonts/IBMPlexSans-Medium.woff2 || pnpm refresh-assets

ARG VITE_TLDRAW_LICENSE_KEY=""
ENV VITE_TLDRAW_LICENSE_KEY=$VITE_TLDRAW_LICENSE_KEY
WORKDIR /repo/templates/vite
RUN pnpm exec vite build

FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/templates/vite/dist /usr/share/nginx/html
EXPOSE 80
