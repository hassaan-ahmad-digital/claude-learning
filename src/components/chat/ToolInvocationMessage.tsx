"use client";

import type { ToolInvocation } from "ai";
import {
  FilePlus,
  FilePen,
  ListPlus,
  Eye,
  Undo2,
  FileSymlink,
  Trash2,
  Wrench,
  AlertTriangle,
  Loader2,
  type LucideIcon,
} from "lucide-react";

export type ToolStatus = "pending" | "success" | "error";

export interface ToolDescriptor {
  verb: string;
  path?: string;
  newPath?: string;
  status: ToolStatus;
  Icon: LucideIcon;
}

interface ActionWording {
  pending: string;
  success: string;
  error: string;
  Icon: LucideIcon;
}

// Maps `${toolName}:${command}` to human-readable wording per status + an icon.
const ACTIONS: Record<string, ActionWording> = {
  "str_replace_editor:create": {
    pending: "Creating",
    success: "Created",
    error: "Failed to create",
    Icon: FilePlus,
  },
  "str_replace_editor:str_replace": {
    pending: "Editing",
    success: "Edited",
    error: "Failed to edit",
    Icon: FilePen,
  },
  "str_replace_editor:insert": {
    pending: "Inserting into",
    success: "Inserted into",
    error: "Failed to insert into",
    Icon: ListPlus,
  },
  "str_replace_editor:view": {
    pending: "Viewing",
    success: "Viewed",
    error: "Failed to view",
    Icon: Eye,
  },
  "str_replace_editor:undo_edit": {
    pending: "Undoing edit to",
    success: "Undid edit to",
    error: "Failed to undo edit to",
    Icon: Undo2,
  },
  "file_manager:rename": {
    pending: "Renaming",
    success: "Renamed",
    error: "Failed to rename",
    Icon: FileSymlink,
  },
  "file_manager:delete": {
    pending: "Deleting",
    success: "Deleted",
    error: "Failed to delete",
    Icon: Trash2,
  },
};

function resultIsError(result: unknown): boolean {
  if (typeof result === "string") return result.startsWith("Error:");
  if (result && typeof result === "object" && "success" in result) {
    return (result as { success?: boolean }).success === false;
  }
  return false;
}

export function describeToolInvocation(
  toolInvocation: ToolInvocation
): ToolDescriptor {
  const { toolName, state } = toolInvocation;
  const args = (toolInvocation.args ?? {}) as {
    command?: string;
    path?: string;
    new_path?: string;
  };
  const result = "result" in toolInvocation ? toolInvocation.result : undefined;

  const status: ToolStatus =
    state !== "result"
      ? "pending"
      : resultIsError(result)
      ? "error"
      : "success";

  const action = args.command
    ? ACTIONS[`${toolName}:${args.command}`]
    : undefined;

  // Unknown tool/command (or args not streamed yet): degrade to the raw tool
  // name so we never render worse than the pre-existing chip, and never crash.
  if (!action) {
    return { verb: toolName || "Tool", status, Icon: Wrench };
  }

  const path = typeof args.path === "string" ? args.path : undefined;
  const newPath =
    typeof args.new_path === "string" ? args.new_path : undefined;

  return {
    verb: action[status],
    path: path || undefined,
    newPath: newPath || undefined,
    status,
    Icon: action.Icon,
  };
}

function StatusIndicator({ status }: { status: ToolStatus }) {
  if (status === "pending") {
    return <Loader2 className="w-3 h-3 animate-spin text-blue-600" />;
  }
  if (status === "error") {
    return <AlertTriangle className="w-3 h-3 text-amber-500" />;
  }
  return <div className="w-2 h-2 rounded-full bg-emerald-500" />;
}

interface ToolInvocationMessageProps {
  toolInvocation: ToolInvocation;
}

export function ToolInvocationMessage({
  toolInvocation,
}: ToolInvocationMessageProps) {
  const { verb, path, newPath, status, Icon } =
    describeToolInvocation(toolInvocation);

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs border border-neutral-200">
      <Icon className="w-3 h-3 text-neutral-500" />
      <span className="text-neutral-700">{verb}</span>
      {path && <span className="font-mono text-neutral-700">{path}</span>}
      {newPath && (
        <>
          <span className="text-neutral-400">→</span>
          <span className="font-mono text-neutral-700">{newPath}</span>
        </>
      )}
      <StatusIndicator status={status} />
    </div>
  );
}
