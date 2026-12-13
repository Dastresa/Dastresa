import { useEffect, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { ELEVENLABS_API, GEMINI_API, LUMA_API } from '@/core/constants';
import {
  createPageResetSettings,
  applyProfileSettings,
  type DastresaSettings,
  type ProfileId,
} from '@/core/settings';
import { readSecrets, writeSecrets } from '@/features/storage/secrets';
import { useInstantSettings } from '@/shared/hooks/useInstantSettings';
import { notifyActiveTab } from '@/shared/messaging/tab';
import { t } from '@/shared/i18n/messages';
import { Button, Section, SelectField, SwitchRow } from '@/shared/ui';

function PersonIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19c1.5-3.5 4-5 7-5s5.5 1.5 7 5" strokeLinecap="round" />
    </svg>
  );
}

function TextIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="M4 7h16M4 12h12M4 17h14" strokeLinecap="round" />
    </svg>
  );
}

const CURSOR_KEYS = {
  sky: 'cursorSky',
  yellow: 'cursorYellow',
  lime: 'cursorLime',
  magenta: 'cursorMagenta',
  white: 'cursorWhite',
} as const;

const LUMA_MODELS = [
  'openai/gpt-4o-mini',
  'openai/gpt-4.1-mini',
  'google/gemini-2.5-flash',
  'google/gemini-2.5-flash-lite',
  'anthropic/claude-haiku-4.5',
] as const;

const GEMINI_MODELS = [
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-1.5-flash',
] as const;

