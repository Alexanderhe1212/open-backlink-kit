FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY bin ./bin
COPY src ./src
COPY sources ./sources
COPY state ./state

RUN chown -R node:node /app/state

USER node

ENTRYPOINT ["node", "./bin/open-seo-mcp"]
