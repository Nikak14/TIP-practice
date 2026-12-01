import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
const levels = { debug: 0, info: 1, warn: 2, error: 3 };
const secrets = new Set(['password', 'authorization', 'cookie', 'connectionstring']);
function redact(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return '[CIRCULAR]';
  }
  seen.add(value);
  const result = Array.isArray(value) ? [] : {};
  for (const [key, child] of Object.entries(value)) {
    result[key] = secrets.has(key.toLowerCase()) ? '[REDACTED]' : redact(child, seen);
  }
  seen.delete(value);
  return result;
}
export function createLogger({
  level = 'info',
  output = (line) => process.stdout.write(line),
  clock = () => new Date().toISOString(),
} = {}) {
  if (!(level in levels)) {
    throw new TypeError('Unknown log level');
  }
  return Object.fromEntries(
    Object.keys(levels).map((name) => [
      name,
      (event, fields = {}) => {
        if (levels[name] < levels[level]) {
          return;
        }
        output(
          JSON.stringify({ ...redact(fields), timestamp: clock(), level: name, event }) + '\n',
        );
      },
    ]),
  );
}
export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
} = {}) {
  return (req, res, next) => {
    const started = clock();
    const requestId = createRequestId();
    const path = req.path;
    res.set('X-Request-Id', requestId);
    res.once('finish', () =>
      logger.info('http_request', {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Math.max(0, clock() - started),
      }),
    );
    next();
  };
}
