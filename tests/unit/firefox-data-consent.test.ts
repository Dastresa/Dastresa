import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  changeFirefoxDataGrant,
  maySendFirefoxData,
  type FirefoxDataKind,
} from '@/core/api/firefox-data-consent';

function mockFirefox(granted?: FirefoxDataKind[]) {
  vi.stubGlobal('chrome', {
    runtime: {
      getManifest: () => ({ browser_specific_settings: { gecko: { id: 'test@example.test' } } }),
    },
  });
  const request = vi.fn().mockResolvedValue(true);
  const remove = vi.fn().mockResolvedValue(true);
  vi.stubGlobal(
    'browser',
    granted === undefined
      ? undefined
      : {
          permissions: {
            getAll: vi.fn().mockResolvedValue({ data_collection: granted }),
            request,
            remove,
          },
        },
  );
  return { request, remove };
}
afterEach(() => vi.unstubAllGlobals());

describe('Firefox optional transmission permissions', () => {
  it('fails closed if the permission API is unavailable', async () => {
    mockFirefox();
    await expect(maySendFirefoxData(false)).resolves.toBe(false);
  });
  it('denies transmission without a grant', async () => {
    mockFirefox([]);
    await expect(maySendFirefoxData(false)).resolves.toBe(false);
  });
  it('requires website content for credential-free services', async () => {
    mockFirefox(['websiteContent']);
    await expect(maySendFirefoxData(false)).resolves.toBe(true);
    await expect(maySendFirefoxData(true)).resolves.toBe(false);
  });
  it('does not allow page transmission with only the authentication grant', async () => {
    mockFirefox(['authenticationInfo']);
    await expect(maySendFirefoxData(true)).resolves.toBe(false);
  });
  it('allows authenticated services with both grants', async () => {
    mockFirefox(['websiteContent', 'authenticationInfo']);
    await expect(maySendFirefoxData(true)).resolves.toBe(true);
  });
  it('requests and removes one declared category at a time', async () => {
    const { request, remove } = mockFirefox([]);
    await changeFirefoxDataGrant('websiteContent', true);
    await changeFirefoxDataGrant('websiteContent', false);
    expect(request).toHaveBeenCalledWith({ data_collection: ['websiteContent'] });
    expect(remove).toHaveBeenCalledWith({ data_collection: ['websiteContent'] });
  });
  it('leaves Chrome behavior unchanged', async () => {
    vi.stubGlobal('chrome', { runtime: { getManifest: () => ({}) } });
    await expect(maySendFirefoxData(true)).resolves.toBe(true);
  });
});
