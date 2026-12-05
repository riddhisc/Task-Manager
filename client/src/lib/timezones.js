function offsetLabel(tz) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName');
    return part ? part.value : '';
  } catch { return ''; }
}

// Browsers list "Asia/Calcutta" but not "Asia/Kolkata", so make sure the default and the user's own zone are present.
export function timezoneOptions(current) {
  let list = [];
  try { list = Intl.supportedValuesOf('timeZone'); } catch { /* older browsers */ }
  const all = [...new Set([...list, 'Asia/Kolkata', 'UTC', current].filter(Boolean))].sort();
  return all.map((tz) => ({ value: tz, label: `${tz.replace(/_/g, ' ')} (${offsetLabel(tz)})` }));
}
