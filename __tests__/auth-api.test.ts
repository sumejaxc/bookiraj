import { signIn } from '../src/api/auth';

const mockSignIn = jest.fn();
const mockRpc = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: { signInWithPassword: (...a: unknown[]) => mockSignIn(...a) },
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));

beforeEach(() => jest.clearAllMocks());

test('signIn calls claim_staff_invites after a successful sign-in', async () => {
  mockSignIn.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: 1, error: null });
  await signIn('a@b.c', 'pw');
  expect(mockSignIn).toHaveBeenCalledWith({ email: 'a@b.c', password: 'pw' });
  expect(mockRpc).toHaveBeenCalledWith('claim_staff_invites');
  expect(mockSignIn.mock.invocationCallOrder[0]).toBeLessThan(mockRpc.mock.invocationCallOrder[0]);
});

test('signIn does not claim invites when sign-in fails', async () => {
  const err = { code: 'email_not_confirmed', message: 'x' };
  mockSignIn.mockResolvedValue({ error: err });
  await expect(signIn('a@b.c', 'pw')).rejects.toBe(err);
  expect(mockRpc).not.toHaveBeenCalled();
});
