import { useEffect, useState } from 'react';
import {
  changeFirefoxDataGrant,
  firefoxDataGrants,
  isFirefoxPrivacyBuild,
  type FirefoxDataKind,
} from '@/core/api/firefox-data-consent';

const sections = [
  {
    kind: 'websiteContent',
    fa: 'متن صفحه برای خلاصه‌سازی یا صدای آنلاین',
    en: 'Page text for summaries or online speech',
  },
  {
    kind: 'authenticationInfo',
    fa: 'کلید API یا اطلاعات ورود سرویس انتخابی',
    en: 'API key or sign-in details for the selected service',
  },
] as const;

export function FirefoxDataConsent({ locale }: { locale: 'fa' | 'en' }) {
  const [granted, setGranted] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const firefox = isFirefoxPrivacyBuild();
  const fa = locale === 'fa';
  useEffect(() => {
    if (!firefox) return;
    const refresh = () => {
      void firefoxDataGrants().then(setGranted);
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [firefox]);

  if (!firefox) return null;

  const toggle = async (kind: FirefoxDataKind, allow: boolean) => {
    setBusy(true);
    try {
      const changed = await changeFirefoxDataGrant(kind, allow);
      setGranted(await firefoxDataGrants());
      setFeedback(
        changed
          ? fa
            ? 'مجوز به‌روز شد.'
            : 'Permission updated.'
          : fa
            ? 'مجوز تغییر نکرد.'
            : 'Permission unchanged.',
      );
    } catch {
      setFeedback(fa ? 'تغییر مجوز انجام نشد.' : 'Permission could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="firefox-data-title" style={{ marginBlock: '1rem' }}>
      <h2 id="firefox-data-title">
        {fa ? 'حریم خصوصی سرویس‌های آنلاین' : 'Online services privacy'}
      </h2>
      <p>
        {fa
          ? 'این مجوزها اختیاری‌اند. برای خلاصه‌سازی یا صدای آنلاین، دادهٔ لازم به سرویس انتخابی فرستاده می‌شود. ابزارهای آفلاین بدون این مجوزها کار می‌کنند.'
          : 'These permissions are optional. Online summaries or speech send the necessary data to the selected service. Offline tools work without them.'}
      </p>
      <ul>
        {sections.map(({ kind, fa: faLabel, en }) => {
          const enabled = granted.includes(kind);
          return (
            <li key={kind}>
              <span>{fa ? faLabel : en} </span>
              <button
                className="opt-secondary"
                type="button"
                disabled={busy}
                onClick={() => void toggle(kind, !enabled)}
              >
                {enabled
                  ? fa
                    ? 'لغو مجوز'
                    : 'Revoke permission'
                  : fa
                    ? 'دادن مجوز'
                    : 'Grant permission'}
                <span className="sr-only"> {fa ? faLabel : en}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status">{feedback}</p>
    </section>
  );
}
