const ok = { description: 'Successful response' };
const json = (schema: Record<string, unknown>) => ({
  required: true,
  content: { 'application/json': { schema } },
});
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const endpoint = (
  summary: string,
  protectedRoute = true,
  requestBody?: Record<string, unknown>,
  mutating = requestBody !== undefined,
) => ({
  summary,
  ...(protectedRoute || mutating
    ? {
        security: [
          protectedRoute
            ? { cookieAuth: [], ...(mutating ? { csrfToken: [] } : {}) }
            : { csrfToken: [] },
        ],
      }
    : {}),
  ...(requestBody ? { requestBody: json(requestBody) } : {}),
  responses: {
    '200': ok,
    '400': { description: 'Validation failed' },
    '401': { description: 'Authentication required' },
    '403': { description: 'Permission denied' },
    '409': { description: 'Conflicting operation' },
  },
});
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
const string = { type: 'string' };
export const openApi = {
  openapi: '3.1.0',
  info: {
    title: 'ResolveOps AI API',
    version: '1.0.0',
    description:
      'Incident management API. CSRF tokens are obtained from GET /api/v1/auth/csrf and sent as X-CSRF-Token with state-changing requests.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'resolveops_auth' },
      csrfToken: { type: 'apiKey', in: 'header', name: 'X-CSRF-Token' },
    },
    schemas: {
      Register: object({
        name: { type: 'string', minLength: 1, maxLength: 100 },
        email: { type: 'string', format: 'email' },
        password: { type: 'string', minLength: 12, maxLength: 72 },
      }),
      IncidentCreate: object({
        title: { type: 'string', minLength: 3, maxLength: 160 },
        description: { type: 'string', minLength: 10, maxLength: 10000 },
        affectedService: { type: 'string', minLength: 1, maxLength: 160 },
        category: { type: 'string' },
        priority: { enum: ['P1', 'P2', 'P3', 'P4'] },
      }),
      Comment: object({
        content: { type: 'string', minLength: 1, maxLength: 4000 },
      }),
      Resolution: object({
        rootCause: string,
        resolutionSummary: { type: 'string', minLength: 5, maxLength: 8000 },
      }),
    },
  },
  paths: {
    '/health': { get: endpoint('Read API readiness', false) },
    '/auth/csrf': { get: endpoint('Obtain a CSRF token', false) },
    '/auth/register': {
      post: endpoint('Register a reporter', false, ref('Register')),
    },
    '/auth/login': {
      post: endpoint(
        'Log in',
        false,
        object({
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 12, maxLength: 72 },
        }),
      ),
    },
    '/auth/logout': { post: endpoint('Log out', true, undefined, true) },
    '/auth/me': { get: endpoint('Read current user') },
    '/users': {
      get: endpoint('List users'),
      post: endpoint('Create engineer account', true, ref('Register')),
    },
    '/users/engineers': { get: endpoint('List active engineers') },
    '/users/{id}': {
      patch: endpoint('Update user name', true, object({ name: string })),
    },
    '/users/{id}/status': {
      patch: endpoint(
        'Enable or disable user',
        true,
        object({ isActive: { type: 'boolean' } }),
      ),
    },
    '/incidents': {
      get: endpoint('List incidents with filters and pagination'),
      post: endpoint('Create an incident', true, ref('IncidentCreate')),
    },
    '/incidents/{id}': {
      get: endpoint('Read incident'),
      patch: endpoint('Edit incident as administrator'),
    },
    '/incidents/{id}/assign': {
      patch: endpoint('Assign engineer', true, object({ engineerId: string })),
    },
    '/incidents/{id}/priority': {
      patch: endpoint(
        'Change priority',
        true,
        object({ priority: { enum: ['P1', 'P2', 'P3', 'P4'] } }),
      ),
    },
    '/incidents/{id}/status': {
      patch: endpoint(
        'Start investigation',
        true,
        object({ status: { const: 'IN_PROGRESS' } }),
      ),
    },
    '/incidents/{id}/resolve': {
      post: endpoint('Resolve incident', true, ref('Resolution'), true),
    },
    '/incidents/{id}/reopen': {
      post: endpoint('Reopen incident', true, undefined, true),
    },
    '/incidents/{id}/close': {
      post: endpoint('Confirm closure', true, undefined, true),
    },
    '/incidents/{id}/comments': {
      get: endpoint('List comments'),
      post: endpoint('Add comment', true, ref('Comment')),
    },
    '/incidents/{id}/activity': { get: endpoint('Read incident activity') },
    '/incidents/duplicates/check': {
      post: endpoint(
        'Check for similar incidents',
        true,
        object({ title: string, description: string, affectedService: string }),
      ),
    },
    '/incidents/{id}/ai/analyze': {
      post: endpoint('Run AI analysis', true, undefined, true),
    },
    '/incidents/{id}/ai/analysis': { get: endpoint('Read AI analysis') },
    '/incidents/{id}/ai/recommendations': {
      post: endpoint('Retrieve historical guidance', true, undefined, true),
    },
    '/knowledge-base': {
      get: endpoint('List accessible knowledge entries'),
      post: endpoint(
        'Create from resolved incident',
        true,
        object({ sourceIncidentId: string }),
      ),
    },
    '/knowledge-base/{id}': {
      get: endpoint('Read knowledge entry'),
      patch: endpoint('Review knowledge entry'),
    },
    '/knowledge-base/{id}/reindex': {
      post: endpoint('Reindex knowledge entry', true, undefined, true),
    },
    '/audit-logs': { get: endpoint('Filter audit log as administrator') },
    '/analytics/{metric}': { get: endpoint('Read scoped analytics metric') },
  },
};
