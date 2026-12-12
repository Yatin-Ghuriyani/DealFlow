import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../index.js';
import { connectDB, disconnectDB } from '../db.js';
import { seedDatabase } from '../data/seed.js';

let server;
let baseUrl;
let dbReady = false;

describe('API smoke tests', () => {
  before(async () => {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dealflow_test';
    try {
      await connectDB(uri);
      await seedDatabase({ forceResetRequests: true });
      dbReady = true;
    } catch {
      dbReady = false;
    }

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (dbReady && mongoose.connection.readyState === 1) {
      await disconnectDB();
    }
  });

  it('GET /api/docs returns endpoint catalog without DB', async () => {
    const r = await fetch(`${baseUrl}/api/docs`);
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.ok(Array.isArray(data.endpoints) && data.endpoints.length >= 12);
  });

  it('POST /api/intake/parse works even without DB for rule parsing', async (t) => {
    if (!dbReady) return t.skip('MongoDB not running in this test environment');
    const r = await fetch(`${baseUrl}/api/intake/parse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        text: 'Sharma Foods in Bhopal needs printed food-grade pouches, 20,000 units/month, Madhya Pradesh, FSSAI, budget Rs 2.5-4 per unit.'
      })
    });
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.draft.parsed_by, 'rules');
    assert.equal(data.draft.city.value, 'Bhopal');
  });

  it('GET /api/matches/c001 returns Narmada #1 and excludes Coastal Pack', async (t) => {
    if (!dbReady) return t.skip('MongoDB not running in this test environment');
    const r = await fetch(`${baseUrl}/api/matches/c001?direction=need`);
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.matches[0].company_id, 'c002');
    assert.ok(data.excluded.some((e) => e.company_id === 'c003'));
  });

  it('POST /api/requests and PATCH /api/requests/:id persist deal pipeline transitions', async (t) => {
    if (!dbReady) return t.skip('MongoDB not running in this test environment');
    const createRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        from_company: 'c001',
        to_company: 'c004',
        direction: 'offer',
        need_id: 'c004_n1',
        offer_id: 'c001_o1',
        match_snapshot: { score: 72, source_item: { title: 'Contract manufacturing' }, matched_item: { title: 'Fried snacks' } },
        message: 'Hello Malwa Crunch team, Sharma Foods in Bhopal can supply 2 of our 8 tonnes monthly namkeen capacity.'
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const reqId = created.request.id;

    const patchRes = await fetch(`${baseUrl}/api/requests/${reqId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'in_discussion', note: 'Accepted by Malwa Crunch', actor_company: 'c004' })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.request.status, 'in_discussion');
    assert.equal(patched.request.timeline.length, 2);

    const resetRes = await fetch(`${baseUrl}/api/demo/reset`, { method: 'POST' });
    assert.equal(resetRes.status, 200);
  });

  it('GET /api/meta and POST /api/eval/run return live counts and metrics', async (t) => {
    if (!dbReady) return t.skip('MongoDB not running in this test environment');
    const evalRes = await fetch(`${baseUrl}/api/eval/run`, { method: 'POST' });
    assert.equal(evalRes.status, 200);
    const evalData = await evalRes.json();
    assert.equal(evalData.evaluation.metrics.constraint_accuracy, 100);

    const metaRes = await fetch(`${baseUrl}/api/meta`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.ok(meta.counts.companies >= 130);
    assert.equal(meta.last_eval.metrics.constraint_accuracy, 100);
  });
});
