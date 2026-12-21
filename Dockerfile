FROM node:22-alpine

WORKDIR /app

COPY package.json brands.example.json ./
COPY bin/ ./bin/
COPY src/ ./src/
COPY chrome-extension/ ./chrome-extension/
COPY sources/example.json ./sources/
RUN mkdir -p /app/state && chown node:node /app/state && chmod 700 /app/state

USER node

ENTRYPOINT ["node", "./bin/open-seo-mcp"]
