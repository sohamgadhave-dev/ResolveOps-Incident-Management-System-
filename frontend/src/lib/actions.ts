import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from './api';

export function useAction() {
  const client = useQueryClient();
  const [message, setMessage] = useState('');
  const mutation = useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: string;
      body?: unknown;
    }) => api<unknown>(path, method, body),
    onSuccess: async () => {
      setMessage('Changes saved successfully.');
      await client.invalidateQueries();
    },
    onMutate: () => setMessage(''),
  });
  return {
    ...mutation,
    message,
    run: (path: string, method: string, body: unknown = {}) =>
      mutation.mutate({ path, method, body }),
  };
}
