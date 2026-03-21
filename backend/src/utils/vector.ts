export function* hypervoxelsLine(
  p0: number[],
  p1: number[],
  u?: number[]
): Generator<number[]> {
  p0 = [...p0];
  p1 = [...p1];

  const dim = p0.length;

  const delta = Array.from({ length: dim }, (_, i) => Math.abs(p1[i]! - p0[i]!));
  const step = Array.from({ length: dim }, (_, i) => (p1[i]! > p0[i]! ? 1 : -1));

  const axis = delta.reduce(
    (maxIdx, val, i, arr) => (val > arr[maxIdx]! ? i : maxIdx),
    0
  );

  const errors = Array.from({ length: dim }, () => Math.floor(delta[axis]! / 2));
  const p = [...p0];

  for (let k = 0; k < delta[axis]! + 1; k++) {
    if (u) {
      yield p.map((x, i) => Math.round(x) % u[i]!);
    } else {
      yield p.map(i => Math.round(i));
    }

    for (let i = 0; i < dim; i++) {
      if (i === axis) continue;

      errors[i]! -= delta[i]!;
      if (errors[i]! < 0) {
        p[i]! += step[i]!;
        errors[i]! += delta[axis]!;
      }
    }

    p[axis]! += step[axis]!;
  }
}
