import {describe,expect,it} from "vitest";
import {allowRequest} from "./rate-limit";
describe("in-memory rate limit",()=>{it("allows up to the limit and blocks the next request",()=>{const key="test-"+crypto.randomUUID();expect(allowRequest(key,2,60000)).toBe(true);expect(allowRequest(key,2,60000)).toBe(true);expect(allowRequest(key,2,60000)).toBe(false);});});