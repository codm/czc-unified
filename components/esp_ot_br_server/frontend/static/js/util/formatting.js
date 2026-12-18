/* Allgemeine Formatierungshilfen für Text und Zahlen. */

export function intToHexString(num, len) {
  let value = num.toString(16);

  while (value.length < len) {
    value = '0' + value;
  }
  return value;
}

export function titleFromUrl(url) {
  const segment =
    url.split('?')[0].split('/').filter(Boolean).pop() || 'Response';
  return segment.replace(/[_-]+/g, ' ').replace(/\b\w/g, function (c) {
    return c.toUpperCase();
  });
}