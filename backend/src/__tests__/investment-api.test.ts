import { describe, expect, it } from "vitest";
import { api, AuthedClient, registerAndLogin } from "./helpers";

const BASE = "/api/v1/investments";

const createAsset = async (
  client: AuthedClient,
  overrides?: Record<string, unknown>,
) => {
  const res = await client.post(BASE).send({
    name: "Nifty 50 Index Fund",
    assetType: "mutual_fund",
    ...overrides,
  });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; name: string };
};

const addTrade = (
  client: AuthedClient,
  assetId: string,
  payload: Record<string, unknown>,
) =>
  client.post(`${BASE}/${assetId}/transactions`).send({
    type: "buy",
    quantity: 10,
    price: 100,
    date: "2026-01-01",
    ...payload,
  });

describe("investments API", () => {
  it("requires authentication", async () => {
    const res = await api().get(`${BASE}/holdings`);

    expect(res.status).toBe(401);
  });

  it("creates an investment without a price", async () => {
    const { client } = await registerAndLogin();

    const res = await client.post(BASE).send({
      name: "Reliance",
      symbol: "RELIANCE",
      assetType: "stock",
    });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe("Investment created successfully");
    expect(res.body.data).toMatchObject({
      name: "Reliance",
      symbol: "RELIANCE",
      assetType: "stock",
      currentPrice: null,
      isArchived: false,
    });
  });

  it("creates an investment with a price as a number", async () => {
    const { client } = await registerAndLogin();

    const res = await client
      .post(BASE)
      .send({ name: "Gold ETF", assetType: "etf", currentPrice: "61.2345" });

    expect(res.status).toBe(201);
    expect(res.body.data.currentPrice).toBe(61.2345);
    expect(res.body.data.priceUpdatedAt).not.toBeNull();
  });

  it("rejects an invalid asset type and a missing name", async () => {
    const { client } = await registerAndLogin();

    const badType = await client
      .post(BASE)
      .send({ name: "Thing", assetType: "gold" });
    expect(badType.status).toBe(400);
    expect(badType.body.message).toBe(
      "Asset type must be one of: stock, etf, mutual_fund, crypto, other",
    );

    const noName = await client.post(BASE).send({ assetType: "stock" });
    expect(noName.status).toBe(400);
    expect(noName.body.message).toBe("Name is required");
  });

  it("rejects a duplicate name", async () => {
    const { client } = await registerAndLogin();
    await createAsset(client);

    const res = await client
      .post(BASE)
      .send({ name: "Nifty 50 Index Fund", assetType: "etf" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe(
      "An investment with this name already exists",
    );
  });

  it("computes holdings, gain/loss and the portfolio summary", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client, { currentPrice: 140 });

    expect((await addTrade(client, asset.id, {})).status).toBe(201);
    expect(
      (await addTrade(client, asset.id, { price: 120, date: "2026-01-02" }))
        .status,
    ).toBe(201);
    expect(
      (
        await addTrade(client, asset.id, {
          type: "sell",
          quantity: 5,
          price: 130,
          date: "2026-01-03",
        })
      ).status,
    ).toBe(201);

    const res = await client.get(`${BASE}/holdings`);

    expect(res.status).toBe(200);
    expect(res.body.data.holdings).toHaveLength(1);
    expect(res.body.data.holdings[0]).toMatchObject({
      quantity: 15,
      avgCost: 110,
      costBasis: 1650,
      realizedPnl: 100,
      currentPrice: 140,
      currentValue: 2100,
      unrealizedPnl: 450,
      unrealizedPnlPct: 27.27,
    });
    expect(res.body.data.holdings[0].asset.name).toBe("Nifty 50 Index Fund");
    expect(res.body.data.summary).toEqual({
      costBasis: 1650,
      currentValue: 2100,
      unrealizedPnl: 450,
      realizedPnl: 100,
      allHoldingsPriced: true,
    });
  });

  it("returns null value fields and flags an unpriced holding", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);
    await addTrade(client, asset.id, {});

    const res = await client.get(`${BASE}/holdings`);

    expect(res.status).toBe(200);
    expect(res.body.data.holdings[0]).toMatchObject({
      quantity: 10,
      costBasis: 1000,
      currentValue: null,
      unrealizedPnl: null,
      unrealizedPnlPct: null,
    });
    expect(res.body.data.summary.allHoldingsPriced).toBe(false);
  });

  it("updates the price and rejects an invalid one", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);

    const ok = await client.patch(`${BASE}/${asset.id}/price`).send({
      price: 150.5,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.currentPrice).toBe(150.5);
    expect(ok.body.data.priceUpdatedAt).not.toBeNull();

    const bad = await client
      .patch(`${BASE}/${asset.id}/price`)
      .send({ price: -1 });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe(
      "Price must be a non-negative number with at most 4 decimal places",
    );
  });

  it("accepts fractional quantities but rejects invalid transaction input", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client, {
      name: "Bitcoin",
      assetType: "crypto",
    });

    const fractional = await addTrade(client, asset.id, {
      quantity: "0.000001",
      price: 5000000,
    });
    expect(fractional.status).toBe(201);
    expect(fractional.body.data.quantity).toBe(0.000001);

    const tooPrecise = await addTrade(client, asset.id, {
      quantity: "0.0000001",
    });
    expect(tooPrecise.status).toBe(400);

    const zero = await addTrade(client, asset.id, { quantity: 0 });
    expect(zero.status).toBe(400);

    const badType = await addTrade(client, asset.id, { type: "hold" });
    expect(badType.status).toBe(400);
    expect(badType.body.message).toBe("Type must be one of: buy, sell");

    const badDate = await addTrade(client, asset.id, { date: "not-a-date" });
    expect(badDate.status).toBe(400);
    expect(badDate.body.message).toBe("Date is invalid");
  });

  it("rejects selling more than is held", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);
    await addTrade(client, asset.id, {});

    const res = await addTrade(client, asset.id, {
      type: "sell",
      quantity: 11,
      date: "2026-01-02",
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/^Cannot sell 11; only 10 held/);
  });

  it("lists transactions newest first", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);
    await addTrade(client, asset.id, { date: "2026-01-01", note: "first" });
    await addTrade(client, asset.id, { date: "2026-02-01", note: "second" });

    const res = await client.get(`${BASE}/${asset.id}/transactions`);

    expect(res.status).toBe(200);
    expect(
      (res.body.data as { note: string }[]).map((row) => row.note),
    ).toEqual(["second", "first"]);
    expect(res.body.data[0].quantity).toBe(10);
  });

  it("blocks deleting a buy that a later sell depends on", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);
    const buy = await addTrade(client, asset.id, {});
    const sell = await addTrade(client, asset.id, {
      type: "sell",
      quantity: 5,
      date: "2026-01-02",
    });

    const blocked = await client.delete(
      `${BASE}/transactions/${buy.body.data.id}`,
    );
    expect(blocked.status).toBe(400);
    expect(blocked.body.message).toMatch(/^Cannot sell/);

    const deleteSell = await client.delete(
      `${BASE}/transactions/${sell.body.data.id}`,
    );
    expect(deleteSell.status).toBe(200);
    expect(deleteSell.body.message).toBe(
      "Investment transaction deleted successfully",
    );

    const deleteBuy = await client.delete(
      `${BASE}/transactions/${buy.body.data.id}`,
    );
    expect(deleteBuy.status).toBe(200);

    const list = await client.get(`${BASE}/${asset.id}/transactions`);
    expect(list.body.data).toHaveLength(0);
  });

  it("archives, hides from holdings, blocks new trades, and restores", async () => {
    const { client } = await registerAndLogin();
    const asset = await createAsset(client);
    await addTrade(client, asset.id, {});

    const archived = await client.delete(`${BASE}/${asset.id}`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.isArchived).toBe(true);
    expect(archived.body.data.archivedAt).not.toBeNull();

    const again = await client.delete(`${BASE}/${asset.id}`);
    expect(again.status).toBe(404);

    const holdings = await client.get(`${BASE}/holdings`);
    expect(holdings.body.data.holdings).toHaveLength(0);

    const blocked = await addTrade(client, asset.id, {});
    expect(blocked.status).toBe(400);
    expect(blocked.body.message).toBe("Investment is archived");

    const archivedList = await client.get(BASE).query({ archived: "true" });
    expect(archivedList.status).toBe(200);
    expect(archivedList.body.data).toHaveLength(1);
    const activeList = await client.get(BASE);
    expect(activeList.body.data).toHaveLength(0);

    const restored = await client.patch(`${BASE}/${asset.id}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body.data.isArchived).toBe(false);
    expect(restored.body.data.archivedAt).toBeNull();

    const restoredAgain = await client.patch(`${BASE}/${asset.id}/restore`);
    expect(restoredAgain.status).toBe(404);
    expect(restoredAgain.body.message).toBe("Archived investment not found");

    expect(
      (await client.get(`${BASE}/holdings`)).body.data.holdings,
    ).toHaveLength(1);
  });

  it("rejects an invalid id and an invalid archived filter", async () => {
    const { client } = await registerAndLogin();

    const badId = await client.get(`${BASE}/not-a-uuid/transactions`);
    expect(badId.status).toBe(400);
    expect(badId.body.message).toBe("Investment id is invalid");

    const badFilter = await client.get(BASE).query({ archived: "maybe" });
    expect(badFilter.status).toBe(400);
    expect(badFilter.body.message).toBe("archived must be true or false");
  });

  it("keeps one user's investments invisible to another", async () => {
    const userA = await registerAndLogin();
    const userB = await registerAndLogin();
    const asset = await createAsset(userA.client);
    const buy = await addTrade(userA.client, asset.id, {});

    expect((await addTrade(userB.client, asset.id, {})).status).toBe(404);
    expect(
      (await userB.client.get(`${BASE}/${asset.id}/transactions`)).status,
    ).toBe(404);
    expect(
      (await userB.client.patch(`${BASE}/${asset.id}/price`).send({ price: 1 }))
        .status,
    ).toBe(404);
    expect((await userB.client.delete(`${BASE}/${asset.id}`)).status).toBe(404);
    expect(
      (await userB.client.patch(`${BASE}/${asset.id}/restore`)).status,
    ).toBe(404);
    expect(
      (await userB.client.delete(`${BASE}/transactions/${buy.body.data.id}`))
        .status,
    ).toBe(404);

    expect(
      (await userB.client.get(`${BASE}/holdings`)).body.data.holdings,
    ).toHaveLength(0);
    expect((await userB.client.get(BASE)).body.data).toHaveLength(0);
    expect(
      (await userA.client.get(`${BASE}/holdings`)).body.data.holdings,
    ).toHaveLength(1);
  });
});
