import { ArenaDetail } from './ArenaDetail';
import { ArenaFoundation } from './ArenaFoundation';
import { ArenaWalls } from './ArenaWalls';
import { Grandstand } from './Grandstand';
import { StageDeck } from './stage/StageDeck';
import { StageProduction } from './stage/StageProduction';

export function VenueGeometry() {
  return (
    <>
      <ArenaFoundation />
      <ArenaWalls />
      <Grandstand />
      <ArenaDetail />
      <group name="Concert stage">
        <StageDeck />
        <StageProduction />
      </group>
    </>
  );
}
