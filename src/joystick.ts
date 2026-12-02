/** 터치 기기용 가상 조이스틱. onMove(x, y): 오른쪽·위가 +, 범위 -1~1 */
export function createJoystick(onMove: (x: number, y: number) => void): void {
  const base = document.createElement('div');
  base.id = 'stick';
  const knob = document.createElement('div');
  base.appendChild(knob);
  document.body.appendChild(base);

  const R = 42;                       // 손잡이가 움직이는 최대 반지름(px)
  let id: number | null = null;
  const set = (x: number, y: number) => {
    knob.style.translate = `${x * R}px ${-y * R}px`;
    onMove(x, y);
  };
  const track = (e: PointerEvent) => {
    const b = base.getBoundingClientRect();
    let x = (e.clientX - (b.left + b.width / 2)) / R, y = -(e.clientY - (b.top + b.height / 2)) / R;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    set(x, y);
  };
  base.addEventListener('pointerdown', e => {
    id = e.pointerId;
    track(e);
    e.preventDefault();
    try { base.setPointerCapture(id); } catch { /* 캡처가 안 되는 환경에서도 조작은 되게 한다 */ }
  });
  base.addEventListener('pointermove', e => { if (e.pointerId === id) track(e); });
  const end = (e: PointerEvent) => { if (e.pointerId === id) { id = null; set(0, 0); } };
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
}
