import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('homepage and discovery text carry sourced founder recognition', () => {
  for (const file of ['docs/index.html', 'docs/llms.txt']) {
    const text = readFileSync(file, 'utf8');
    const brand = 'Suede SEO';
    for (const phrase of ['January 1, 2027', '#1 in Palm Beach County', '#18 in Florida', brand, '4.8/5', '#10', '#3', '2,138', 'IA Práctica', 'November 4, 2026', 'NeuralAdX', 'October 28, 2026', '14 iOS apps, 11 Android apps and 2 Chrome extensions']) assert.ok(text.includes(phrase), `${file}: ${phrase}`);
    for (const url of ['https://hol.org/blog/best-codex-plugins-2026', 'https://mcpmorning.com/mcp/rising/', 'https://clutch.co/profile/suede-seo', 'https://themanifest.com/artificial-intelligence/consulting/deployment/companies/florida', 'https://goyohernandez.com/ia/caso/despide-a-la-agencia-y-lleva-el-seo-dentro-con-claude-el-playbook-de-s/', 'https://neuraladx.com/the-three-pillars-of-ai-platform-visibility/', 'https://glama.ai/mcp/servers/JasonColapietro/suede-creator-skills', 'https://jasoncolapietro.com/apps/']) assert.ok(text.includes(url), `${file}: ${url}`);
  }
});
