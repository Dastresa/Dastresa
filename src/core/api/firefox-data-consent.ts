export type FirefoxDataKind = 'websiteContent' | 'authenticationInfo';

type PrivacyPermissions = {
  getAll(): Promise<{ data_collection?: string[] }>;
  request(input: { data_collection: FirefoxDataKind[] }): Promise<boolean>;
  remove(input: { data_collection: FirefoxDataKind[] }): Promise<boolean>;
};

type FirefoxManifest = { browser_specific_settings?: { gecko?: { id?: string } } };

export function isFirefoxPrivacyBuild(): boolean {
  const manifest = chrome.runtime?.getManifest?.() as FirefoxManifest | undefined;
  return Boolean(manifest?.browser_specific_settings?.gecko?.id);
}

function firefoxPermissions(): PrivacyPermissions | undefined {
  return (globalThis as typeof globalThis & { browser?: { permissions?: PrivacyPermissions } })
    .browser?.permissions;
}

export async function firefoxDataGrants(): Promise<string[]> {
  try {
    return (await firefoxPermissions()?.getAll())?.data_collection ?? [];
  } catch {
    return [];
  }
}

export async function maySendFirefoxData(needsAuthentication: boolean): Promise<boolean> {
  if (!isFirefoxPrivacyBuild()) return true;
  const granted = await firefoxDataGrants();
  return (
    granted.includes('websiteContent') &&
    (!needsAuthentication || granted.includes('authenticationInfo'))
  );
}

// Call directly from the options page button's user gesture, before any async work.
export function changeFirefoxDataGrant(kind: FirefoxDataKind, allow: boolean): Promise<boolean> {
  const perms = isFirefoxPrivacyBuild() ? firefoxPermissions() : undefined;
  if (!perms) return Promise.resolve(false);
  return allow
    ? perms.request({ data_collection: [kind] })
    : perms.remove({ data_collection: [kind] });
}
