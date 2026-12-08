# Stage 1: Builder
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
# QA-064: xlsx comes from the bundled SheetJS 0.20.3 file (not on npm); it must be there before npm install
COPY vendor ./vendor

# Install dependencies
# Using npm install to handle package.json updates
RUN npm install --only=production || npm install

# Copy application code
COPY . .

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
