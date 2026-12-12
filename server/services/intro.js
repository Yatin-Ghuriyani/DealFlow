import { config } from '../config.js';
import { formatINR } from './normalise.js';

export function buildDeterministicIntro({ fromCompany, toCompany, match }) {
  const fromName = fromCompany?.name || 'Our team';
  const toName = toCompany?.name || match?.company_name || 'Team';
  const city = fromCompany?.city || 'India';
  const state = fromCompany?.state || '';
  const direction = match?.direction || 'need';

  const sourceTitle = match?.source_item?.title || (direction === 'need' ? 'our requirement' : 'our capacity');
  const partnerTitle = match?.matched_item?.title || 'your capability';

  const qtyText =
    direction === 'need'
      ? fromCompany?.needs?.find((n) => n.item_id === match?.source_item?.item_id)?.quantity || ''
      : match?.capacity_share_note
        ? `${match.capacity_share_note} capacity`
        : fromCompany?.offers?.find((o) => o.item_id === match?.source_item?.item_id)?.monthly_capacity || '';

  const budgetObj =
    direction === 'need'
      ? fromCompany?.needs?.find((n) => n.item_id === match?.source_item?.item_id)
      : null;

  const budgetNote =
    budgetObj?.budget_range?.length === 2
      ? ` within our ${formatINR(budgetObj.budget_range[0])}–${formatINR(budgetObj.budget_range[1])} target`
      : '';

  const topReasons = (match?.breakdown || [])
    .filter((b) => b.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((b) => `${b.label} (${b.score}/${b.max})`);

  const reasonSentence = topReasons.length
    ? `Your profile stands out on ${topReasons.join(', ')}.`
    : 'Your commercial terms and compliance fit our specification.';

  const actionLine =
    direction === 'need'
      ? `Could you share a sample quote, MOQ confirmation, and lead time for delivery to ${budgetObj?.delivery_region || state || city}?`
      : `Could we schedule a 15-minute call this week to review formulation specs, trial batch terms, and monthly dispatch schedules?`;

  const leadLine =
    direction === 'need'
      ? `We are ${fromName} (${city}${state ? `, ${state}` : ''}), looking for ${sourceTitle}${qtyText ? ` (${qtyText})` : ''}${budgetNote}.`
      : `We are ${fromName} (${city}${state ? `, ${state}` : ''}), offering ${sourceTitle}${qtyText ? ` — ${qtyText}` : ''}, and saw your requirement for ${partnerTitle}.`;

  const twoWayNote = match?.two_way_match && match?.reciprocal_detail
    ? ` Also noted a two-way fit: ${match.reciprocal_detail}`
    : '';

  const msg = `Hello ${toName} team,\n\n${leadLine} ${reasonSentence}${twoWayNote}\n\n${actionLine}\n\nRegards,\n${fromName}`;
  return msg;
}

export async function generateIntro({ fromCompany, toCompany, match, polishWithAi = false, existingDraft = '' }) {
  const deterministic = buildDeterministicIntro({ fromCompany, toCompany, match });
  if (!polishWithAi || !config.llmApiKey) {
    return {
      message: existingDraft || deterministic,
      polished_by: 'rules'
    };
  }

  const baseText = existingDraft || deterministic;
  const prompt = `Rewrite this B2B MSME introduction message so it is crisp, polite, concrete, and strictly under 115 words. Keep all numbers, certifications, and company names unchanged. Return plain text only.\n\n${baseText}`;

  try {
    if (config.llmProvider === 'anthropic') {
      const model = config.llmModel || 'claude-3-5-haiku-latest';
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': config.llmApiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model,
          max_tokens: 260,
          messages: [{ role: 'user', content: prompt }]
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (!resp.ok) return { message: baseText, polished_by: 'rules' };
      const data = await resp.json();
      const text = data?.content?.[0]?.text?.trim();
      return text ? { message: text, polished_by: 'rules + LLM' } : { message: baseText, polished_by: 'rules' };
    }

    const model = config.llmModel || 'gpt-4o-mini';
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.llmApiKey}`
      },
      body: JSON.stringify({
        model,
        max_tokens: 260,
        messages: [{ role: 'user', content: prompt }]
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) return { message: baseText, polished_by: 'rules' };
    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text ? { message: text, polished_by: 'rules + LLM' } : { message: baseText, polished_by: 'rules' };
  } catch {
    return { message: baseText, polished_by: 'rules' };
  }
}
