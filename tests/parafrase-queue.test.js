"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { boot, jpg } = require("./pf-helper");

async function paid(t, tag, opts = {}) {
  const j = await (await t.order(await t.upload(tag), opts)).json();
  assert.ok(j.token, JSON.stringify(j));
  assert.strictEqual((await t.proof(j.token, await jpg(Math.floor(Math.random() * 200) + 20))).status, 200);
  t.m.orders.confirmPayment(j.orderId, "admin");
  return j;
}
const view = async (t, j) => (await (await fetch(t.base + "/ms/parafrase/order/" + j.token)).json());
const sleep = ms => new Promise(r => setTimeout(r, ms));





