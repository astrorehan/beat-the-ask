// Stable encoding shared by the browser and the Node receipt signer.
export function encodeSorted(value) {
  if (Array.isArray(value)) return '[' + value.map(encodeSorted).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + encodeSorted(value[k]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
