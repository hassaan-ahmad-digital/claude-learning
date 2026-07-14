import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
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
} from "lucide-react";
import {
  ToolInvocationMessage,
  describeToolInvocation,
} from "../ToolInvocationMessage";

afterEach(() => {
  cleanup();
});

// The `ToolInvocation` type is a strict discriminated union; tests build loose
// fixtures and cast through `unknown` so state/result combos aren't over-constrained.
function makeTI(props: Record<string, unknown>): ToolInvocation {
  return {
    toolCallId: "test-id",
    args: {},
    ...props,
  } as unknown as ToolInvocation;
}

// --- describeToolInvocation: one per command ------------------------------

test("describe create (done) -> Created / success / FilePlus / path", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "create", path: "/App.jsx" },
      result: "Done",
    })
  );
  expect(d.verb).toBe("Created");
  expect(d.status).toBe("success");
  expect(d.Icon).toBe(FilePlus);
  expect(d.path).toBe("/App.jsx");
});

test("describe create (in progress) -> Creating / pending", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "call",
      args: { command: "create", path: "/App.jsx" },
    })
  );
  expect(d.verb).toBe("Creating");
  expect(d.status).toBe("pending");
});

test("describe str_replace -> Edited / FilePen", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "str_replace", path: "/components/Card.jsx" },
      result: "Done",
    })
  );
  expect(d.verb).toBe("Edited");
  expect(d.Icon).toBe(FilePen);
  expect(d.path).toBe("/components/Card.jsx");
});

test("describe insert -> Inserted into / ListPlus (distinct from str_replace)", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "insert", path: "/App.jsx" },
      result: "Done",
    })
  );
  expect(d.verb).toBe("Inserted into");
  expect(d.Icon).toBe(ListPlus);
});

test("describe view -> Viewed / Eye", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "view", path: "/App.jsx" },
      result: "contents",
    })
  );
  expect(d.verb).toBe("Viewed");
  expect(d.Icon).toBe(Eye);
});

test("describe undo_edit (always Error result) -> error / Undo2", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "undo_edit", path: "/App.jsx" },
      result: "Error: undo_edit command is not supported in this version.",
    })
  );
  expect(d.verb).toBe("Failed to undo edit to");
  expect(d.status).toBe("error");
  expect(d.Icon).toBe(Undo2);
});

test("describe rename (success) -> Renamed / path + newPath / FileSymlink", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "file_manager",
      state: "result",
      args: { command: "rename", path: "/A.jsx", new_path: "/B.jsx" },
      result: { success: true, message: "Successfully renamed /A.jsx to /B.jsx" },
    })
  );
  expect(d.verb).toBe("Renamed");
  expect(d.path).toBe("/A.jsx");
  expect(d.newPath).toBe("/B.jsx");
  expect(d.Icon).toBe(FileSymlink);
});

test("describe rename (failure object) -> Failed to rename / error", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "file_manager",
      state: "result",
      args: { command: "rename", path: "/A.jsx", new_path: "/B.jsx" },
      result: { success: false, error: "Failed to rename /A.jsx to /B.jsx" },
    })
  );
  expect(d.verb).toBe("Failed to rename");
  expect(d.status).toBe("error");
});

test("describe delete (success) -> Deleted / Trash2", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "file_manager",
      state: "result",
      args: { command: "delete", path: "/components/Old.jsx" },
      result: { success: true, message: "Successfully deleted /components/Old.jsx" },
    })
  );
  expect(d.verb).toBe("Deleted");
  expect(d.Icon).toBe(Trash2);
  expect(d.path).toBe("/components/Old.jsx");
});

test("describe delete (failure object) -> Failed to delete / error", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "file_manager",
      state: "result",
      args: { command: "delete", path: "/components/Old.jsx" },
      result: { success: false, error: "Failed to delete /components/Old.jsx" },
    })
  );
  expect(d.verb).toBe("Failed to delete");
  expect(d.status).toBe("error");
});

