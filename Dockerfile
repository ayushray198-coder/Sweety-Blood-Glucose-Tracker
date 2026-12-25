FROM node:24-bookworm-slim AS frontend-build
WORKDIR /workspace/BGT-FE
COPY BGT-FE/package*.json ./
RUN npm ci
COPY BGT-FE/ ./
COPY shared/ /workspace/shared/
RUN npm run build

FROM node:24-bookworm-slim AS backend-dependencies
WORKDIR /app/BGT-BE
COPY BGT-BE/package*.json ./
RUN npm ci --omit=dev

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/BGT-BE
COPY --from=backend-dependencies --chown=node:node /app/BGT-BE/node_modules ./node_modules
COPY --chown=node:node BGT-BE/package.json BGT-BE/package-lock.json ./
COPY --chown=node:node BGT-BE/src ./src
COPY --from=frontend-build --chown=node:node /workspace/BGT-FE/dist /app/BGT-FE/dist
COPY --chown=node:node shared /app/shared
USER node
EXPOSE 5000
CMD ["sh", "-c", "npm run db:migrate && exec npm run start"]
