# Use an official Node.js runtime as the base image
# QA-068: exact base image, so a rebuild cannot silently change it.
# NEW-27: Node 26 LTS (security fixes until April 2029); the image node:26-alpine pointed to on 2026-12-11.
FROM node:26.15.0-alpine3.25@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e

# Set the working directory in the container
WORKDIR /app

# Copy package.json and package-lock.json to the working directory
COPY package*.json ./

# QA-006: install exactly what package-lock.json lists, without devDependencies.
# npm ci fails the build if package.json and package-lock.json disagree.
RUN npm ci --omit=dev

# QA-066: production mode at run time (set after the install, so the install itself is unchanged):
# no SQL statement logging, no stack traces in error pages
ENV NODE_ENV=production

# Copy the rest of the application code to the working directory
COPY . .

# QA-006: fail the build if the server (or a migration it runs) uses a package that is not listed in
# "dependencies", not installed or cannot load, or a local file it requires is missing (also wrong letter case)
RUN node scripts/check-deps.js server.js migrations

# Expose the port the app runs on
EXPOSE 5000

# Define the command to run the application
CMD ["node", "server.js"]
