import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { Layout } from '../src/components/layout';
import { IncidentsPage, IncidentDetailsPage } from '../src/pages/incidents';
import type { User } from '../src/types';

const state = vi.hoisted(() => ({
  user: null as User | null,
  api: vi.fn(),
  logout: vi.fn(),
  login: vi.fn(),
}));
vi.mock('../src/lib/auth', () => ({
  useAuth: () => ({
    user: state.user,
    loading: false,
    logout: state.logout,
    login: state.login,
  }),
}));
vi.mock('../src/lib/api', async (original) => ({
  ...(await original<typeof import('../src/lib/api')>()),
  api: state.api,
}));
function renderRoute(element: React.ReactNode, path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const reporter: User = {
  id: 'a'.repeat(24),
  name: 'Reporter',
  email: 'reporter@example.test',
  role: 'REPORTER',
  isActive: true,
};
beforeEach(() => {
  state.user = null;
  state.api.mockReset();
});
describe('workspace workflows', () => {
  it('redirects unauthenticated visitors to sign in', async () => {
    renderRoute(<App />, '/incidents');
    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeInTheDocument();
  });
  it('shows reporter navigation without administrative controls', () => {
    state.user = reporter;
    renderRoute(
      <Routes>
        <Route element={<Layout />}>
          <Route path="/incidents" element={<div>Incident content</div>} />
        </Route>
      </Routes>,
      '/incidents',
    );
    expect(screen.getByRole('link', { name: 'Incidents' })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'User management' }),
    ).not.toBeInTheDocument();
  });
  it('shows a useful incident listing error', async () => {
    state.user = reporter;
    state.api.mockRejectedValue(new Error('Service unavailable'));
    renderRoute(<IncidentsPage />, '/incidents');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Service unavailable',
    );
  });
  it('hides assignment actions from reporters on incident details', async () => {
    state.user = reporter;
    const incident = {
      incidentId: 'INC-2026-0001',
      title: 'Payment outage',
      description: 'Payment requests are failing.',
      affectedService: 'Payments',
      category: 'API_FAILURE',
      priority: 'P1',
      status: 'OPEN',
      reporterId: reporter.id,
      assignedEngineerId: null,
      slaDeadline: '2026-12-20T00:00:00Z',
      slaState: 'ON_TRACK',
      createdAt: '2026-12-19T22:00:00Z',
      resolutionHistory: [],
    };
    state.api.mockImplementation(async (path: string) =>
      path.endsWith('/comments') || path.endsWith('/activity')
        ? { items: [], total: 0 }
        : path.endsWith('/ai/analysis')
          ? { analysis: null, recommendation: null }
          : incident,
    );
    renderRoute(
      <Routes>
        <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
      </Routes>,
      '/incidents/INC-2026-0001',
    );
    expect(
      await screen.findByRole('heading', { name: 'Payment outage' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Assign engineer')).not.toBeInTheDocument();
  });
});
