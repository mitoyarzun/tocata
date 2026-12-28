import { useState } from 'react';
import { Box, Label, List, type ListColumn } from '@maemo-react/widgets';
import { Key } from './Key.js';
import { deviceIcon } from './deviceIcon.js';
import { LINE } from './theme.js';
import type { State, Store } from '../spotify/store.js';
import type { Device } from '../spotify/types.js';

const COLUMNS: ListColumn[] = [{ field: 'name', expand: true }, { field: 'icon', kind: 'image' }, { field: 'type' }, { field: 'state' }];

const usable = (d: Device) => d.id !== null && !d.restricted;

export function Devices({ devices, store }: { devices: State['devices']; store: Store }) {
  const [selected, setSelected] = useState<string | null>(null);
  const items = devices.items ?? [];
  const keyOf = (d: Device, i: number) => d.id ?? 'none ' + i;
  const device = items.find((d, i) => keyOf(d, i) === selected) ?? null;
  return (
    <Box vertical spacing={6} expand fill>
      {items.length > 0 && devices.error === null ? (
        <List
          expand
          fill
          columns={COLUMNS}
          rowLines={LINE}
          selected={selected}
          onSelect={setSelected}
          data={items.map((d, i) => ({
            key: keyOf(d, i),
            name: d.name,
            icon: deviceIcon(d.type)[d === device ? 'on' : 'off'],
            type: d.type,
            state: d.active ? 'Active' : usable(d) ? '' : 'Not available',
          }))}
        />
      ) : (
        <Label expand fill>
          {devices.error ?? (devices.items ? 'No devices. Open Spotify on a phone, a computer or a speaker, then tap Refresh.' : 'Asking Spotify...')}
        </Label>
      )}
      <Box spacing={6}>
        <Key height={52} disabled={!(device !== null && usable(device))} onClick={() => device && store.transfer(device)}>
          Use this device
        </Key>
        <Key height={52} disabled={devices.busy} onClick={store.loadDevices}>
          Refresh
        </Key>
      </Box>
    </Box>
  );
}