export function SettingsForm({ compact = false }: { compact?: boolean }) {
  const { form, settings, hydrated, replaceAndApply, applyNow, applyDebounced, persist } =
    useInstantSettings();
  const textScale = useWatch({ control: form.control, name: 'zoom.textScale' });
  const speechRate = useWatch({ control: form.control, name: 'speech.rate' });
  const theme = useWatch({ control: form.control, name: 'theme' });
  const activeProfile = useWatch({ control: form.control, name: 'activeProfile' });
  const localeWatch = useWatch({ control: form.control, name: 'locale' });
  const focusCursorColor = useWatch({ control: form.control, name: 'focusCursorColor' });
  const summaryProvider = useWatch({ control: form.control, name: 'summaryProvider' });
  const summaryModel = useWatch({ control: form.control, name: 'summaryModel' });
  const speechProviderWatch = useWatch({ control: form.control, name: 'speech.provider' });
  const speechProvider = speechProviderWatch ?? settings.speech.provider ?? 'persian-server';
  const locale = (localeWatch ?? settings.locale) === 'en' ? 'en' : 'fa';
  const provider = summaryProvider ?? settings.summaryProvider ?? 'free';
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [hasLumaKey, setHasLumaKey] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState('');
  const [elevenLabsKeyDraft, setElevenLabsKeyDraft] = useState('');
  const [hasElevenLabsKey, setHasElevenLabsKey] = useState(false);
  const [elevenLabsKeyStatus, setElevenLabsKeyStatus] = useState('');

  const themeOptions: Array<{ value: DastresaSettings['theme']; label: string }> = [
    { value: 'normal', label: t(locale, 'themeNormal') },
    { value: 'dark', label: t(locale, 'themeDark') },
    { value: 'light', label: t(locale, 'themeLight') },
    { value: 'high-contrast', label: t(locale, 'themeHighContrast') },
    { value: 'black-white', label: t(locale, 'themeBlackWhite') },
    { value: 'yellow-black', label: t(locale, 'themeYellowBlack') },
  ];

  const profileOptions: Array<{ value: ProfileId; label: string }> = [
    { value: 'normal', label: t(locale, 'profileNormal') },
    { value: 'low-vision', label: t(locale, 'profileLowVision') },
    { value: 'elderly', label: t(locale, 'profileElderly') },
    { value: 'reading', label: t(locale, 'profileReading') },
    { value: 'high-contrast', label: t(locale, 'profileHighContrast') },
    { value: 'custom', label: t(locale, 'profileCustom') },
  ];

  useEffect(() => {
    void readSecrets().then((secrets) => {
      setHasElevenLabsKey(Boolean(secrets.elevenLabsApiKey));
      if (compact) return;
      setHasLumaKey(Boolean(secrets.lumaApiKey));
      setHasGeminiKey(Boolean(secrets.geminiApiKey));
      setApiKeyDraft('');
    });
  }, [compact, provider, speechProvider]);

  if (!hydrated) {
    return (
      <p
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-base text-slate-200"
      >
        {t(locale, 'loadingSettings')}
      </p>
    );
  }

  const textSizePercent = Math.round((textScale ?? 1) * 100);

  return (
    <form
      className="flex flex-col gap-4"
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
      lang={locale}
      onSubmit={(e) => e.preventDefault()}
    >
      {!compact && (
        <Section title={t(locale, 'general')} description={t(locale, 'generalDesc')}>
          <Controller
            name="extensionActive"
            control={form.control}
            render={({ field }) => (
              <SwitchRow
                id="extensionActive"
                label={t(locale, 'enable')}
                description={t(locale, 'enableDesc')}
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  applyNow({ extensionActive: checked });
                }}
              />
            )}
          />
        </Section>
      )}

      <Section
        title={t(locale, 'look')}
        description={compact ? undefined : t(locale, 'lookDesc')}
        icon={compact ? <PersonIcon /> : undefined}
      >
        <SelectField
          label={t(locale, 'profile')}
          value={activeProfile ?? 'custom'}
          onChange={(e) => {
            const profileId = e.target.value as ProfileId;
            const next = applyProfileSettings(form.getValues(), profileId);
            void replaceAndApply(next);
          }}
        >
          {profileOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t(locale, 'theme')}
          value={theme}
          onChange={(e) => {
            applyNow({
              theme: e.target.value as DastresaSettings['theme'],
              activeProfile: 'custom',
            });
          }}
        >
          {themeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t(locale, 'languageDefault')}
          value={locale}
          onChange={(e) => {
            const nextLocale = e.target.value === 'en' ? 'en' : 'fa';
            form.setValue('locale', nextLocale, { shouldDirty: true });
            form.setValue('dir', nextLocale === 'fa' ? 'rtl' : 'ltr', { shouldDirty: true });
            form.setValue('localePinned', true, { shouldDirty: true });
            applyNow({
              locale: nextLocale,
              dir: nextLocale === 'fa' ? 'rtl' : 'ltr',
              localePinned: true,
            });
          }}
        >
          <option value="fa">فارسی</option>
          <option value="en">English</option>
        </SelectField>
      </Section>

      {/* Essential reading tools — always visible (elderly primary path) */}
      <Section
        title={t(locale, 'reading')}
        description={compact ? undefined : t(locale, 'readingDesc')}
        icon={compact ? <TextIcon /> : undefined}
      >
        <label className="block px-1 py-3">
          <span className="mb-3 flex items-center justify-between gap-3 text-base font-semibold text-slate-100">
            <span>{t(locale, 'textSize')}</span>
            <span className="pop-percent rounded-lg bg-sky-500/20 px-2.5 py-1 text-base font-bold text-sky-100">
              {textSizePercent}%
            </span>
          </span>
          <input
            type="range"
            min={0.8}
            max={2.5}
            step={0.05}
            className="w-full accent-dastresa-accent"
            value={textScale ?? 1}
            aria-valuemin={0.8}
            aria-valuemax={2.5}
            aria-valuenow={textScale ?? 1}
            aria-valuetext={`${textSizePercent}%`}
            aria-label={t(locale, 'textSize')}
            onChange={(e) => {
              form.setValue('zoom.textScale', Number(e.target.value), { shouldDirty: true });
              applyDebounced();
            }}
          />
        </label>

        <Controller
          name="readerMode"
          control={form.control}
          render={({ field }) => (
            <SwitchRow
              id="readerMode"
              label={t(locale, 'readerMode')}
              description={t(locale, 'readerModeDesc')}
              checked={field.value}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                applyNow({ readerMode: checked });
              }}
            />
          )}
        />
        <Controller
          name="readingFocus"
          control={form.control}
          render={({ field }) => (
            <SwitchRow
              id="readingFocus"
              label={t(locale, 'readingFocus')}
              description={t(locale, 'readingFocusDesc')}
              checked={field.value}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                applyNow({ readingFocus: checked });
              }}
            />
          )}
        />
        <SelectField
          label={t(locale, 'focusCursorColor')}
          value={focusCursorColor}
          onChange={(e) => {
            applyNow({
              focusCursorColor: e.target.value as DastresaSettings['focusCursorColor'],
              readingFocus: true,
            });
          }}
        >
          {(Object.keys(CURSOR_KEYS) as Array<keyof typeof CURSOR_KEYS>).map((value) => (
            <option key={value} value={value}>
              {t(locale, CURSOR_KEYS[value])}
            </option>
          ))}
        </SelectField>
        <Controller
          name="readingRuler"
          control={form.control}
          render={({ field }) => (
            <SwitchRow
              id="readingRuler"
              label={t(locale, 'readingRuler')}
              description={t(locale, 'readingRulerDesc')}
              checked={field.value}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                applyNow(
                  checked ? { readingRuler: true, readingFocus: true } : { readingRuler: false },
                );
              }}
            />
          )}
        />
        {!compact ? (
          <Controller
            name="largeButtons"
            control={form.control}
            render={({ field }) => (
              <SwitchRow
                id="largeButtons"
                label={t(locale, 'largeButtons')}
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  applyNow({ largeButtons: checked });
                }}
              />
            )}
          />
        ) : null}
        {!compact && (
          <Controller
            name="largeCursor"
            control={form.control}
            render={({ field }) => (
              <SwitchRow
                id="largeCursor"
                label={t(locale, 'largeCursor')}
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  applyNow({ largeCursor: checked });
                }}
              />
            )}
          />
        )}
      </Section>

      <Section
        title={t(locale, 'textSpeech')}
        description={compact ? undefined : t(locale, 'textSpeechDesc')}
        icon={compact ? <TextIcon /> : undefined}
      >
        <SelectField
          label={t(locale, 'speechProvider')}
          value={speechProvider}
          onChange={(e) => {
            const nextProvider = e.target.value as DastresaSettings['speech']['provider'];
            applyNow({
              speech: { ...form.getValues().speech, provider: nextProvider },
            });
            setElevenLabsKeyDraft('');
            setElevenLabsKeyStatus('');
          }}
        >
          <option value="persian-server">{t(locale, 'speechProviderServer')}</option>
          <option value="elevenlabs">{t(locale, 'speechProviderElevenLabs')}</option>
          <option value="browser">{t(locale, 'speechProviderBrowser')}</option>
        </SelectField>
        {compact && speechProvider === 'elevenlabs' && !hasElevenLabsKey ? (
          <p className="px-1 text-xs text-amber-300">{t(locale, 'speechElevenLabsCompactHint')}</p>
        ) : null}
        {!compact && speechProvider === 'elevenlabs' ? (
          <div className="mt-1 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="mb-2 text-sm text-slate-300">{t(locale, 'speechElevenLabsKeyDesc')}</p>
            <div className="mb-3 rounded-lg border border-white/10 bg-black/20 p-2.5 text-xs leading-6 text-slate-300">
              <p className="font-semibold text-slate-100">
                {t(locale, 'speechElevenLabsStepsTitle')}
              </p>
              <p>{t(locale, 'speechElevenLabsStep1')}</p>
              <p>{t(locale, 'speechElevenLabsStep2')}</p>
              <p>{t(locale, 'speechElevenLabsStep3')}</p>
            </div>
            <label className="block py-1">
              <span className="mb-2 block text-sm font-semibold text-slate-200">
                {t(locale, 'speechElevenLabsKey')}
              </span>
              <input
                type="password"
                autoComplete="off"
                className="wp-touch w-full rounded-xl border border-white/10 bg-dastresa-surface/90 px-3 text-base text-dastresa-text"
                placeholder={hasElevenLabsKey ? '••••••••••••' : 'sk_…'}
                value={elevenLabsKeyDraft}
                onChange={(e) => setElevenLabsKeyDraft(e.target.value)}
                aria-label={t(locale, 'speechElevenLabsKey')}
              />
            </label>
            <div className="flex flex-wrap gap-2 py-2">
              <Button
                variant="primary"
                onClick={() => {
                  void (async () => {
                    await writeSecrets({ elevenLabsApiKey: elevenLabsKeyDraft });
                    setHasElevenLabsKey(Boolean(elevenLabsKeyDraft.trim()));
                    setElevenLabsKeyDraft('');
                    setElevenLabsKeyStatus(t(locale, 'summaryKeySaved'));
                  })();
                }}
              >
                {t(locale, 'summarySaveKey')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  void (async () => {
                    await writeSecrets({ elevenLabsApiKey: '' });
                    setHasElevenLabsKey(false);
                    setElevenLabsKeyDraft('');
                    setElevenLabsKeyStatus(t(locale, 'summaryKeyCleared'));
                  })();
                }}
              >
                {t(locale, 'summaryClearKey')}
              </Button>
            </div>
            {elevenLabsKeyStatus ? (
              <p className="text-sm text-sky-200" role="status">
                {elevenLabsKeyStatus}
              </p>
            ) : null}
            <SelectField
              label={t(locale, 'speechElevenLabsModel')}
              value={form.watch('speech.elevenLabsModel') ?? ELEVENLABS_API.DEFAULT_MODEL}
              onChange={(e) => {
                applyNow({
                  speech: { ...form.getValues().speech, elevenLabsModel: e.target.value },
                });
              }}
            >
              {ELEVENLABS_API.MODELS.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </SelectField>
            <SelectField
              label={t(locale, 'speechElevenLabsVoice')}
              value={form.watch('speech.elevenLabsVoiceId') ?? ELEVENLABS_API.DEFAULT_VOICE_ID}
              onChange={(e) => {
                applyNow({
                  speech: { ...form.getValues().speech, elevenLabsVoiceId: e.target.value },
                });
              }}
            >
              {ELEVENLABS_API.VOICES.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.name}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}
        <Controller
          name="speech.autoReadOnEnable"
          control={form.control}
          render={({ field }) => (
            <SwitchRow
              id="autoReadOnEnable"
              label={t(locale, 'autoReadOnEnable')}
              checked={Boolean(field.value)}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                applyNow({
                  speech: { ...form.getValues().speech, autoReadOnEnable: checked },
                });
              }}
            />
          )}
        />
        {!compact ? (
          <>
            <label className="block px-1 py-2">
              <span className="mb-2 block text-sm font-semibold text-slate-200">
                {t(locale, 'speechRate')} ({speechRate})
              </span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                className="w-full accent-dastresa-accent"
                value={speechRate ?? 1}
                aria-label={t(locale, 'speechRate')}
                aria-valuetext={String(speechRate ?? 1)}
                onChange={(e) => {
                  form.setValue('speech.rate', Number(e.target.value), { shouldDirty: true });
                  applyDebounced();
                }}
              />
            </label>
            <Controller
              name="speech.preferPersian"
              control={form.control}
              render={({ field }) => (
                <SwitchRow
                  id="preferPersian"
                  label={t(locale, 'preferPersian')}
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    field.onChange(checked);
                    applyNow({ speech: { ...form.getValues().speech, preferPersian: checked } });
                  }}
                />
              )}
            />
          </>
        ) : null}
      </Section>

      {!compact && (
        <Section title={t(locale, 'summarySection')} description={t(locale, 'summarySectionDesc')}>
          <SelectField
            label={t(locale, 'summaryProvider')}
            value={provider}
            onChange={(e) => {
              const next = e.target.value as DastresaSettings['summaryProvider'];
              const nextModel =
                next === 'gemini'
                  ? GEMINI_API.DEFAULT_MODEL
                  : next === 'luma'
                    ? LUMA_API.DEFAULT_MODEL
                    : (summaryModel ?? LUMA_API.DEFAULT_MODEL);
              applyNow({
                summaryProvider: next,
                ...(next === 'free' ? {} : { summaryModel: nextModel }),
              });
              setApiKeyDraft('');
              setKeyStatus('');
            }}
          >
            <option value="free">{t(locale, 'summaryProviderFree')}</option>
            <option value="luma">{t(locale, 'summaryProviderLuma')}</option>
            <option value="gemini">{t(locale, 'summaryProviderGemini')}</option>
          </SelectField>

          {provider === 'luma' || provider === 'gemini' ? (
            <>
              <label className="block px-1 py-2">
                <span className="mb-2 block text-sm font-semibold text-slate-200">
                  {provider === 'gemini'
                    ? t(locale, 'summaryGeminiKey')
                    : t(locale, 'summaryLumaKey')}
                </span>
                <p className="mb-2 text-sm text-slate-400">
                  {provider === 'gemini'
                    ? t(locale, 'summaryGeminiKeyDesc')
                    : t(locale, 'summaryLumaKeyDesc')}
                </p>
                <input
                  type="password"
                  autoComplete="off"
                  className="wp-touch w-full rounded-xl border border-white/10 bg-dastresa-surface/90 px-3 text-base text-dastresa-text"
                  placeholder={
                    (provider === 'gemini' ? hasGeminiKey : hasLumaKey)
                      ? '••••••••••••'
                      : provider === 'gemini'
                        ? 'AIza…'
                        : 'LU_…'
                  }
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  aria-label={
                    provider === 'gemini'
                      ? t(locale, 'summaryGeminiKey')
                      : t(locale, 'summaryLumaKey')
                  }
                />
              </label>
              <div className="flex flex-wrap gap-2 px-1 py-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    void (async () => {
                      if (provider === 'gemini') {
                        await writeSecrets({ geminiApiKey: apiKeyDraft });
                        setHasGeminiKey(Boolean(apiKeyDraft.trim()));
                      } else {
                        await writeSecrets({ lumaApiKey: apiKeyDraft });
                        setHasLumaKey(Boolean(apiKeyDraft.trim()));
                      }
                      setApiKeyDraft('');
                      setKeyStatus(t(locale, 'summaryKeySaved'));
                    })();
                  }}
                >
                  {t(locale, 'summarySaveKey')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    void (async () => {
                      if (provider === 'gemini') {
                        await writeSecrets({ geminiApiKey: '' });
                        setHasGeminiKey(false);
                      } else {
                        await writeSecrets({ lumaApiKey: '' });
                        setHasLumaKey(false);
                      }
                      setApiKeyDraft('');
                      setKeyStatus(t(locale, 'summaryKeyCleared'));
                    })();
                  }}
                >
                  {t(locale, 'summaryClearKey')}
                </Button>
              </div>
              {keyStatus ? (
                <p className="px-1 text-sm text-sky-200" role="status">
                  {keyStatus}
                </p>
              ) : null}
              <SelectField
                label={t(locale, 'summaryModel')}
                value={
                  summaryModel ??
                  (provider === 'gemini' ? GEMINI_API.DEFAULT_MODEL : LUMA_API.DEFAULT_MODEL)
                }
                onChange={(e) => {
                  applyNow({ summaryModel: e.target.value });
                }}
              >
                {(provider === 'gemini' ? GEMINI_MODELS : LUMA_MODELS).map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
                {summaryModel &&
                !(provider === 'gemini' ? GEMINI_MODELS : LUMA_MODELS).includes(
                  summaryModel as never,
                ) ? (
                  <option value={summaryModel}>{summaryModel}</option>
                ) : null}
              </SelectField>
            </>
          ) : null}
        </Section>
      )}

      {!compact && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => {
            void (async () => {
              const reset = createPageResetSettings(form.getValues());
              await persist(reset);
              await notifyActiveTab('dastresa-reset');
            })();
          }}
        >
          {t(locale, 'resetDefaults')}
        </Button>
      )}
    </form>
  );
}
