import type * as THREE from 'three';

/** 시트 한 줄에서 읽어 온 공연. 비어 있는 칸은 빈 문자열 */
export interface Show {
  date: string;
  title: string;
  time: string;
  place: string;
  ticket: string;
  goods: string;
}

/** 마우스·터치·캐릭터 접근에 반응하는 대상 */
export interface Spot {
  /** 판정용 물체(움직이지 않는 투명 기둥 등) */
  hit: THREE.Object3D;
  /** 이름표·말풍선을 띄울 기준 물체 */
  anchor: THREE.Object3D;
  onClick: () => void;
  root?: THREE.Object3D;
  label?: string | (() => string);
  tipY?: number;
  /** 섬 위 위치. 있으면 캐릭터가 다가갔을 때도 반응한다 */
  pos?: THREE.Vector2;
  key?: string;
  /** 터치에서 두 번 탭해야 여는 대상 */
  confirm?: boolean;
  update?: (t: number, dt: number, on: boolean) => void;
}

export interface Obstacle { x: number; z: number; r: number }

export interface Seat { x: number; z: number; facing: number; y: number }
