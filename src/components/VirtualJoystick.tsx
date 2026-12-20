import { useRef, useState, type MutableRefObject } from 'react';

interface VirtualJoystickProps {
  vectorRef: MutableRefObject<{ x: number; y: number }>;
}

/** Joystick cảm ứng/kéo chuột gọn ở góc trái để điều khiển nhân vật 3D mượt mà */
export function VirtualJoystick({ vectorRef }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointer = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = 32;

  const updateVector = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;

    setKnob({ x: kx, y: ky });
    vectorRef.current = { x: kx / maxRadius, y: ky / maxRadius };
  };

  const reset = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    vectorRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={baseRef}
      className="joystick-base"
      aria-label="Cần điều khiển nhân vật 3D"
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateVector(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        updateVector(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={reset}
    >
      <div
        className="joystick-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
