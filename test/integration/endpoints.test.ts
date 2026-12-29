//
// Copyright (c) 2026, Novant LLC
// Licensed under the MIT License
//
// Integration tests against the live API. These are read-only and
// verify response shape rather than specific values.
//

import { beforeAll, describe, expect, it } from "vitest";
import { anySourceId, client, testKey } from "./setup.js";

describe.skipIf(!testKey)("endpoints (live)", () => {
  let projId: number;
  let sourceId: string | undefined;

  beforeAll(async () => {
    projId = (await client.project()).proj_id;
    sourceId = await anySourceId();
  });

  it("project", async () => {
    const p = await client.project();
    expect(typeof p.proj_id).toBe("number");
    expect(typeof p.proj_name).toBe("string");
    expect(typeof p.area).toBe("number");
    expect(typeof p.tz).toBe("string");
    expect(typeof p.max_trend_years).toBe("number");
    expect(typeof p.max_finding_years).toBe("number");
    expect(p.currency).toMatch(/^[A-Z]{3}$/);
    expect(["F", "C"]).toContain(p.locale_temp_unit);
    expect(["read", "edit", "control"]).toContain(p.access);
  });

  it("project with own proj_id", async () => {
    expect((await client.zones({ proj_id: projId })).proj_id).toBe(projId);
  });

  it("assets", async () => {
    const res = await client.assets();
    expect(res.proj_id).toBe(projId);
    expect(typeof res.currency).toBe("string");
    for (const a of res.assets) {
      expect(typeof a.id).toBe("string");
      expect(typeof a.name).toBe("string");
      expect(typeof a.type).toBe("string");
    }
  });

  it("spaces", async () => {
    const res = await client.spaces();
    expect(res.proj_id).toBe(projId);
    for (const s of res.spaces) {
      expect(typeof s.id).toBe("string");
      expect(typeof s.name).toBe("string");
      if (s.parent_zone_ids) expect(Array.isArray(s.parent_zone_ids)).toBe(true);
    }
  });

  it("systems", async () => {
    const res = await client.systems();
    expect(res.proj_id).toBe(projId);
    expect(typeof res.currency).toBe("string");
    expect(Array.isArray(res.unassigned_assets)).toBe(true);
    for (const s of res.systems) {
      expect(s.id).toMatch(/^sys\.\d+$/);
      expect(typeof s.name).toBe("string");
      expect(typeof s.type).toBe("string");
      expect(typeof s.props).toBe("object");
      expect(Array.isArray(s.assets)).toBe(true);
      for (const a of s.assets) expect(a.parent_system_ids).toContain(s.id);
    }
    for (const a of res.unassigned_assets!) expect(a.parent_system_ids).toBeUndefined();
  });

  it("systems filtered by id leaves out unassigned_assets", async () => {
    const res = await client.systems({ system_ids: ["sys.1"] });
    expect(res.proj_id).toBe(projId);
    expect(res.unassigned_assets).toBeUndefined();
  });

  it("zones", async () => {
    const res = await client.zones();
    expect(res.proj_id).toBe(projId);
    for (const z of res.zones) {
      expect(typeof z.id).toBe("string");
      expect(typeof z.type).toBe("string");
    }
  });

  it("sources", async () => {
    const res = await client.sources();
    expect(res.proj_id).toBe(projId);
    for (const s of res.sources) {
      expect(typeof s.id).toBe("string");
      expect(typeof s.enabled).toBe("boolean");
      expect(typeof s.bound).toBe("boolean");
    }
    const bound = await client.sources({ bound_only: true });
    for (const s of bound.sources) expect(s.bound).toBe(true);
  });

  it("sourceMaps", async () => {
    const res = await client.sourceMaps();
    expect(res.proj_id).toBe(projId);
    for (const m of res.source_maps) {
      expect(typeof m.id).toBe("string");
      expect(typeof m.num_bound).toBe("number");
      for (const p of m.points) {
        expect(typeof p.id).toBe("number");
        if (p.enum !== undefined) {
          expect(p.enum_states?.map((s) => s.name)).toEqual(p.enum.split(","));
        }
      }
    }
  });

  it("points by source", async (ctx) => {
    if (!sourceId) return ctx.skip();
    const res = await client.points({ source_id: sourceId });
    expect(res.proj_id).toBe(projId);
    expect(res.source_id).toBe(sourceId);
    for (const p of res.points) {
      expect(p.id.startsWith(sourceId + ".")).toBe(true);
      expect(["num", "bool", "enum"]).toContain(p.kind);
      expect(typeof p.writable).toBe("boolean");
    }
  });

  it("points and values by space", async (ctx) => {
    const spaces = (await client.spaces()).spaces;
    if (spaces.length === 0) return ctx.skip();
    const spaceId = spaces[0].id;
    expect((await client.points({ space_id: spaceId })).space_id).toBe(spaceId);
    expect((await client.values({ space_id: spaceId })).space_id).toBe(spaceId);
  });

  it("values by source", async (ctx) => {
    if (!sourceId) return ctx.skip();
    const res = await client.values({ source_id: sourceId });
    expect(res.proj_id).toBe(projId);
    for (const v of res.values) {
      expect(typeof v.id).toBe("string");
      expect(["ok", "fault", "unknown"]).toContain(v.status);
      expect(v.val === null || v.val === "na" || typeof v.val === "number").toBe(true);
    }
  });

  it("values by source_ids", async (ctx) => {
    if (!sourceId) return ctx.skip();
    const res = await client.values({ source_ids: [sourceId] });
    expect(res.source_ids).toEqual([sourceId]);
  });

  it("trends", async (ctx) => {
    if (!sourceId) return ctx.skip();
    const points = (await client.points({ source_id: sourceId })).points;
    if (points.length === 0) return ctx.skip();
    const today = new Date().toISOString().slice(0, 10);
    const res = await client.trends({ point_ids: [points[0].id], date: today });
    expect(res.proj_id).toBe(projId);
    expect(res.point_ids).toEqual([points[0].id]);
    for (const row of res.trends) expect(typeof row.ts).toBe("string");
  });

  it("point props are registry props and not duplicated at the root", async (ctx) => {
    // if this fails, the API added a core point field: add it to
    // POINT_BASE_KEYS in src/client.ts (and novant-python)
    const known = new Set((await client.typedefPoints()).props.map((p) => p.id));
    let checked = 0;
    for (const s of (await client.sources({ bound_only: true })).sources) {
      for (const p of (await client.points({ source_id: s.id })).points) {
        expect(typeof p.props).toBe("object");
        for (const k of Object.keys(p.props)) {
          expect(known).toContain(k);
          expect(k in p).toBe(false);
          checked++;
        }
      }
    }
    if (checked === 0) ctx.skip();
  });

  it("scenes and schedules", async () => {
    expect((await client.scenes()).proj_id).toBe(projId);
    expect((await client.schedules()).proj_id).toBe(projId);
  });

  it("findings", async () => {
    const res = await client.findings();
    expect(res.proj_id).toBe(projId);
    expect(typeof res.currency).toBe("string");
    for (const f of res.findings) {
      expect(typeof f.id).toBe("string");
      expect(typeof f.inspector).toBe("string");
      expect(typeof f.inspector_rule).toBe("string");
      expect(f.month).toMatch(/^\d{4}-\d{2}$/);
      expect(typeof f.title).toBe("string");
      expect(Array.isArray(f.zone_ids)).toBe(true);
      expect(Array.isArray(f.space_ids)).toBe(true);
      expect(Array.isArray(f.asset_ids)).toBe(true);
      expect(Array.isArray(f.source_ids)).toBe(true);
    }
  });

  it("explorer ops / sources / points", async () => {
    expect(Array.isArray((await client.explorerOps()).ops)).toBe(true);
    const sources = (await client.explorerSources()).sources;
    const learned = sources.find((s) => s.last_learn);
    if (learned) {
      const res = await client.explorerPoints(learned.id);
      expect(res.source.id).toBe(learned.id);
    }
  });
});
