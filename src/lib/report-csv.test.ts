import {describe,it,expect} from "vitest";
import {csvCell,monthRange} from "./report-csv";
describe("report CSV",()=>{it("escapes quotes",()=>expect(csvCell('a"b')).toBe('"a""b"'));it("neutralizes formulas",()=>expect(csvCell(" =1+1")).toBe("\"' =1+1\""));it("uses Sri Lanka month boundaries",()=>expect(monthRange("2026-12")?.gte.toISOString()).toBe("2026-11-30T18:30:00.000Z"));it("rejects invalid months",()=>expect(monthRange("2026-13")).toBeNull());});
