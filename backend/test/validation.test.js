const { check, PAGINATION, RANGE } = require('../src/middleware/validate');

describe('input validation', () => {
  const schema = { ...RANGE, ...PAGINATION, status: { type: 'enum', values: ['PENDING', 'COMPLETED'] } };

  it('applies defaults and converts numbers', () => {
    expect(check(schema, { page: '2' })).toEqual({ page: 2, limit: 10 });
  });

  it.each([
    [{ page: '0' }, /page must be >= 1/],
    [{ page: 'abc' }, /page must be an integer/],
    [{ page: '1.5' }, /page must be an integer/],
    [{ limit: '500' }, /limit must be <= 100/],
    [{ from: '29-11-2026' }, /from must be a date/],
    [{ status: 'FOO' }, /status must be one of/],
    [{ page: ['1', '2'] }, /page must be a single value/],
  ])('rejects %j', (input, message) => {
    expect(() => check(schema, input)).toThrow(message);
  });

  it('rejects unknown params', () => {
    expect(() => check(schema, { hospitalId: '2' })).toThrow(/property hospitalId should not exist/);
  });

  it('validates and normalises login emails', () => {
    const login = { email: { type: 'email', required: true }, password: { type: 'string', required: true, min: 6 } };
    expect(check(login, { email: ' Admin@CityCare.com ', password: 'Admin@123' }).email).toBe('admin@citycare.com');
    expect(() => check(login, { email: 'nope', password: 'x' })).toThrow(/valid email.*at least 6/);
  });
});
