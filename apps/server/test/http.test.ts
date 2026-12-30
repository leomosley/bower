import { expect, test } from "bun:test";
import { isAllowed } from "../src/http/access.ts";
import { parseRange } from "../src/http/files.ts";

test("only pages served by bower can reach it", () => {
  expect(isAllowed({ host: "localhost:4747", origin: "http://localhost:4747" }, [4747])).toBe(true);
  expect(isAllowed({ host: "localhost:4747", origin: "https://example.com" }, [4747])).toBe(false);
  expect(isAllowed({ host: "example.com:4747" }, [4747])).toBe(false);
});

test("byte ranges cover open, closed and trailing requests", () => {
  expect(parseRange("bytes=10-", 100)).toEqual({ start: 10, end: 99 });
  expect(parseRange("bytes=10-500", 100)).toEqual({ start: 10, end: 99 });
  expect(parseRange("bytes=-20", 100)).toEqual({ start: 80, end: 99 });
  expect(parseRange("bytes=100-", 100)).toBeNull();
});
