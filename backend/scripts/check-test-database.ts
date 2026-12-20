const uri = process.env.TEST_MONGODB_URI;
if (!uri)
  throw new Error(
    'Set TEST_MONGODB_URI to an isolated local replica-set database before integration testing.',
  );
let target: URL;
try {
  target = new URL(uri);
} catch {
  throw new Error('TEST_MONGODB_URI must be a valid MongoDB URL.');
}
if (!['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname))
  throw new Error(
    'Integration tests accept loopback MongoDB connections only.',
  );
console.log(
  'Loopback integration database guard passed. The test suite creates and drops a uniquely named resolveops_test database.',
);
