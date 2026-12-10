# Stage 1: Builder
# QA-068: exact base image (the image node:20-alpine pointed to on 2026-12-10), so a rebuild cannot silently change it.
# Node 20 is past its end of life (April 2026): moving to a newer Node is NEW-27.
FROM node:20.20.2-alpine3.23@sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293 AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
# QA-064: xlsx comes from the bundled SheetJS 0.20.3 file (not on npm); it must be there before npm install
COPY vendor ./vendor

# QA-006: install exactly what package-lock.json lists, without devDependencies.
# npm ci fails the build if package.json and package-lock.json disagree (no silent fallback).
RUN npm ci --omit=dev

# Copy application code
COPY . .

# QA-006: fail the build if the server uses a package that is not listed in "dependencies",
# not installed or cannot load, or a local file it requires is missing (also wrong letter case)
RUN node scripts/check-deps.js server.js

# Stage 2: Production
# QA-068: exact base image (the image node:20-alpine pointed to on 2026-12-10), so a rebuild cannot silently change it.
# Node 20 is past its end of life (April 2026): moving to a newer Node is NEW-27.
FROM node:20.20.2-alpine3.23@sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293

WORKDIR /app

# QA-066: production mode (no SQL statement logging, strict CORS allow-list, no stack traces in error pages)
ENV NODE_ENV=production

# Copy application files and node_modules from the builder stage.
# This eliminates npm cache and any temporary build files, significantly reducing image size.
COPY --from=builder /app .

# Create uploads directory
RUN mkdir -p uploads

# Expose port
EXPOSE 5000

# Start the application
CMD ["node", "server.js"]
