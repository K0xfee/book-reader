import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  deleteBook,
  getBook,
  listBooks,
  uploadBook,
} from "./books";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("books API client", () => {
  it("listBooks requests the collection and returns the parsed list", async () => {
    const items = [
      {
        id: "b1",
        title: "One",
        fileName: "one.pdf",
        chapterCount: 3,
        addedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(items));

    await expect(listBooks()).resolves.toEqual(items);
    expect(fetchSpy).toHaveBeenCalledWith("/api/books", undefined);
  });

  it("getBook encodes the id in the path", async () => {
    const meta = {
      id: "a b",
      title: "T",
      fileName: "t.pdf",
      chapters: [],
      addedAt: "2026-01-01T00:00:00.000Z",
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(meta));

    await expect(getBook("a b")).resolves.toEqual(meta);
    expect(fetchSpy).toHaveBeenCalledWith("/api/books/a%20b", undefined);
  });

  it("uploadBook posts the file as multipart form data", async () => {
    const meta = {
      id: "b1",
      title: "One",
      fileName: "one.pdf",
      chapters: [],
      addedAt: "2026-01-01T00:00:00.000Z",
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(meta, 201));
    const file = new File([new Uint8Array([1, 2, 3])], "one.pdf", {
      type: "application/pdf",
    });

    await expect(uploadBook(file)).resolves.toEqual(meta);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("/api/books");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("file")).toBe(file);
  });

  it("deleteBook sends a DELETE request", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteBook("b1")).resolves.toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledWith("/api/books/b1", {
      method: "DELETE",
    });
  });

  it("throws ApiError with the server message on non-2xx", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({ error: "not found" }, 404),
    );

    await expect(getBook("missing")).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
      message: "not found",
    });
  });

  it("throws ApiError on network failure", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));

    await expect(listBooks()).rejects.toBeInstanceOf(ApiError);
  });
});
