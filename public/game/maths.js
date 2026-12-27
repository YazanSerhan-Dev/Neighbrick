// The little bit of 3D arithmetic that the game needs. Matrices are 16 numbers, column after column.

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** The shortest way from one direction to another. */
export const turnBy = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export const unit = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function times(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
/** Three axes and a place. */
export const matrix = (R, t) => new Float32Array([...R[0], 0, ...R[1], 0, ...R[2], 0, ...t, 1]);
/** Stands on the floor at a place and looks a way. */
export const standing = (x, y, z, yaw = 0, s = 1) => { const c = Math.cos(yaw) * s, n = Math.sin(yaw) * s; return new Float32Array([c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, x, y, z, 1]); };
export function lens(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]); }
/** Looks along a direction. */
export function looking(eye, dir, roll = 0) {
  const f = norm(dir); let r = norm(cross(f, [0, 1, 0])), u = cross(r, f); if (roll) { const c = Math.cos(roll), s = Math.sin(roll); [r, u] = [add(mul(r, c), mul(u, s)), sub(mul(u, c), mul(r, s))]; }
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
}
export const wayOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
export const place = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/** Where a point is on the screen, from -1 to 1, or null when it is behind. */
export function onScreen(view, [x, y, z]) { const w = view[3] * x + view[7] * y + view[11] * z + view[15]; return w <= 0.05 ? null : [(view[0] * x + view[4] * y + view[8] * z + view[12]) / w, (view[1] * x + view[5] * y + view[9] * z + view[13]) / w, w]; }
