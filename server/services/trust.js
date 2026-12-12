// Illustrative B2B trust scoring (0-100) based purely on business profile signals.
// Never uses owner demographics or real personal data.

export function computeProfileCompleteness(company) {
  if (!company) return 0;
  let pts = 0;
  if (company.name) pts += 15;
  if (company.industry) pts += 10;
  if (company.city && company.state) pts += 15;
  if (Number(company.employees) > 0) pts += 10;
  if (Number(company.years_active) > 0) pts += 10;
  if (Array.isArray(company.certifications) && company.certifications.length > 0) pts += 10;
  if (Array.isArray(company.offers) && company.offers.length > 0) pts += 15;
  if (Array.isArray(company.needs) && company.needs.length > 0) pts += 15;
  return Math.min(100, pts);
}

export function computeTrustScore(company) {
  const yearsActive = Math.max(0, Number(company?.years_active || 0));
  const yearsScore = Math.round((Math.min(yearsActive, 15) / 15) * 25);

  const completenessPct =
    company?.profile_completeness != null
      ? Math.min(100, Math.max(0, Number(company.profile_completeness)))
      : computeProfileCompleteness(company);
  const completenessScore = Math.round((completenessPct / 100) * 20);

  const certs = Array.isArray(company?.certifications) ? company.certifications : [];
  const certScore = Math.min(15, certs.length * 5);

  const verified = Boolean(company?.registration_verified);
  const verifiedScore = verified ? 20 : 0;

  const responseRate = Math.min(1, Math.max(0, Number(company?.response_rate ?? 0.8)));
  const responseScore = Math.round(responseRate * 20);

  const total = Math.min(100, yearsScore + completenessScore + certScore + verifiedScore + responseScore);
  const dots = Math.max(1, Math.min(5, Math.round(total / 20)));

  return {
    total,
    dots,
    disclaimer: 'Illustrative signals, not a credit check.',
    breakdown: [
      {
        key: 'years_active',
        label: 'Years active',
        score: yearsScore,
        max: 25,
        detail: `${yearsActive} years active (capped at 15 yrs)`,
        kind: 'profile'
      },
      {
        key: 'profile_completeness',
        label: 'Profile completeness',
        score: completenessScore,
        max: 20,
        detail: `${completenessPct}% of key profile fields filled`,
        kind: 'profile'
      },
      {
        key: 'certifications',
        label: 'Certifications',
        score: certScore,
        max: 15,
        detail: certs.length ? `${certs.length} listed (${certs.join(', ')})` : 'None listed',
        kind: 'profile'
      },
      {
        key: 'registration_verified',
        label: 'Registration status',
        score: verifiedScore,
        max: 20,
        detail: verified ? 'Verified (Simulated registry check)' : 'Pending (Simulated registry check)',
        badge: 'Simulated registry check',
        kind: 'simulated'
      },
      {
        key: 'response_rate',
        label: 'Response rate',
        score: responseScore,
        max: 20,
        detail: `${Math.round(responseRate * 100)}% reply rate, ~${company?.response_hours ?? 12}h avg (Synthetic data)`,
        badge: 'Synthetic data',
        kind: 'synthetic'
      }
    ]
  };
}
