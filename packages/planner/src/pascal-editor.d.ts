import type { ComponentType, ReactNode } from "react";

export type SceneGraph = { nodes: Record<string, unknown>; rootNodeIds: string[]; collections?: Record<string, unknown>; materials?: Record<string, unknown>; installedPlugins?: string[] };
export type SidebarTab = { id: string; label: string; icon?: ReactNode; component: ComponentType };

/** The parts of @pascal-app/editor's EditorProps this app passes. */
export declare const Editor: ComponentType<{
  layoutVersion?: "v1" | "v2";
  projectId?: string | null;
  onLoad?: () => Promise<SceneGraph | null>;
  onSave?: (scene: SceneGraph, options?: { keepalive?: boolean }) => Promise<void>;
  sidebarTabs?: SidebarTab[];
  columnTabId?: string;
  pluginsMenuSection?: string;
  navbarSlot?: ReactNode;
}>;
export declare function applySceneGraphToEditor(scene?: SceneGraph | null): void;
/** Pascal's editor store; `modelExport` is set once the 3D view is up (null before). */
export declare const useEditor: { getState(): { modelExport: ((format: "glb", options?: { download?: boolean }) => Promise<unknown>) | null } };
export declare const builtinPlugin: unknown;
export declare function loadPlugin(plugin: unknown): Promise<unknown>;
