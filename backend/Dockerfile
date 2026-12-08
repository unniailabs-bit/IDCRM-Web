# Stage 1: Builder
FROM node:20-alpine AS builder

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
FROM node:20-alpine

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
