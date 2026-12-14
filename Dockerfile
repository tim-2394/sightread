# syntax=docker/dockerfile:1
FROM node:22-slim AS build
RUN npm install -g bun
WORKDIR /app
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile
COPY . .
# build fails without a GA id; pass your real one with --build-arg
ARG VITE_PUBLIC_GA_ID=mock-ga-id
ENV VITE_PUBLIC_GA_ID=$VITE_PUBLIC_GA_ID
# soundfonts via bun script; build under node (bun runtime breaks react-dom/server)
RUN bun scripts/download-soundfonts.ts && node node_modules/@react-router/dev/bin.js build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build/client /usr/share/nginx/html
EXPOSE 80
