import { listAllSnapshots } from "./apps/web/src/lib/snapshot-loader.ts";

async function test() {
  const session = { userId: "test", role: "internal", locationId: "jVN1Fj8v5EwqM4THt1ND" };
  try {
    const result = await listAllSnapshots(session as any);
    console.log("Snapshots found:", result.base.length);
    console.log("Base IDs:", result.base.map(b => b.id));
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
