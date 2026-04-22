import { describe, it, expect, vi, beforeEach } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { ptyWrite } from "../lib/ipc";

const invokeMock = vi.mocked(invoke);

function base64(text: string): string {
  return Buffer.from(text, "utf-8").toString("base64");
}

describe("ptyWrite", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue(undefined);
  });

  it("sends ASCII text as UTF-8 base64", async () => {
    await ptyWrite("session-1", "hello");
    expect(invokeMock).toHaveBeenCalledWith("pty_write", {
      sessionId: "session-1",
      data: base64("hello"),
    });
  });

  it("sends control bytes as UTF-8 base64", async () => {
    await ptyWrite("s", "\x1b\r");
    expect(invokeMock).toHaveBeenCalledWith("pty_write", {
      sessionId: "s",
      data: base64("\x1b\r"),
    });
  });

  it("encodes non-Latin1 characters (arrows, emoji, CJK) as multi-byte UTF-8", async () => {
    // These all throw "InvalidCharacterError" under plain btoa().
    // Each must be encoded as its UTF-8 byte sequence before base64.
    const samples = ["➜", "🎉", "日本語", "café"];
    for (const text of samples) {
      invokeMock.mockClear();
      await ptyWrite("s", text);
      expect(invokeMock).toHaveBeenCalledWith("pty_write", {
        sessionId: "s",
        data: base64(text),
      });
    }
  });

  it("handles a full bracketed-paste payload with embedded Unicode", async () => {
    const payload = "\x1b[200~➜ hello\rworld\x1b[201~";
    await ptyWrite("s", payload);
    expect(invokeMock).toHaveBeenCalledWith("pty_write", {
      sessionId: "s",
      data: base64(payload),
    });
  });
});
