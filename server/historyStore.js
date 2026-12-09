import fs from 'node:fs';
import path from 'node:path';

export function createHistoryStore(filePath) {
  function readAll() {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return Array.isArray(parsed.reports) ? parsed.reports : [];
    } catch {
      return [];
    }
  }

  function writeAll(reports) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify({ reports }, null, 2), 'utf8');
  }

  return {
    list(ownerId = null) {
      const all = readAll();
      if (!ownerId) {
        return all.filter((r) => !r.ownerId || r.ownerId === 'public');
      }
      return all.filter((r) => !r.ownerId || r.ownerId === 'public' || r.ownerId === ownerId);
    },

    save(entry, ownerId = 'public') {
      const reports = readAll();
      const rows = Array.isArray(entry.rows) ? entry.rows : [];
      const verifiedCount = rows.filter((r) => r.verified !== false).length;
      const unverifiedCount = rows.filter((r) => r.verified === false).length;

      const record = {
        id: entry.id || `rep-${Date.now()}`,
        ownerId: ownerId || 'public',
        reportTitle: String(entry.reportTitle || 'Sample Lab Report').slice(0, 120),
        reportBadge: String(entry.reportBadge || 'Synthetic Sample • Research Only').slice(0, 80),
        sourceType: entry.sourceType || (entry.isUploaded ? 'Uploaded Sample' : 'Built-in Sample'),
        createdAt: entry.createdAt || new Date().toISOString(),
        language: String(entry.language || 'en'),
        verifiedCount,
        unverifiedCount,
        rows,
      };

      const filtered = reports.filter((r) => r.id !== record.id);
      const updated = [record, ...filtered].slice(0, 40);
      writeAll(updated);
      return record;
    },

    remove(id, ownerId = null) {
      const reports = readAll();
      const target = reports.find((r) => r.id === id);
      if (!target) return false;
      if (ownerId && target.ownerId && target.ownerId !== 'public' && target.ownerId !== ownerId) {
        return false;
      }
      const next = reports.filter((r) => r.id !== id);
      writeAll(next);
      return true;
    },
  };
}
