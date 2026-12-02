export function matches(item, version, category, availability) {
  const [, , flags, , ranges] = item;
  const block = Boolean(flags & 1);
  const survival = Boolean(flags & 2);
  return (!ranges || ranges.some(([first, last]) => version >= first && version <= last))
    && (category === 'all' || block === (category === 'block'))
    && (availability === 'all' || survival === (availability === 'survival'));
}

export function drawFrom(pool, previousId, random = Math.random) {
  const previous = pool.findIndex(([id]) => id === previousId);
  const skip = previous >= 0 && pool.length > 1;
  const index = Math.floor(random() * (pool.length - Number(skip)));
  return pool[index + Number(skip && index >= previous)];
}

export function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
}
