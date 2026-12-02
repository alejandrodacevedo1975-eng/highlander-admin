import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { apiFetch } from './utils/api';

const userPage = z.object({
  users: z.array(z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.string(),
  })),
  total: z.number().int().nonnegative(),
  offset: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
});

export const highlanderUsersFn = createServerFn({ method: 'GET' })
  .validator(z.object({ offset: z.number().int().min(0).max(10000000) }))
  .handler(async ({ data }) => {
    const result = await apiFetch('/api/admin/users?limit=25&offset=' + data.offset);
    if (!result.ok) throw new Error('User directory unavailable (' + result.status + ')');
    return userPage.parse(await result.json());
  });
