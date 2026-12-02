import { t } from './i18n';

export function render() {
  const title = t('app.title');
  const greeting = t('greeting', { name: 'World' });
  const missing = t('missing.key');
  return { title, greeting, missing };
}
