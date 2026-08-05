# Stage 1: Build — install all dependencies and copy source
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files first for better layer caching
COPY package.json package-lock.json ./

# Install all dependencies (including devDependencies for potential build steps)
RUN npm ci

# Copy application source
COPY src/ ./src/

# Stage 2: Production — minimal image with only what's needed to run
FROM node:20-alpine AS production

ENV NODE_ENV=production

WORKDIR /app

# Copy package files and install production-only dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source from build stage
COPY --from=build /app/src ./src/

# Use the built-in non-root node user (already exists in alpine images)
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

CMD ["node", "src/index.mjs"]
