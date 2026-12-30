import assert from 'node:assert/strict';
import test from 'node:test';
import {
  executeCompleteFocusSession,
  executeStartFocusSession,
  parseFocusStartInput,
} from '../src/services/focusCore.js';

function createFocusHarness() {
  const sessions = [];
  const users = [
    {
      _id: 'u1',
      level: 1,
      xp: 0,
      coins: 0,
      rank: 'E',
      timezone: 'UTC',
    },
  ];
  const xpLogs = [];

  const startSession = () => ({
    async withTransaction(fn) {
      await fn();
    },
    async endSession() {},
  });

  const FocusSessionModel = {
    async findOne(filter) {
      const target = sessions.find(
        (s) => s.userId === filter.userId && s.status === filter.status
      );
      return target || null;
    },
    find(filter) {
      const list = sessions.filter(
        (s) =>
          s.userId === filter.userId &&
          s.dayKey === filter.dayKey &&
          s.status === filter.status
      );
      return {
        session: async () => list,
        then(resolve, reject) {
          return Promise.resolve(list).then(resolve, reject);
        },
      };
    },
    async create(doc) {
      const created = { _id: `fs-${sessions.length + 1}`, ...doc };
      sessions.push(created);
      return created;
    },
    async findOneAndUpdate(filter, update) {
      const target = sessions.find(
        (s) =>
          s._id === filter._id &&
          s.userId === filter.userId &&
          s.status === filter.status
      );
      if (!target) return null;
      Object.assign(target, update.$set);
      return target;
    },
  };

  // Add .session() support to FocusSessionModel.findOne
  const origFindOne = FocusSessionModel.findOne;
  FocusSessionModel.findOne = (filter) => {
    const p = origFindOne(filter);
    p.session = async () => p;
    return p;
  };

  const UserModel = {
    findById(id) {
      const found = users.find((u) => u._id === id) || null;
      return {
        select() {
          return Promise.resolve(found);
        },
        async session() {
          if (!found) return null;
          return {
            ...found,
            async save() {
              Object.assign(found, {
                level: this.level,
                xp: this.xp,
                rank: this.rank,
              });
              return found;
            },
          };
        },
      };
    },
  };

  const XpLogModel = {
    async create(docs) {
      xpLogs.push(...docs);
      return docs;
    },
  };

  return {
    deps: { startSession, FocusSessionModel, XpLogModel, UserModel },
    sessions,
    users,
    xpLogs,
  };
}

test('validates focus durations (25 or 50 only)', () => {
  assert.deepEqual(parseFocusStartInput({ durationMinutes: 25 }), {
    durationMinutes: 25,
  });
  assert.deepEqual(parseFocusStartInput({ durationMinutes: 50 }), {
    durationMinutes: 50,
  });
  assert.throws(() => parseFocusStartInput({ durationMinutes: 15 }), {
    statusCode: 400,
  });
});

test('enforces single active session, verifies elapsed time, and caps Focus XP at 100 XP/day', async () => {
  const harness = createFocusHarness();
  const t0 = new Date('2026-12-29T10:00:00.000Z');

  // Start 50m session
  const started = await executeStartFocusSession(harness.deps, {
    userId: 'u1',
    durationMinutes: 50,
    now: t0,
  });
  assert.equal(started.session.status, 'active');

  // Second concurrent active session rejected
  await assert.rejects(
    () =>
      executeStartFocusSession(harness.deps, {
        userId: 'u1',
        durationMinutes: 25,
        now: new Date(t0.getTime() + 60_000),
      }),
    { statusCode: 409 }
  );

  // Early completion before 50m rejected
  await assert.rejects(
    () =>
      executeCompleteFocusSession(harness.deps, {
        userId: 'u1',
        now: new Date(t0.getTime() + 49 * 60_000),
      }),
    { statusCode: 400 }
  );

  // Complete after 50m -> +50 XP (no coins awarded from Focus Dungeon)
  const done1 = await executeCompleteFocusSession(harness.deps, {
    userId: 'u1',
    now: new Date(t0.getTime() + 50 * 60_000),
  });
  assert.equal(done1.xpAwarded, 50);
  assert.equal(harness.users[0].xp, 50);
  assert.equal(harness.users[0].coins, 0);

  // Complete a second 50m session -> 100 XP total for the day
  const t1 = new Date('2026-12-29T12:00:00.000Z');
  await executeStartFocusSession(harness.deps, {
    userId: 'u1',
    durationMinutes: 50,
    now: t1,
  });
  const done2 = await executeCompleteFocusSession(harness.deps, {
    userId: 'u1',
    now: new Date(t1.getTime() + 50 * 60_000),
  });
  assert.equal(done2.xpAwarded, 50);
  assert.equal(done2.dailyFocusXpEarned, 100);
  assert.equal(harness.users[0].level, 2);
  assert.equal(harness.users[0].xp, 0);

  // Starting a third session same day rejected at 100 XP/day cap
  await assert.rejects(
    () =>
      executeStartFocusSession(harness.deps, {
        userId: 'u1',
        durationMinutes: 25,
        now: new Date('2026-12-29T14:00:00.000Z'),
      }),
    { statusCode: 409 }
  );
});
