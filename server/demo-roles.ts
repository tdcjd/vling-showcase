import type { DemoRole } from '../shared/showcase.ts';
import { completeProfile } from '../shared/profiles.ts';

function role(id: string, name: string, worldId: string, worldName: string, description: string): DemoRole {
  return { id, name, worldId, worldName, description, profile: {
    version: 1, createdAt: '2026-01-01T00:00:00Z', source: 'initial', status: 'published',
    baseVersion: null, restoredFrom: null, changed: [], settings: completeProfile([
      { key: 'name', text: name, status: 'confirmed', source: 'Synthetic demo' },
      { key: 'identity', text: description, status: 'confirmed', source: 'Synthetic demo' },
      { key: 'world', text: worldName, status: 'confirmed', source: 'Synthetic demo' }
    ])
  } };
}
export const roles = [
  role('demo-a', 'Avery', 'demo-studio', 'Studio', 'A fictional study partner.'),
  role('demo-b', 'Casey', 'demo-lab', 'Lab', 'A fictional project partner.')
];
