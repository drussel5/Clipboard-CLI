process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret-key-for-testing';
process.env.ENCRYPTION_KEY = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

import request from 'supertest';
import { createApp } from '../app';
import { initializeDb, closeDb, getDb } from '../database';
import express from 'express';

let app: express.Application;
let authToken: string;
let snippetId: string;

beforeAll(() => {
  initializeDb();
  app = createApp();
});

afterAll(() => {
  closeDb();
});

describe('Health', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('ok');
  });
});

describe('Auth', () => {
  it('POST /api/auth/register creates a user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testuser', password: 'securepassword123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.username).toBe('testuser');
    authToken = res.body.data.token;
  });

  it('POST /api/auth/register rejects duplicate', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testuser', password: 'anotherpassword1' });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/auth/register validates input', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'ab', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/auth/login returns token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'testuser', password: 'securepassword123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
  });

  it('POST /api/auth/login rejects invalid password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'testuser', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/auth/me returns user info', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('testuser');
  });

  it('GET /api/auth/me rejects without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('Snippets', () => {
  it('POST /api/snippets creates a snippet', async () => {
    const res = await request(app)
      .post('/api/snippets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Hello World',
        content: 'console.log("hello world");',
        tags: ['javascript', 'example'],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.title).toBe('Hello World');
    expect(res.body.data.language).toBe('javascript');
    snippetId = res.body.data.id;
  });

  it('POST /api/snippets detects Python', async () => {
    const res = await request(app)
      .post('/api/snippets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Python Example',
        content: 'def hello():\n    print("hello")\n\nif __name__ == "__main__":\n    hello()',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.language).toBe('python');
  });

  it('GET /api/snippets lists snippets', async () => {
    const res = await request(app)
      .get('/api/snippets')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/snippets supports search', async () => {
    const res = await request(app)
      .get('/api/snippets?search=Hello')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/snippets/:id returns a snippet', async () => {
    const res = await request(app)
      .get(`/api/snippets/${snippetId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(snippetId);
  });

  it('PUT /api/snippets/:id updates a snippet', async () => {
    const res = await request(app)
      .put(`/api/snippets/${snippetId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Updated Title' });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Updated Title');
  });

  it('DELETE /api/snippets/:id deletes a snippet', async () => {
    const createRes = await request(app)
      .post('/api/snippets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'To Delete', content: 'delete me' });

    const res = await request(app)
      .delete(`/api/snippets/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/snippets');
    expect(res.status).toBe(401);
  });
});

describe('Secrets', () => {
  it('POST /api/secrets stores an encrypted secret', async () => {
    const res = await request(app)
      .post('/api/secrets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ key: 'DATABASE_URL', value: 'postgres://localhost:5432/mydb' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.key).toBe('DATABASE_URL');
    expect(res.body.data.created).toBe(true);
  });

  it('POST /api/secrets upserts existing key', async () => {
    const res = await request(app)
      .post('/api/secrets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ key: 'DATABASE_URL', value: 'postgres://localhost:5432/updated' });

    expect(res.status).toBe(200);
    expect(res.body.data.updated).toBe(true);
  });

  it('GET /api/secrets lists keys without values', async () => {
    const res = await request(app)
      .get('/api/secrets')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data[0].key).toBe('DATABASE_URL');
    expect(res.body.data[0].value).toBeUndefined();
  });

  it('GET /api/secrets/:key returns decrypted value', async () => {
    const res = await request(app)
      .get('/api/secrets/DATABASE_URL')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.value).toBe('postgres://localhost:5432/updated');
  });

  it('GET /api/secrets/:key returns 404 for missing key', async () => {
    const res = await request(app)
      .get('/api/secrets/NONEXISTENT')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(404);
  });

  it('DELETE /api/secrets/:key removes a secret', async () => {
    await request(app)
      .post('/api/secrets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ key: 'TEMP_KEY', value: 'temp' });

    const res = await request(app)
      .delete('/api/secrets/TEMP_KEY')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
  });
});

describe('Share Links', () => {
  let shareToken: string;
  let shareLinkId: string;

  it('POST /api/share creates a share link', async () => {
    const res = await request(app)
      .post('/api/share')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ snippet_id: snippetId, expires_in_hours: 1 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.url).toContain('/api/share/');
    shareToken = res.body.data.token;
    shareLinkId = res.body.data.id;
  });

  it('GET /api/share/:token returns shared snippet (no auth required)', async () => {
    const res = await request(app).get(`/api/share/${shareToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.snippet.id).toBe(snippetId);
    expect(res.body.data.share.view_count).toBe(1);
  });

  it('GET /api/share/:token increments view count', async () => {
    const res = await request(app).get(`/api/share/${shareToken}`);
    expect(res.body.data.share.view_count).toBe(2);
  });

  it('POST /api/share with max_views enforces limit', async () => {
    const createRes = await request(app)
      .post('/api/share')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ snippet_id: snippetId, expires_in_hours: 1, max_views: 1 });

    const token = createRes.body.data.token;

    const firstView = await request(app).get(`/api/share/${token}`);
    expect(firstView.status).toBe(200);

    const secondView = await request(app).get(`/api/share/${token}`);
    expect(secondView.status).toBe(410);
  });

  it('GET /api/share lists user share links', async () => {
    const res = await request(app)
      .get('/api/share')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('DELETE /api/share/:id removes a share link', async () => {
    const res = await request(app)
      .delete(`/api/share/${shareLinkId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
  });

  it('GET /api/share/:token returns 404 for invalid token', async () => {
    const res = await request(app).get('/api/share/nonexistent-token');
    expect(res.status).toBe(404);
  });

  it('handles expired links', async () => {
    const createRes = await request(app)
      .post('/api/share')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ snippet_id: snippetId, expires_in_hours: 1 });

    const token = createRes.body.data.token;
    const db = getDb();
    db.prepare("UPDATE share_links SET expires_at = datetime('now', '-1 hour') WHERE token = ?").run(token);

    const res = await request(app).get(`/api/share/${token}`);
    expect(res.status).toBe(410);
    expect(res.body.error).toContain('expired');
  });
});
