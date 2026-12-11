# Stage 1: Builder
# QA-068: exact base image, so a rebuild cannot silently change it.
# NEW-27: Node 26 LTS (security fixes until April 2029); the image node:26-alpine pointed to on 2026-12-11.
FROM node:26.15.0-alpine3.25@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS builder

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
# QA-068: exact base image, so a rebuild cannot silently change it.
# NEW-27: Node 26 LTS (security fixes until April 2029); the image node:26-alpine pointed to on 2026-12-11.
FROM node:26.15.0-alpine3.25@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e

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
