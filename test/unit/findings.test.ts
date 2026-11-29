//
// Copyright (c) 2026, Novant LLC
// Licensed under the MIT License
//
// Unit tests for the findings endpoints. These stub fetch and do not hit
// the live API.
//

import { describe, expect, it } from "vitest";
import { stubClient } from "./helpers.js";

const SAMPLE = {
  proj_id: 4821,
  currency: "USD",
  findings: [
    {
      id: "9f2c4e1a7b03d5e8",
      inspector: "skyspark",
      inspector_rule: "heat_cool",
      month: "2026-11",
      title: "Reheat open while cooling",
      details: "Reheat valves at 80% on 6 of 23 days.",
      recommendation: "Check the reheat valve actuators.",
      zone_ids: [],
      space_ids: [],
      asset_ids: ["a.12", "a.13"],
      source_ids: [],
      minutes: 2280,
      avoidable_cost: 15300,
      created_at: "2026-11-03T06:00:12Z",
      updated_at: "2026-11-28T06:00:09Z",
    },
  ],
};

describe("findings", () => {
  it("defaults to no params", async () => {
    const { client, last, query } = stubClient(SAMPLE);
    await client.findings();
    expect(last().method).toBe("GET");
    expect(last().url.pathname).toBe("/v1/findings");
    expect(query()).toEqual({});
  });

  it("sends month", async () => {
    const { client, query } = stubClient(SAMPLE);
    await client.findings({ month: "2026-11" });
    expect(query()).toEqual({ month: "2026-11" });
  });

  it("sends range and filters", async () => {
    const { client, query } = stubClient(SAMPLE);
    await client.findings({
      start_month: "2025-12",
      end_month: "2026-11",
      inspector: "skyspark",
      inspector_rule: "heat_cool",
      zone_ids: ["z.1"],
      space_ids: ["sp.3"],
      asset_ids: ["a.12", "a.13"],
      source_ids: ["s.2"],
    });
    expect(query()).toEqual({
      start_month: "2025-12",
      end_month: "2026-11",
      inspector: "skyspark",
      inspector_rule: "heat_cool",
      zone_ids: "z.1",
      space_ids: "sp.3",
      asset_ids: "a.12,a.13",
      source_ids: "s.2",
    });
  });

  it("returns the response unchanged", async () => {
    const { client } = stubClient(SAMPLE);
    expect(await client.findings()).toEqual(SAMPLE);
  });
});

describe("importFindings", () => {
  it("posts csv", async () => {
    const resp = { proj_id: 4821, status: "ok", created: 1, updated: 0, unchanged: 0, skipped: 0 };
    const { client, last, query } = stubClient(resp);
    const csv = "inspector,inspector_rule,month,title\nskyspark,heat_cool,2026-11,Reheat\n";
    const res = await client.importFindings(csv);
    expect(last().method).toBe("POST");
    expect(last().url.pathname).toBe("/v1/import/findings");
    expect(last().headers["Content-Type"]).toBe("text/csv");
    expect(last().body).toBe(csv);
    expect(query()).toEqual({});
    expect(res.created).toBe(1);
    expect(res.skipped).toBe(0);
  });
});
