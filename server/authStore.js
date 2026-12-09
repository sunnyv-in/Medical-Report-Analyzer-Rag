import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function createAuthStore(filePath, secretKey = 'medexplain-local-session-secret') {
  function readAll() {
    if (!fs.existsSync(filePath)) return [];
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return Array.isArray(data.users) ? data.users : [];
    } catch {
      return [];
    }
  }

  function writeAll(users) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify({ users }, null, 2), 'utf8');
  }

  function ensureDemoUser() {
    const users = readAll();
    const existing = users.find((u) => u.email === 'demo@medexplain.local');
    if (existing) return existing;
    const demoUser = {
      id: 'user-demo',
      name: 'Demo Researcher',
      email: 'demo@medexplain.local',
      role: 'researcher',
      passwordHash: hashPassword('demo1234'),
      createdAt: new Date().toISOString(),
    };
    writeAll([demoUser, ...users]);
    return demoUser;
  }

  function signToken(user) {
    const payload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role || 'member',
        iat: Date.now(),
      })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', secretKey)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const expectedSig = crypto
      .createHmac('sha256', secretKey)
      .update(payload)
      .digest('base64url');
    if (sig.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    try {
      return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  function publicUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role || 'member',
      createdAt: user.createdAt,
    };
  }

  return {
    register({ name, email, password }) {
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '');

      if (!cleanName || cleanName.length < 2) {
        throw new Error('Please enter your name (at least 2 characters).');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Please enter a valid email address.');
      }
      if (cleanPassword.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      const users = readAll();
      if (users.some((u) => u.email === cleanEmail)) {
        throw new Error('An account with this email already exists.');
      }

      const user = {
        id: `user-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name: cleanName,
        email: cleanEmail,
        role: 'member',
        passwordHash: hashPassword(cleanPassword),
        createdAt: new Date().toISOString(),
      };
      writeAll([...users, user]);
      return { user: publicUser(user), token: signToken(user) };
    },

    login({ email, password }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '');
      const users = readAll();
      const user = users.find((u) => u.email === cleanEmail);
      if (!user || !verifyPassword(cleanPassword, user.passwordHash)) {
        throw new Error('Invalid email or password.');
      }
      return { user: publicUser(user), token: signToken(user) };
    },

    loginDemo() {
      const demo = ensureDemoUser();
      return { user: publicUser(demo), token: signToken(demo) };
    },

    authenticate(token) {
      const decoded = verifyToken(token);
      if (!decoded?.sub) return null;
      const users = readAll();
      const user = users.find((u) => u.id === decoded.sub);
      return user ? publicUser(user) : null;
    },
  };
}
