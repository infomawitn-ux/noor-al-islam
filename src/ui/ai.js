import { t } from '../lib/i18n.js';

// A directory only: each button opens the company's own site, where the user signs in and pays if they wish.
export const PLATFORMS = [
  { name: 'ChatGPT', by: 'OpenAI', url: 'https://chatgpt.com/', about: 'محادثة وكتابة وشرح وترجمة وصور.', plan: 'paid' },
  { name: 'Gemini', by: 'Google', url: 'https://gemini.google.com/', about: 'مساعد Google، يعمل مع خدماتها.', plan: 'paid' },
  { name: 'Claude', by: 'Anthropic', url: 'https://claude.ai/', about: 'كتابة وتحليل المستندات والبرمجة.', plan: 'paid' },
  { name: 'Copilot', by: 'Microsoft', url: 'https://copilot.microsoft.com/', about: 'مساعد Microsoft للبحث والكتابة والصور.', plan: 'paid' },
  { name: 'Le Chat', by: 'Mistral', url: 'https://chat.mistral.ai/', about: 'مساعد أوروبي سريع.', plan: 'paid' },
  { name: 'DeepSeek', by: 'DeepSeek', url: 'https://chat.deepseek.com/', about: 'محادثة وبرمجة وتفكير منطقي.', plan: 'free' },
  { name: 'Perplexity', by: 'Perplexity', url: 'https://www.perplexity.ai/', about: 'بحث في الإنترنت مع ذكر المصادر.', plan: 'paid' },
];

export function mountAi(root) {
  root.innerHTML = `
    <div class="card"><b>${t('دليل الذكاء الاصطناعي')}</b>
      <small>${t('هذه مواقع خارجية لا تتبع مِشكاة. التسجيل والدفع يتمّان على موقع الشركة نفسها.')}</small>
      <small class="ai-warn">${t('قد يخطئ الذكاء الاصطناعي. لا تأخذ منه فتوى ولا نصّ آية أو حديث دون التحقق من مصدر موثوق.')}</small></div>
    <div class="card">${PLATFORMS.map((p) => `<div class="place">
      <div><b>${p.name}</b> <small>${p.by}</small></div>
      <small>${t(p.about)}</small>
      <small>${p.plan === 'free' ? t('المحادثة مجانية') : t('استعمال مجاني واشتراك مدفوع')}</small>
      <div class="place-actions"><a href="${p.url}" target="_blank" rel="noopener">${t('فتح الموقع')}</a></div></div>`).join('')}</div>`;
}
