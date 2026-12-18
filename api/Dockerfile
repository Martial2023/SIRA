# Image de l'API Care4All (NestJS). Contexte de construction : le dossier api/.
FROM node:22-bookworm-slim AS construction
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci && npx prisma generate
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# Les dépendances de développement sont gardées : elles contiennent la commande `prisma migrate deploy`.
COPY --from=construction /app/node_modules ./node_modules
COPY --from=construction /app/dist ./dist
COPY package.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations ./prisma/migrations
ENV HOTE=::
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
