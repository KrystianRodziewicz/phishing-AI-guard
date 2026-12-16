import type {
  AnalysisSuccess,
  AnalysisWarning,
  RiskLevel,
} from '../../docs/analysis-contract.ts';

/** A piece of the address. If risk is set, the popup highlights it. */
export interface AddressPart {
  text: string;
  risk: RiskLevel | null;
}

export interface AddressView {
  parts: AddressPart[];
  path: string;
}

function findPartToMark(
  host: string,
  warnings: readonly AnalysisWarning[],
): { start: number; end: number; risk: RiskLevel } | null {
  for (const warning of warnings) {
    if (warning.code === 'ip_address_host') {
      return { start: 0, end: host.length, risk: warning.severity };
    }

    // For a typo we know the exact part. For a brand we look for its name.
    const text =
      warning.code === 'brand_typo_candidate'
        ? warning.details?.matchedToken
        : warning.code === 'brand_name_outside_official_domain'
          ? warning.details?.brand
          : undefined;

    if (typeof text !== 'string' || text === '') continue;

    const start = host.indexOf(text.toLowerCase());
    if (start === -1) continue;

    return { start, end: start + text.length, risk: warning.severity };
  }

  return null;
}

/**
 * Splits the checked address, so the popup can point at the suspicious part.
 * The protocol is shown only when it is a problem (plain HTTP).
 */
export function getAddressView(result: AnalysisSuccess): AddressView {
  const url = new URL(result.url);
  const parts: AddressPart[] = [];

  const http = result.warnings.find(({ code }) => code === 'http_address');
  if (http) parts.push({ text: 'http://', risk: http.severity });

  const mark = findPartToMark(url.host, result.warnings);

  if (mark) {
    parts.push(
      { text: url.host.slice(0, mark.start), risk: null },
      { text: url.host.slice(mark.start, mark.end), risk: mark.risk },
      { text: url.host.slice(mark.end), risk: null },
    );
  } else {
    parts.push({ text: url.host, risk: null });
  }

  return {
    parts: parts.filter(({ text }) => text !== ''),
    path: url.pathname === '/' ? '' : url.pathname,
  };
}
