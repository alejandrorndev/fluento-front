import { Chip, ChipGroupLabel, ChipRow } from '@/shared/ui/Chip';
import type { BoxFilter } from './api';
import { BOX_OPTIONS, LEVEL_OPTIONS, type LevelOption } from './filters';
import { boxFilterLabel } from './labels';

type LevelFilterProps = {
  selected: LevelOption | null;
  onSelect: (level: LevelOption | null) => void;
};

export function LevelFilter({ selected, onSelect }: LevelFilterProps) {
  return (
    <div
      role="group"
      aria-labelledby="level-filter-label"
      className="flex max-w-full min-w-0 flex-col gap-2"
    >
      <ChipGroupLabel id="level-filter-label">Nivel</ChipGroupLabel>
      <ChipRow>
        <Chip active={selected === null} onClick={() => onSelect(null)}>
          Todos
        </Chip>
        {LEVEL_OPTIONS.map((level) => (
          <Chip key={level} active={selected === level} onClick={() => onSelect(level)}>
            {level}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );
}

type BoxFilterProps = {
  selected: BoxFilter | null;
  onSelect: (box: BoxFilter | null) => void;
};

/** "Estado": Todas, Nuevas, Caja 1 … Caja 4 y Dominadas (caja 5). */
export function BoxFilterChips({ selected, onSelect }: BoxFilterProps) {
  return (
    <div
      role="group"
      aria-labelledby="box-filter-label"
      className="flex max-w-full min-w-0 flex-col gap-2"
    >
      <ChipGroupLabel id="box-filter-label">Estado</ChipGroupLabel>
      <ChipRow>
        <Chip active={selected === null} onClick={() => onSelect(null)}>
          Todas
        </Chip>
        {BOX_OPTIONS.map((box) => (
          <Chip key={box} active={selected === box} onClick={() => onSelect(box)}>
            {boxFilterLabel(box)}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );
}

type MineFilterProps = {
  mine: boolean;
  onChange: (mine: boolean) => void;
};

/** "Origen": todas las palabras o solo las propias. */
export function MineFilterChips({ mine, onChange }: MineFilterProps) {
  return (
    <div
      role="group"
      aria-labelledby="mine-filter-label"
      className="flex max-w-full min-w-0 flex-col gap-2"
    >
      <ChipGroupLabel id="mine-filter-label">Origen</ChipGroupLabel>
      <ChipRow>
        <Chip active={!mine} onClick={() => onChange(false)}>
          Todas
        </Chip>
        <Chip active={mine} onClick={() => onChange(true)}>
          <span aria-hidden="true">✍️</span> Mis palabras
        </Chip>
      </ChipRow>
    </div>
  );
}
