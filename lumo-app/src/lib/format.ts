export const fmtTime = (s: number): string => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
};

export const fmtDur = (s: number): string =>
  s >= 60 ? `${(s / 60).toFixed(1)}m` : `${s.toFixed(1)}s`;
