import { useSeatSelectionStore } from '../../../stores/useSeatSelectionStore';
import { useCameraState } from '../camera/cameraStateMachine';
import { seatById } from './demoInventory';

export function SeatHighlight() {
  const focusedId = useSeatSelectionStore((state) => state.focusedId);
  const hoveredId = useSeatSelectionStore((state) => state.hover?.id);
  const order = useSeatSelectionStore((state) => state.order);
  const seated = useCameraState((state) => state.view.mode === 'SEAT_VIEW');
  if (seated) return null;
  const marked = new Set([...order, focusedId, hoveredId]);
  return Array.from(marked, (id) => {
    const seat = id ? seatById.get(id) : undefined;
    if (!seat) return null;
    const [x, y, z] = seat.position;
    const focused = id === focusedId;
    return (
      <group key={seat.id} position={[x, y, z]}>
        <mesh position-y={0.033} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[focused ? 0.33 : 0.37, 0.44, 20]} />
          <meshBasicMaterial
            color={
              focused ? '#fff0a0' : id === hoveredId ? '#ffffff' : '#64f2df'
            }
            toneMapped={false}
          />
        </mesh>
        {focused && (
          <mesh position-y={1.15} rotation-z={Math.PI}>
            <coneGeometry args={[0.12, 0.26, 4]} />
            <meshBasicMaterial color="#fff0a0" toneMapped={false} />
          </mesh>
        )}
      </group>
    );
  });
}
