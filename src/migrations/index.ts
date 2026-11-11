import * as migration_20261111_152106_init_schema from './20261111_152106_init_schema';

export const migrations = [
  {
    up: migration_20261111_152106_init_schema.up,
    down: migration_20261111_152106_init_schema.down,
    name: '20261111_152106_init_schema'
  },
];
