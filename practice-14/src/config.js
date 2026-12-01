function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${name} должен быть true или false.`);
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }
  const host = env.API_HOST ?? '127.0.0.1';
  const environment = env.NODE_ENV ?? 'development';
  const logLevel = env.LOG_LEVEL ?? 'info';
  const releaseVersion = env.RELEASE_VERSION ?? '0.0.0-local';
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');
  const bodyLimitBytes = Number(env.JSON_BODY_LIMIT_BYTES ?? '16384');
  if (!host || host.length > 255 || /\s/.test(host)) {
    throw new Error('API_HOST must contain 1–255 characters without whitespace');
  }
  if (!['development', 'production', 'test'].includes(environment)) {
    throw new Error('Invalid NODE_ENV');
  }
  if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error('Invalid LOG_LEVEL');
  }
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(releaseVersion)) {
    throw new Error('Invalid RELEASE_VERSION');
  }
  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET forbidden in production');
  }
  if (!Number.isSafeInteger(bodyLimitBytes) || bodyLimitBytes < 1 || bodyLimitBytes > 1048576) {
    throw new Error('Invalid JSON_BODY_LIMIT_BYTES');
  }
  return {
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
    enableDebugReset,
    host,
    environment,
    logLevel,
    releaseVersion,
    bodyLimitBytes,
  };
}
