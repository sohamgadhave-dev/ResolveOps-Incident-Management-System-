import { describe, expect, it } from 'vitest';
import { openApi } from '../src/openapi.js';

describe('OpenAPI contract', () => {
  it('documents core workflows and CSRF authentication', () => {
    expect(openApi.openapi).toBe('3.1.0');
    expect(openApi.paths['/incidents']?.post).toBeDefined();
    expect(openApi.paths['/incidents/{id}/resolve']?.post).toBeDefined();
    expect(openApi.components.securitySchemes.csrfToken).toBeDefined();
  });
});
