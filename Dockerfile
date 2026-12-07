# Builds the unlimited tldraw web app (templates/vite) and serves it with nginx.
#   docker build -t tldraw-unlimited .
#   docker run -d -p 8080:80 tldraw-unlimited
# Everything runs client-side; drawings are stored in each browser's IndexedDB.

FROM node:24-bookworm-slim AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1

# Whole monorepo is needed: tldraw resolves to workspace packages built from source.
COPY . .
RUN pnpm install --frozen-lockfile --filter "tldraw-vite-example..."

ARG VITE_TLDRAW_LICENSE_KEY=""
ENV VITE_TLDRAW_LICENSE_KEY=$VITE_TLDRAW_LICENSE_KEY
WORKDIR /repo/templates/vite
RUN pnpm exec vite build

FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/templates/vite/dist /usr/share/nginx/html
EXPOSE 80