test("describe str_replace_editor with Error: string result -> error status", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: { command: "create", path: "/App.jsx" },
      result: "Error: file already exists",
    })
  );
  expect(d.status).toBe("error");
  expect(d.verb).toBe("Failed to create");
});

test("describe unknown toolName -> raw name / Wrench / no path", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "some_tool",
      state: "result",
      args: { command: "frobnicate", path: "/x" },
      result: "ok",
    })
  );
  expect(d.verb).toBe("some_tool");
  expect(d.Icon).toBe(Wrench);
  expect(d.path).toBeUndefined();
});

test("describe missing command (args {}) -> falls back to raw tool name", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "result",
      args: {},
      result: "Success",
    })
  );
  expect(d.verb).toBe("str_replace_editor");
  expect(d.Icon).toBe(Wrench);
});

test("describe partial-call -> pending status", () => {
  const d = describeToolInvocation(
    makeTI({
      toolName: "str_replace_editor",
      state: "partial-call",
      args: {},
    })
  );
  expect(d.status).toBe("pending");
});

// --- ToolInvocationMessage: rendering -------------------------------------

test("renders friendly verb and full path for a create call", () => {
  render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "str_replace_editor",
        state: "result",
        args: { command: "create", path: "/App.jsx" },
        result: "Done",
      })}
    />
  );
  expect(screen.getByText("Created")).toBeDefined();
  expect(screen.getByText("/App.jsx")).toBeDefined();
});

test("renders spinner (no green dot) while pending", () => {
  const { container } = render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "str_replace_editor",
        state: "call",
        args: { command: "create", path: "/App.jsx" },
      })}
    />
  );
  expect(container.querySelector(".animate-spin")).not.toBeNull();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("renders green dot (no spinner) on success", () => {
  const { container } = render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "str_replace_editor",
        state: "result",
        args: { command: "create", path: "/App.jsx" },
        result: "Done",
      })}
    />
  );
  expect(container.querySelector(".bg-emerald-500")).not.toBeNull();
  expect(container.querySelector(".animate-spin")).toBeNull();
});

test("renders warning indicator and 'Failed to' text on error", () => {
  const { container } = render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "file_manager",
        state: "result",
        args: { command: "delete", path: "/Old.jsx" },
        result: { success: false, error: "Failed to delete /Old.jsx" },
      })}
    />
  );
  expect(container.querySelector(".text-amber-500")).not.toBeNull();
  expect(screen.getByText(/Failed to/)).toBeDefined();
});

test("renders both paths and an arrow for a rename", () => {
  render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "file_manager",
        state: "result",
        args: { command: "rename", path: "/A.jsx", new_path: "/B.jsx" },
        result: { success: true, message: "renamed" },
      })}
    />
  );
  expect(screen.getByText("Renamed")).toBeDefined();
  expect(screen.getByText("/A.jsx")).toBeDefined();
  expect(screen.getByText("/B.jsx")).toBeDefined();
  expect(screen.getByText("→")).toBeDefined();
});

test("path is monospaced, verb is not", () => {
  render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "str_replace_editor",
        state: "result",
        args: { command: "create", path: "/App.jsx" },
        result: "Done",
      })}
    />
  );
  expect(screen.getByText("/App.jsx").className).toContain("font-mono");
  expect(screen.getByText("Created").className).not.toContain("font-mono");
});

test("falls back to raw tool name for an unknown tool", () => {
  render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "some_tool",
        state: "result",
        args: {},
        result: "ok",
      })}
    />
  );
  expect(screen.getByText("some_tool")).toBeDefined();
});

test("known call no longer shows the raw internal tool name", () => {
  render(
    <ToolInvocationMessage
      toolInvocation={makeTI({
        toolName: "str_replace_editor",
        state: "result",
        args: { command: "create", path: "/App.jsx" },
        result: "Done",
      })}
    />
  );
  expect(screen.queryByText("str_replace_editor")).toBeNull();
});
