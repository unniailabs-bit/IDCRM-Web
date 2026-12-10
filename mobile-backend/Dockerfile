# Use an official Node.js runtime as the base image
# QA-068: exact base image (the image node:20-alpine pointed to on 2026-12-10), so a rebuild cannot silently change it.
# Node 20 is past its end of life (April 2026): moving to a newer Node is NEW-27.
FROM node:20.20.2-alpine3.23@sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293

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
