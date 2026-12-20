FROM node:24-bookworm-slim

# --no-install-recommends keeps the image smaller by avoiding extra dependencies.
# rm -rf /var/lib/apt/lists/* cleans up cached package lists to reduce image size.
# psql is needed for dumping and restoring the initial effects cache.
# Envio uses the system CA bundle to verify HTTPS RPC certificates.
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates postgresql-client && \
    rm -rf /var/lib/apt/lists/*

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@10.34.9 && npm uninstall -g npm

WORKDIR /envio-indexer

COPY ./package.json ./package.json
COPY ./pnpm-lock.yaml ./pnpm-lock.yaml
COPY ./config.yaml ./config.yaml
COPY ./schema.graphql ./schema.graphql

RUN pnpm install --frozen-lockfile
RUN pnpm envio codegen
RUN pnpm prune --prod --ignore-scripts

COPY ./ ./

CMD ["sh", "./scripts/start-indexer.sh"]
