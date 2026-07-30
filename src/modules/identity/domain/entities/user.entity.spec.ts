import { User } from './user.entity';

describe('User', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('creates a user and records login / deactivation', () => {
    const user = User.create({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme.test',
      passwordHash: 'hash',
      fullName: 'Ops User',
      now,
    });
    expect(user.isActive).toBe(true);
    expect(user.email.value).toBe('ops@acme.test');

    const later = new Date('2026-01-02T00:00:00.000Z');
    user.recordLogin(later);
    expect(user.lastLoginAt).toEqual(later);
    user.deactivate(later);
    expect(user.isActive).toBe(false);
    expect(user.passwordHash).toBe('hash');
  });

  it('rejects empty name or password hash', () => {
    expect(() =>
      User.create({
        id: '1',
        email: 'a@b.co',
        passwordHash: 'hash',
        fullName: ' ',
        now,
      }),
    ).toThrow(/name/);
    expect(() =>
      User.create({
        id: '1',
        email: 'a@b.co',
        passwordHash: '',
        fullName: 'Ada',
        now,
      }),
    ).toThrow(/hash/);
  });

  it('reconstitutes', () => {
    const user = User.reconstitute({
      id: '01900000-0000-7000-8000-0000000000b1',
      email: 'ops@acme.test',
      passwordHash: 'hash',
      fullName: 'Ops',
      isActive: false,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    });
    expect(user.fullName).toBe('Ops');
    expect(user.updatedAt).toEqual(now);
  });
});
