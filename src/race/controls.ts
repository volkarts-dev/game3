export interface Controls {
  /** 0..1 */
  throttle: number;
  /** 0..1, brakes first and then reverses. */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
}

export const IDLE: Controls = { throttle: 0, brake: 0, steer: 0 };
