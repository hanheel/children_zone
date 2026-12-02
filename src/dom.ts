/** 반드시 있어야 하는 요소를 종류까지 확인해서 찾는다. 없으면 바로 알 수 있게 오류를 낸다 */
export function $<T extends Element>(root: ParentNode, sel: string, ctor: { new (): T; prototype: T }): T {
  const el = root.querySelector(sel);
  if (!(el instanceof ctor)) throw new Error(`element not found: ${sel}`);
  return el;
}

/** 2D 캔버스 그리기 도구. 지원하지 않는 환경이면 오류를 낸다 */
export function ctx2d(cv: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = cv.getContext('2d');
  if (!g) throw new Error('canvas 2d not supported');
  return g;
}
