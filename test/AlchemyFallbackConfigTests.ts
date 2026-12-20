import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { load } from "js-yaml";

describe("Alchemy fallback configuration", () => {
  const script = resolve("scripts/configure-alchemy-fallback.mjs");
  const apiKey = "sentinel-alchemy-key";
  const maxConfigBytes = 1024 * 1024;
  const config = `name: indexer
chains:
  - id: 1
    rpc:
      - url: https://ethereum-rpc.publicnode.com
        for: sync
`;
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "indexer-fallback-test-"));
  });

  afterEach(() => rmSync(directory, { recursive: true }));

  function run(configContents: string) {
    writeFileSync(join(directory, "custom.yaml"), configContents);
    return spawnSync(process.execPath, [script], {
      cwd: directory,
      encoding: "utf8",
      env: { ENVIO_CONFIG: "custom.yaml", ENVIO_ALCHEMY_API_KEY: apiKey },
      timeout: 5000,
    });
  }

  it("adds a bounded, header-authenticated fallback after the primary", () => {
    const result = run(config);

    assert.equal(result.status, 0, result.stderr);
    const generated = readFileSync(join(directory, result.stdout.trim()), "utf8");
    assert.ok(!generated.includes(apiKey));
    assert.equal(readFileSync(join(directory, "custom.yaml"), "utf8"), config);
    assert.deepEqual(load(generated), {
      name: "indexer",
      chains: [
        {
          id: 1,
          rpc: [
            { url: "https://ethereum-rpc.publicnode.com", for: "sync" },
            {
              url: "https://eth-mainnet.g.alchemy.com/v2",
              for: "fallback",
              headers: { Authorization: "Bearer ${ENVIO_ALCHEMY_API_KEY}" },
              initial_block_interval: 10,
              interval_ceiling: 10,
            },
          ],
        },
      ],
    });
  });

  it("uses the supplied file when it already configures Ethereum Alchemy", () => {
    const result = run(
      config + "      - url: https://eth-mainnet.g.alchemy.com/v2\n        for: fallback\n"
    );

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "custom.yaml");
  });

  it("rejects malformed configuration without logging its contents", () => {
    const result = run("url: [https://eth-mainnet.g.alchemy.com/v2/" + apiKey);

    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Could not configure Alchemy fallback/);
    assert.ok(!result.stderr.includes(apiKey));
  });

  it("accepts a config at the size limit and rejects the next byte", () => {
    const atLimit = config + "#" + "x".repeat(maxConfigBytes - Buffer.byteLength(config) - 1);
    assert.equal(run(atLimit).status, 0);
    assert.equal(run(atLimit + "x").status, 1);
  });
});
