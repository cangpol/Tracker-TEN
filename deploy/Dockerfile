# Partnership TEN untuk VPS: build React, lalu satu proses Node melayani API dan tampilan.
# Konteks build: akar repositori (lihat deploy/docker-compose.yml).
FROM node:22-alpine AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/ ./server/
COPY --from=client /app/client/dist ./client/dist
USER node
EXPOSE 3001
CMD ["node", "server/index.js"]
