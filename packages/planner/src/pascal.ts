import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { createPascalMcpServer, createSceneOperations, SceneBridge } from "@pascal-app/mcp";

/** A Pascal scene as the editor saves it. */
export type Scene = {
  nodes: Record<string, unknown>;
  rootNodeIds: string[];
  collections?: Record<string, unknown>;
  materials?: Record<string, unknown>;
  installedPlugins?: string[];
};

export type PascalTool = { name: string; description: string; inputSchema: Record<string, unknown> };
export type Session = {
  tools: PascalTool[];
  /** Runs one Pascal tool and returns its JSON answer, or { error } when Pascal refuses it. */
  call: (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  scene: () => Scene;
  /** Adds or replaces scene materials (tiles, marble, paint); rooms then use them as "scene:<id>". */
  addMaterials: (materials: { id: string; name: string; material: Record<string, unknown> }[]) => void;
};

// shortcut: Pascal's scene store is one per process, so sessions run one at a time; move to
// @pascal-app/core/runtime detached stores if several people edit at once.
let queue: Promise<unknown> = Promise.resolve();

/** Opens Pascal's own tool host (the one its MCP server uses) on a scene, in memory, and runs `work` with it. */
export function withPascal<T>(scene: Scene | null, work: (s: Session) => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const bridge = new SceneBridge();
    if (scene) bridge.setScene(scene.nodes as never, scene.rootNodeIds as never, scene as never);
    else { bridge.setScene({}, [], {}); bridge.loadDefault(); } // loadDefault keeps whatever the shared store already holds
    const operations = createSceneOperations({ bridge });
    operations.designBriefRequired = false; // the brief gate is for open-ended furnishing; our plan fixes the furniture
    const server = createPascalMcpServer({ bridge, operations });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const client = new Client({ name: "site-diary-planner", version: "1" });
    await client.connect(b);
    try {
      const { tools } = await client.listTools();
      return await work({
        tools: tools.map((t) => ({ name: t.name, description: t.description ?? "", inputSchema: t.inputSchema as Record<string, unknown> })),
        call: async (name, args) => {
          const res = await client.callTool({ name, arguments: args });
          const text = (res.content as { type: string; text?: string }[]).find((c) => c.type === "text")?.text ?? "{}";
          let out: Record<string, unknown>;
          try { out = JSON.parse(text); } catch { out = { message: text }; }
          return res.isError && !out.error ? { error: text } : out;
        },
        scene: () => bridge.exportJSON() as Scene,
        addMaterials: (materials) => bridge.applyPatch(materials.map((material) => ({ op: "upsert_material", material })) as never),
      });
    } finally {
      await client.close();
      await server.close();
    }
  });
  queue = run.catch(() => {});
  return run;
}
