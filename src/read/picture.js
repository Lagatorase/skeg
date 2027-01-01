// gets a page's picture ready for recognition: grey, and enlarged with smooth edges
export function enlarge({ data, width, height }, times) {
  const ch = data.length / (width * height), g = new Uint8Array(width * height);
  for (let i = 0, q = 0; i < g.length; i++, q += ch) g[i] = ch < 3 ? data[q] : 0.3 * data[q] + 0.59 * data[q + 1] + 0.11 * data[q + 2];
  const W = width * times, H = height * times, out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, q = 0; y < H; y++) {
    const sy = Math.min(y / times, height - 1), y0 = sy | 0, y1 = Math.min(y0 + 1, height - 1), fy = sy - y0;
    for (let x = 0; x < W; x++, q += 4) {
      const sx = Math.min(x / times, width - 1), x0 = sx | 0, x1 = Math.min(x0 + 1, width - 1), fx = sx - x0;
      const v = (g[y0 * width + x0] * (1 - fx) + g[y0 * width + x1] * fx) * (1 - fy) + (g[y1 * width + x0] * (1 - fx) + g[y1 * width + x1] * fx) * fy;
      out[q] = out[q + 1] = out[q + 2] = v; out[q + 3] = 255;
    }
  }
  return { data: out, width: W, height: H };
}
