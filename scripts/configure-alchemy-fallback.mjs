import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { CORE_SCHEMA, dump, load } from "js-yaml";

const alchemyUrl = "https://eth-mainnet.g.alchemy.com/v2";
const alchemyHost = new URL(alchemyUrl).hostname;
const maxConfigBytes = 1024 * 1024;
const freePlanLogBlockLimit = 10;

function configureFallback() {
  const configPath = process.env.ENVIO_CONFIG || "config.yaml";
  const configStat = statSync(configPath);
  if (!configStat.isFile() || configStat.size > maxConfigBytes) {
    throw new Error("Unsupported config file");
  }

  const config = load(readFileSync(configPath, "utf8"), { schema: CORE_SCHEMA });
  const chain = config?.chains?.find((entry) => entry?.id === 1);
  if (!Array.isArray(chain?.rpc) || !chain.rpc.some((rpc) => rpc?.for === "sync")) {
    throw new Error("Missing Ethereum sync RPC");
  }
  if (
    chain.rpc.some(
      (rpc) => typeof rpc?.url === "string" && URL.parse(rpc.url)?.hostname === alchemyHost
    )
  ) {
    return configPath;
  }

  chain.rpc.push({
    url: alchemyUrl,
    for: "fallback",
    headers: { Authorization: "Bearer ${ENVIO_ALCHEMY_API_KEY}" },
    initial_block_interval: freePlanLogBlockLimit,
    interval_ceiling: freePlanLogBlockLimit,
  });

  // Envio resolves schema and handler paths relative to the configuration file.
  const fallbackConfigPath = join(dirname(configPath), ".env.indexer-with-alchemy.yaml");
  const pendingPath = fallbackConfigPath + ".tmp";
  writeFileSync(pendingPath, dump(config, { schema: CORE_SCHEMA }), { mode: 0o600 });
  renameSync(pendingPath, fallbackConfigPath);
  return fallbackConfigPath;
}

try {
  console.log(configureFallback());
} catch {
  console.error(
    "Could not configure Alchemy fallback. Check for a readable config up to 1 MiB with an Ethereum sync RPC in a writable directory."
  );
  process.exitCode = 1;
}
